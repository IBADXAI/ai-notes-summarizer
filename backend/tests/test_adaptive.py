import pytest
from pydantic import ValidationError

from app.adaptive import Experiment, Signal, Weights, compare, priority

TEXT = "Regression predicts a numerical value.\nClustering groups observations by similarity."


def test_priority_treats_missing_and_zero_differently():
    assert priority(Signal(topic="A"), None, Weights())["score"] is None
    assert priority(Signal(topic="A", syllabus=1), None, Weights())["score"] == 1
    both = priority(Signal(topic="A", syllabus=1, weakness=0), None, Weights())
    assert both["score"] == 0.5 and both["weights"]["weakness"] == 0.5
    assert priority(Signal(topic="A", exam=0.25), 1, Weights())["score"] == pytest.approx(0.71875)
    with pytest.raises(ValidationError):
        Signal(topic="invalid", exam=1.1)


def test_personalization_equal_budget_and_repeatability():
    for key in ("Regression", "Clustering"):
        data = Experiment(text=TEXT, minutes=1.1, practice=1, speed=50,
                          signals=[Signal(topic=t, weakness=float(t == key))
                                   for t in ("Regression", "Clustering")],
                          weights=Weights(gap=0, weakness=1))
        run = compare(data)
        assert run["baseline"]["words"] == run["adaptive"]["words"] == run["budget"] == 5
        assert run["adaptive"]["items"][0]["quote"].startswith(key)
        assert run["adaptive"] == compare(data)["adaptive"]
        assert compare(data.model_copy(update={"practice": 2}))["adaptive"]["words"] == 0


def test_absent_and_all_disabled_use_baseline(client):
    data = {"text":TEXT, "speed":50, "minutes":0.1,
            "signals":[{"topic":"Aquifers", "exam":1}],
            "weights":dict(syllabus=0, weakness=0, gap=0, exam=0)}
    path = "/api/summarize/adaptive"
    assert client.post(path,json=data).status_code == 401
    client.post("/api/auth/register", json={"email":"student@example.com", "password":"password1"})
    result = client.post(path,json=data).json()
    assert result["priorities"][0]["score"] is None
    assert result["baseline"] == result["adaptive"]
    assert result["budget"] == 5
    assert client.get("/api/summaries").json() == []


def test_direct_prerequisite_and_decimal_minutes():
    data = Experiment(text="A label is a target.\nSupervision requires a label.",
                      minutes=1.2, practice=1, speed=50,
                      signals=[Signal(topic="Supervision", weakness=1)])
    result = compare(data)
    assert result["budget"] == 10
    assert [i["line"] for i in result["adaptive"]["items"]] == [1, 2]
    small = compare(data.model_copy(update={"minutes":1.1}))
    assert [i["line"] for i in small["adaptive"]["items"]] == [1]

def test_equal_budget_lecture_cases():
    """Replay the project's four annotated examples with a shared 30-word limit."""
    from collections import Counter
    from pathlib import Path
    import json
    import re
    from statistics import mean

    def tokens(text):
        return Counter(re.findall(r"\w+", text.casefold()))

    path = Path(__file__).resolve().parents[2] / "evaluation/data/educational_cases.json"
    cases = json.loads(path.read_text(encoding="utf-8"))
    assert len(cases) == 4
    scores = {"baseline": [], "adaptive": []}
    for case in cases:
        data = Experiment(text="\n".join(case["lines"]), minutes=0.5, speed=60,
                          signals=[Signal(topic=name, syllabus=weight, weakness=weight)
                                   for name, _, weight in case["concepts"]])
        run = compare(data)
        assert run["budget"] == 30
        supported = [(name, refs, weight) for name, refs, weight in case["concepts"] if refs]
        for method in ("baseline", "adaptive"):
            output = run[method]
            assert 0 < output["words"] <= 30
            assert sum(len(item["quote"].split()) for item in output["items"]) == output["words"]
            for item in output["items"]:
                assert case["lines"][item["line"] - 1] == item["quote"]
            chosen = {item["line"] for item in output["items"]}
            covered = [w for _, refs, w in supported if chosen.intersection(refs)]
            weighted = sum(covered) / sum(w for _, _, w in supported)
            reference = tokens(case["reference"])
            selected = tokens(" ".join(item["quote"] for item in output["items"]))
            overlap = 2 * (reference & selected).total() / (reference.total() + selected.total())
            scores[method].append((weighted, overlap))
            print(case["title"], method, output["words"], "words",
                  f"{len(covered)}/{len(supported)} concepts", f"{weighted:.2%} weighted coverage",
                  f"{overlap:.4f} reference unigram F1", sorted(chosen))
    for method, pairs in scores.items():
        coverage, f1 = zip(*pairs)
        print(method, "macro averages", f"{mean(coverage):.2%} coverage, {mean(f1):.4f} unigram F1")
