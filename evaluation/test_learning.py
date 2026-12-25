import json

import pytest

import compare_learning as experiment


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def test_replay_every_published_prediction_without_overwriting():
    original = experiment.checksum(experiment.DATA/"predictions.json")
    rows = experiment.replay()
    assert len(rows) == 5 and all(r["api_and_scoring_ms"] > 0 for r in rows)
    assert experiment.checksum(experiment.DATA/"predictions.json") == original


def test_educational_run_matches_every_annotation_and_score():
    records = read(experiment.RESULT)
    assert records["fixture_sha256"] == experiment.checksum(experiment.FIXTURES)
    assert records["paraphrase_sha256"] == experiment.checksum(experiment.PARAPHRASES)
    assert records["benchmark_sha256"] == experiment.checksum(experiment.DATA/"benchmark.json")
    assert records["budget"] == experiment.BUDGET
    cases = read(experiment.FIXTURES)
    for case,row in zip(cases,records["cases"],strict=True):
        data = experiment.experiment(case)
        actual = experiment.compare(data)
        assert actual["source_sha256"] == row["source_sha256"]
        assert row["retrieval"] == experiment.queries(case)
        extra = read(experiment.PARAPHRASES)[case["title"]]
        assert row["paraphrases"] == experiment.queries(dict(case,queries=extra))
        for term,ids,_ in case["concepts"]:
            for i in ids:
                assert term.casefold() in case["lines"][i-1].casefold()
        for key in ["baseline","adaptive"]:
            assert actual[key]["words"] <= records["budget"]
            answer = experiment.measure(case,actual[key]["items"])
            stored = row["methods"][key]
            for field,value in answer.items():
                assert stored[field] == value
            assert len(stored["latencies_ms"]) == records["trials"]
            assert stored["python_peak_bytes"] > 0
    for method,metrics in records["means"].items():
        for key,value in metrics.items():
            values = [r["methods"][method][key] for r in records["cases"]]
            assert sum(values)/len(values) == pytest.approx(value)


def test_metrics_detect_wrong_attribution_and_unsupported_lines():
    case = read(experiment.FIXTURES)[0]
    text = case["lines"][0]
    rows = [dict(line=1,quote=text),dict(line=2,quote=text),dict(line=5,quote="Invented example.")]
    output = experiment.measure(case,rows)
    assert output["unsupported"] == output["citations"] == output["redundancy"] == 1/3
    assert output["covered"] == ["Regression"]
    assert experiment.measure(case,[])["citations"] is None


def test_retrieval_denominators_and_misses():
    result = read(experiment.RESULT)
    assert result["retrieval"]["queries"] == 12
    assert result["retrieval"]["negative"] == result["retrieval"]["abstained"] == 4
    assert result["paraphrases"]["queries"] == 8
    assert result["paraphrases"]["mrr_at_5"] == result["paraphrases"]["recall_at_3"] == 2/8
    assert result["cases"][0]["retrieval"][0]["hits"] == [1,8]
    assert result["cases"][1]["paraphrases"][0]["hits"] == []


def test_model_guard_and_equal_budget_mock(monkeypatch):
    assert experiment.admit(False)[0] is None
    monkeypatch.setattr(experiment.ollama, "check_local_model", lambda settings: None)
    monkeypatch.setattr(experiment, "available_memory", lambda: 512)
    assert experiment.admit(True)[0] is None
    monkeypatch.setattr(experiment, "available_memory", lambda: 8192)
    settings,_ = experiment.admit(True)
    case = read(experiment.FIXTURES)[0]
    def ids(*_):
        return experiment.ollama.Synthesis(points=[1,1,2,3,4,5],terms=[],takeaways=[])
    monkeypatch.setattr(experiment.ollama,"synthesize",ids)
    result = experiment.model_select(settings,experiment.experiment(case))
    assert len({r["line"] for r in result}) == len(result)
    assert experiment.measure(case,result)["words"] <= experiment.BUDGET
