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
