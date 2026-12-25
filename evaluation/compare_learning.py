"""Reproduce the original five predictions in memory and score independent teaching fixtures."""

import argparse
import ctypes
import hashlib
import json
import platform
import secrets
import statistics
import tracemalloc
from pathlib import Path
from tempfile import TemporaryDirectory
from time import perf_counter_ns

from fastapi.testclient import TestClient

from evaluate_summaries import DATA, Settings, benchmark_samples, create_app, rouge, score
from app import ollama
from app.adaptive import Experiment, Signal, compare, readable, select_baseline
from app.extractive import keywords, rank
from app.repair import evidence, normalize
from app.retrieval import Candidate, retrieve, vectorize

FIXTURES = DATA / "educational_cases.json"
PARAPHRASES = DATA / "paraphrase_queries.json"
RESULT = DATA / "learning_results.json"
BUDGET = 30
TRIALS = 7
MODEL = "qwen2.5:7b"


def checksum(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def replay():
    published = json.loads((DATA / "predictions.json").read_text(encoding="utf-8"))
    with TemporaryDirectory() as folder:
        settings = Settings(_env_file=None, database_path=Path(folder)/"benchmark.db",
                            jwt_secret=secrets.token_urlsafe(48), cookie_secure=False,
                            ollama_enabled=False)
        with TestClient(create_app(settings)) as client:
            client.post("/api/auth/register", json={
                "email":"research@example.com", "password":secrets.token_urlsafe(24)
            }).raise_for_status()
            rows = []
            for sample, old in zip(benchmark_samples(), published, strict=True):
                start = perf_counter_ns()
                actual = score(client, sample)
                elapsed = (perf_counter_ns()-start)/1e6
                if actual != old:
                    raise ValueError("Legacy replay changed for " + sample["id"])
                rows.append(dict(id=actual["id"], api_and_scoring_ms=round(elapsed,3)))
    return rows


def experiment(case):
    return Experiment(text="\n".join(case["lines"]), minutes=BUDGET/60, speed=60,
                      signals=[Signal(topic=name, syllabus=weight, weakness=weight)
                               for name, _, weight in case["concepts"]])


def baseline(data):
    lines = readable(data.text)
    order = rank([s.text for s in lines])
    costs = [len(s.text.split()) for s in lines]
    chosen = select_baseline(order, costs, [normalize(s.text) for s in lines], BUDGET)
    return [evidence(lines[i]) for i in sorted(chosen)]


def model_select(settings, data):
    lines = readable(data.text)
    result = ollama.synthesize(settings, [s.text for s in lines], "", "short", "bullet_points", 4)
    if not all(1 <= i <= len(lines) for i in result.points):
        raise ollama.OllamaUnavailable
    chosen = select_baseline([i-1 for i in result.points], [len(s.text.split()) for s in lines],
                             [normalize(s.text) for s in lines], BUDGET)
    if not chosen:
        raise ollama.OllamaUnavailable
    return [evidence(lines[i]) for i in sorted(chosen)]


def fraction(a,b):
    return a/b if b else None


def measure(case, items):
    lines = case["lines"]
    chosen = set()
    unsupported, cited, redundant = 0, 0, 0
    seen = []
    for row in items:
        n, text = row["line"], row["quote"]
        if 1 <= n <= len(lines) and text == lines[n-1]:
            cited += 1
            chosen.add(n)
        if text not in lines:
            unsupported += 1
        words = set(keywords(text))
        if any(len(words & old) / max(1,len(words | old)) > 0.8 for old in seen):
            redundant += 1
        seen.append(words)
    source = "\n".join(lines)
    output = "\n".join(row["quote"] for row in items)
    costs = len(output.split())
    if costs > BUDGET:
        raise ValueError("Budget exceeded")
    supported = [(name,refs,w) for name, refs,w in case["concepts"] if refs]
    covered = [(name,w) for name,refs,w in supported if chosen.intersection(refs)]
    important = sum(w >= 0.8 for _,_,w in supported)
    kept = sum(w >= 0.8 for _,w in covered)
    return dict(lines=[r["line"] for r in items], words=costs,
                covered=[name for name,_ in covered],
                coverage=fraction(len(covered),len(supported)),
                omission=fraction(important-kept,important),
                priority=fraction(sum(w for _,w in covered), sum(w for _,_,w in supported)),
                citations=fraction(cited,len(items)), unsupported=fraction(unsupported,len(items)),
                redundancy=fraction(redundant,len(items)), retained=costs/len(source.split()),
                **rouge(output,case["reference"]))


def queries(case):
    corpus = [Candidate(i,1,vectorize(text),text,"Line "+str(i),case["title"])
              for i,text in enumerate(case["lines"],1)]
    rows = []
    for question,expected in case["queries"]:
        hits = [r["passage_id"] for r in retrieve(corpus,question)]
        matched = [rank for rank,hit in enumerate(hits,1) if hit in expected]
        rows.append(dict(question=question,expected=expected,hits=hits,
                         recall=fraction(len(set(hits[:3]) & set(expected)),len(expected)),
                         reciprocal=(1/matched[0] if matched else 0) if expected else None,
                         abstained=not hits))
    return rows


def timed(call, case, trials=TRIALS):
    if trials > 1:
        call()
    latencies = []
    for _ in range(trials):
        start = perf_counter_ns()
        items = call()
        latencies.append(round((perf_counter_ns()-start)/1e6,4))
    tracemalloc.start()
    try:
        if trials > 1:
            call()
        peak = tracemalloc.get_traced_memory()[1] if trials>1 else None
    finally:
        tracemalloc.stop()
    return dict(**measure(case,items), latencies_ms=latencies,
                median_ms=statistics.median(latencies), python_peak_bytes=peak)


def available_memory():
    if platform.system() != "Windows":
        return None
    state = (ctypes.c_ulonglong * 8)()
    state[0] = 64
    if ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(state)):
        return state[2] // (1024**2)
    return None


def admit(enabled):
    free = available_memory()
    status = dict(model=MODEL,available_mib=free,required_mib=6144,status="disabled")
    if not enabled:
        return None,status
    settings = Settings(_env_file=None, jwt_secret=secrets.token_urlsafe(48),
                        ollama_enabled=True, ollama_model=MODEL, low_performance=False,
                        model_budget_mb=6144, cpu_threads=4)
    try:
        ollama.check_local_model(settings)
    except ollama.OllamaUnavailable:
        return None,dict(status,status="local model unavailable")
    if free is None or free < settings.model_budget_mb:
        return None,dict(status,status="insufficient verified free RAM")
    return settings,dict(status,status="admitted")


def run(local=False):
    cases = json.loads(FIXTURES.read_text(encoding="utf-8"))
    stress = json.loads(PARAPHRASES.read_text(encoding="utf-8"))
    original = replay()
    settings,model = admit(local)
    rows = []
    for case in cases:
        data = experiment(case)
        check = compare(data)
        if check["budget"] != BUDGET or baseline(data) != check["baseline"]["items"]:
            raise ValueError("Baseline differs from production")
        methods = dict(baseline=timed(lambda:baseline(data),case),
                       adaptive=timed(lambda:compare(data)["adaptive"]["items"],case))
        if settings:
            try:
                methods["ollama"] = timed(lambda:model_select(settings,data),case,1)
            except ollama.OllamaUnavailable:
                model["status"] = "incomplete local run"
                settings = None
        rows.append(dict(title=case["title"],source_sha256=check["source_sha256"],
                         methods=methods, retrieval=queries(case),
                         paraphrases=queries(dict(case, queries=stress[case["title"]]))))
    keys = set.intersection(*(set(r["methods"]) for r in rows))
    metrics = ("coverage","omission","priority","citations","unsupported","redundancy",
               "retained","rouge_1","rouge_2","rouge_l","median_ms")
    means = {name:{m:statistics.mean(r["methods"][name][m] for r in rows)
                   for m in metrics if all(r["methods"][name][m] is not None for r in rows)}
             for name in sorted(keys)}
    queries_all = [q for row in rows for q in row["retrieval"]]
    positive = [q for q in queries_all if q["expected"]]
    missing = [q for q in queries_all if not q["expected"]]
    retrieval = dict(queries=len(positive), recall_at_3=statistics.mean(q["recall"] for q in positive),
                     mrr_at_5=statistics.mean(q["reciprocal"] for q in positive),
                     negative=len(missing), abstained=sum(q["abstained"] for q in missing))
    extra = [q for row in rows for q in row["paraphrases"]]
    paraphrases = dict(queries=len(extra), recall_at_3=statistics.mean(q["recall"] for q in extra),
                       mrr_at_5=statistics.mean(q["reciprocal"] for q in extra))
    return dict(algorithm=check["algorithm"], python=platform.python_version(), os=platform.system(),
                paraphrases=paraphrases, paraphrase_sha256=checksum(PARAPHRASES),
                budget=BUDGET, trials=TRIALS, fixture_sha256=checksum(FIXTURES),
                benchmark_sha256=checksum(DATA/"benchmark.json"), replay=original, model=model,
                means=means, retrieval=retrieval, cases=rows)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--local-model",action="store_true",help="Try the configured local GGUF after resource checks.")
    parser.add_argument("--output",type=Path,default=RESULT)
    args = parser.parse_args()
    if args.output.resolve() in {p.resolve() for p in (FIXTURES, PARAPHRASES, DATA/"benchmark.json", DATA/"predictions.json",DATA/"dataset_stats.json")}:
        parser.error("Use a separate result file.")
    result = run(args.local_model)
    args.output.write_text(json.dumps(result,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
    print(json.dumps({k:result[k] for k in ("means","retrieval","paraphrases","model")},indent=2))
