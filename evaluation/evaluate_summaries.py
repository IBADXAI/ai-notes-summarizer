"""Score the installed local summarizer and test its API with an isolated SQLite database."""

import hashlib
import json
import re
import secrets
import sys
from collections import Counter
from itertools import pairwise
from pathlib import Path
from statistics import mean
from tempfile import TemporaryDirectory

from fastapi.testclient import TestClient

HERE = Path(__file__).resolve().parent
DATA = HERE / "data"
sys.path.insert(0, str(HERE.parent / "backend"))

from app.config import Settings
from app.main import create_app


def tokens(text):
    text = re.sub(r"\[(math|citation)\]", " ", text.lower())
    return re.findall(r"[a-z0-9]+", text)


def overlap_f1(predicted, expected):
    left, right = Counter(predicted), Counter(expected)
    size = left.total() + right.total()
    return 2 * (left & right).total() / size if size else 0.0


def lcs_length(a, b):
    """Longest common subsequence with one DP row of working memory."""
    row = [0] * (len(b) + 1)
    for word in a:
        previous = 0
        for j, target in enumerate(b, start=1):
            above = row[j]
            row[j] = previous + 1 if word == target else max(above, row[j - 1])
            previous = above
    return row[-1]


def rouge(summary, reference):
    a, b = tokens(summary), tokens(reference)
    return {
        "rouge_1": overlap_f1(a, b),
        "rouge_2": overlap_f1(pairwise(a), pairwise(b)),
        "rouge_l": 2 * lcs_length(a, b) / (len(a) + len(b)) if a and b else 0.0,
    }


def benchmark_samples():
    payload = (DATA / "benchmark.json").read_bytes()
    stats = json.loads((DATA / "dataset_stats.json").read_text(encoding="utf-8"))
    if hashlib.sha256(payload).hexdigest() != stats["sha256"]:
        raise ValueError("Benchmark differs from dataset_stats.json. Rebuild the subset.")
    rows = json.loads(payload)
    selected = []
    for name, size, count in (("allenai/scitldr", 200, 3), ("ccdv/arxiv-summarization", 100, 2)):
        group = [r for r in rows if r["dataset"] == name and r["split"] == "test"]
        if len(group) != size:
            raise ValueError(f"Expected {size} test records from {name}")
        group.sort(key=lambda r: (r["source_words"], r["id"]))
        selected.extend(group[i * size // (count + 1)] for i in range(1, count + 1))
    return selected


def generate(client, source):
    response = client.post(
        "/api/summarize",
        json={"text": source, "length": "medium", "style": "bullet_points"},
    )
    if response.status_code != 200:
        raise RuntimeError(f"Summary request failed with HTTP {response.status_code}")
    result = response.json()
    if result["engine_used"] != "extractive" or not result["summary"].strip():
        raise ValueError("Expected a nonempty summary from the local extractive engine")
    return result


def score(client, sample):
    result = generate(client, sample["source"])
    output = result["summary"]
    words = sum(len(line.removeprefix("- ").split()) for line in output.splitlines())
    return {
        "id": sample["id"],
        "engine_used": result["engine_used"],
        "source_words": sample["source_words"],
        "summary_words": words,
        "reference_words": len(sample["reference"].split()),
        "chunk_count": result["chunk_count"],
        "compression_ratio": result["compression_ratio"],
        **rouge(output, sample["reference"]),
        "summary": output,
    }


def edge_checks(client, long_result):
    short = generate(client, "Glaciers are moving masses of ice.")
    checks = [
        ("Short input", "HTTP 200, one chunk", f"HTTP 200, {short['chunk_count']} chunk",
         short["chunk_count"] == 1 and "Glaciers" in short["summary"]),
        ("Long input", "HTTP 200, multiple chunks",
         f"HTTP 200, {long_result['source_words']:,} words in {long_result['chunk_count']} chunks",
         long_result["chunk_count"] > 1),
    ]
    for name, filename, body, code, message in [
        ("Empty file", "empty.txt", b"", 400, "empty"),
        ("Corrupted PDF", "bad.pdf", b"%PDF-1.7\ninvalid", 422, "Could not read this PDF"),
        ("Corrupted DOCX", "bad.docx", b"invalid", 422, "Could not read this DOCX"),
        ("Unsupported file", "slides.pptx", b"example", 415, "Unsupported"),
    ]:
        response = client.post("/api/documents/upload", files={"file": (filename, body)})
        detail = response.json().get("detail", "")
        checks.append((
            name, f"HTTP {code}", f"HTTP {response.status_code} · {detail}",
            response.status_code == code and message in detail,
        ))
    return checks


def report(results, checks):
    metrics = []
    for r in results:
        metrics.append(
            f"| {r['id']} | {r['source_words']} | {r['reference_words']} | {r['summary_words']} "
            f"| {r['chunk_count']} | {r['compression_ratio']:.2%} | {r['rouge_1']:.4f} "
            f"| {r['rouge_2']:.4f} | {r['rouge_l']:.4f} |"
        )
    averages = {key: mean(r[key] for r in results)
                for key in ("compression_ratio", "rouge_1", "rouge_2", "rouge_l")}
    metrics.append(
        f"| **Macro mean** | | | | | **{averages['compression_ratio']:.2%}** "
        f"| **{averages['rouge_1']:.4f}** | **{averages['rouge_2']:.4f}** "
        f"| **{averages['rouge_l']:.4f}** |"
    )
    ratings = [f"| {r['id']} | | | | | |" for r in results]
    edges = [f"| {name} | {expected} | {observed} | {'Pass' if ok else 'Fail'} |"
             for name, expected, observed, ok in checks]
    return f"""# Nukta · AI Notes Summarizer evaluation

## Automated ROUGE and compression metrics

The local Python extractive engine generated medium bullet points through the authenticated
FastAPI endpoint. Ollama was disabled. Each request included only the source and settings.
From the [benchmark](data/benchmark.json), sort each dataset by source word count and ID.
Use zero-based ranks 50, 100 and 150 for SciTLDR and 33 and 66 for arXiv.
The [predictions](data/predictions.json) record the actual output and unrounded scores by ID.

| Test sample | Source words | Reference words | Output words | Chunks | Retained | ROUGE-1 | ROUGE-2 | ROUGE-L |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
{chr(10).join(metrics)}

Retained is the API compression ratio, output words divided by source words, excluding bullet markers.
The macro mean gives each document equal weight. ROUGE uses F1 on lowercase ASCII alphanumeric
tokens, omitting math and citation placeholders, with no stemming. ROUGE-1 and ROUGE-2 count
clipped unigram and bigram matches. ROUGE-L uses the longest common subsequence across the full
summary. References are the first nonempty SciTLDR target or the arXiv abstract.

These five cases measure wording overlap for the extractive engine. A short TLDR can penalize
additional correct details, and a long paper can lose important qualifications during chunking.
This sample cannot establish factual accuracy, Ollama quality or performance on all student notes.

## Human Evaluation Checklist

No human ratings have been recorded. Copy this table before regenerating the report.
Compare each prediction with the full source using the matching ID. Rate each dimension from
1 (major errors) through 3 (needs edits) to 5 (ready to use). Cite a specific passage for each issue.

| Criterion | What to check |
| --- | --- |
| Factual Consistency | Does the source support each claim, number, attribution and qualifier? |
| Coverage | Does the summary include the main question, method, findings and limitations? |
| Readability | Are statements clear, coherent and understandable without missing context? |
| Conciseness | Does each bullet add useful information without repetition or filler? |

| Test sample | Factual Consistency | Coverage | Readability | Conciseness | Evidence and notes |
| --- | --- | --- | --- | --- | --- |
{chr(10).join(ratings)}

## Edge-case test results

The in-process FastAPI client used a temporary SQLite database and a fresh account.
The long-input check reuses the longer scored arXiv paper.

| Case | Expected | Observed | Result |
| --- | --- | --- | --- |
{chr(10).join(edges)}

Run `backend\\.venv\\Scripts\\python.exe evaluation\\evaluate_summaries.py` from the project root
in PowerShell to regenerate this report offline. See [dataset statistics](data/dataset_stats.json)
for source URLs, license notes, selection limits and the benchmark checksum.
"""


def main():
    samples = benchmark_samples()
    with TemporaryDirectory() as directory:
        settings = Settings(
            _env_file=None,
            database_path=Path(directory) / "evaluation.db",
            jwt_secret=secrets.token_urlsafe(48),
            cookie_secure=False,
            ollama_enabled=False,
        )
        with TestClient(create_app(settings)) as client:
            client.post("/api/auth/register", json={
                "email": "evaluation@example.com", "password": secrets.token_urlsafe(24),
            }).raise_for_status()
            results = [score(client, sample) for sample in samples]
            checks = edge_checks(client, results[-1])

    (DATA / "predictions.json").write_text(
        json.dumps(results, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n"
    )
    path = HERE / "evaluation_report.md"
    path.write_text(report(results, checks), encoding="utf-8", newline="\n")
    print(f"Scored {len(results)} samples. Report saved to {path}")
    if not all(ok for *_, ok in checks):
        raise SystemExit("One or more API checks failed. See the edge-case table.")


if __name__ == "__main__":
    main()
