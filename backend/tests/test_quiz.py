from types import SimpleNamespace

import pytest

from app.learning import summarize
from test_notebooks import register, create, add


@pytest.fixture
def quiz(client):
    register(client)
    book = create(client)
    text = ("Regression is a method for predicting a number.\n"
            "Classification is a method for predicting a category.\n"
            "When groups have no labels, clustering can discover them.\n"
            "Threshold = 0.25")
    source = add(client, book, "lesson.txt", text.encode()).json()["id"]
    plan = dict(lectures=[source], topics=["Models > Regression", "Models > Classification",
                                          "Clustering", "Threshold"], minutes=15, speed=200)
    return book + "/learn", dict(plan=plan, retain=True)


def step(q, **fields):
    return dict(index=q["index"], token=q["token"], **fields)


def test_delayed_replay_and_owner(client, quiz):
    path, config = quiz
    assert client.post(path + "/start", json=dict(config, retain=False)).status_code == 422
    data = dict(config, chapter="Models", kind="choice")
    q = client.post(path + "/start", json=data).json()
    assert q["total"] == 2 and len(q["options"]) >= 2
    assert not set(q) & {"topic", "quote", "expected", "feedback", "correct"}
    assert client.post(path + "/start", json=data).status_code == 409
    assert client.post(path + "/answer", json=step(q, answer="bogus")).status_code == 422
    reply = step(q, answer="Regression", confidence=4)
    r = client.post(path + "/answer", json=reply).json()
    assert r["feedback"] is None and r["active"]["index"] == 1
    assert client.post(path + "/answer", json=reply).status_code == 409
    assert client.get(path).json() == dict(active=r["active"], recent=[], topics=[])
    other = r["active"]
    result = client.post(path + "/answer", json=step(other, answer="Regression")).json()
    assert [a["correct"] for a in result["results"]] == [True, False]
    for row in result["results"]:
        assert row["expected"] in row["quote"]
        assert all(o["term"].lower() in o["quote"].lower() and o["term"] != row["expected"]
                   for o in row["alternatives"])
    assert client.get(path).json()["recent"][1]["confidence"] == 4
    register(client, "stranger@example.com")
    assert client.get(path).status_code == 404
    assert client.delete(path).status_code == 404
    assert client.post(path + "/start", json=data).status_code == 404
    assert client.post(path + "/answer", json=reply).status_code == 404


def test_weakness_retest_reset_and_source_change(client, quiz):
    path, data = quiz
    book = path.removesuffix("/learn")

    def exam():
        return next(row for row in client.post(book + "/exam", json=data["plan"]).json()["topics"]
                    if row["topic"] == "Regression")

    assert exam()["assessment"] is None
    config = dict(data, topic="Regression")
    assert client.post(path + "/start", json=dict(config, retry=True)).status_code == 422
    formats = set()
    for n in range(3):
        q = client.post(path + "/start", json=dict(config, retry=n > 0)).json()
        formats.add(q["kind"])
        response = next((o for o in q["options"] if o != "Regression"), "wrong")
        if q["kind"] == "boolean":
            response = "False" if "“Regression”" in q["prompt"] else "True"
        result = client.post(path + "/answer", json=step(q, answer=response)).json()
        assert not result["results"][0]["correct"]
        row = exam()
        if n < 2:
            assert row["assessment"]["score"] is None and row["values"]["weakness"] is None
    assert len(formats) == 3 and row["values"]["weakness"] == pytest.approx(.8, abs=.002)
    assert row["assessment"]["score"] == pytest.approx(.2, abs=.002)
    assert "Revisit" in row["assessment"]["advice"]
    assert client.delete(path).status_code == 204
    assert exam()["assessment"] is None
    q = client.post(path + "/start", json=config).json()
    client.post(path + "/answer", json=step(q, answer=q["options"][0]))
    client.post(path + "/start", json=config)
    client.post(book + "/remove", json={"ids": data["plan"]["lectures"]})
    assert client.get(path).json() == dict(topics=[], recent=[], active=None)


def test_immediate_feedback_timeout_and_cancel(client, quiz, monkeypatch):
    path, data = quiz
    clock = [300.0]
    monkeypatch.setattr("app.quiz.time", lambda: clock[0])
    config = dict(data, kind="short", delayed=False, seconds=30)
    q = client.post(path + "/start", json=config).json()
    assert q["remaining"] == 30
    clock[0] += 5
    result = client.post(path + "/answer", json=step(q, answer=" REGRESSION ")).json()
    assert result["feedback"]["correct"] and result["feedback"]["seconds"] == 5
    assert result["active"]["remaining"] == 25
    clock[0] += 25
    late = client.post(path + "/answer", json=step(result["active"], answer="Classification")).json()
    assert late["expired"] and len(late["results"]) == 1
    q = client.post(path + "/start", json=config).json()
    assert client.post(path + "/cancel", json=step(q)).status_code == 204
    assert client.post(path + "/finish", json=step(q)).status_code == 409
    assert len(client.get(path).json()["recent"]) == 1


@pytest.mark.parametrize("kind,term,response,correct", [
    ("concept", "Regression", "Regression", True),
    ("scenario", "Clustering", "clustering", True),
    ("number", "Threshold", "0.250", True),
    ("number", "Threshold", "0.25+0", False),
    ("number", "Threshold", "NaN", False),
])
def test_grounded_variants(client, quiz, kind, term, response, correct):
    path, data = quiz
    q = client.post(path + "/start", json=dict(data, topic=term, kind=kind)).json()
    assert q["kind"] == kind
    row = client.post(path + "/answer", json=step(q, answer=response)).json()["results"][0]
    assert row["correct"] is correct and term.lower() in row["quote"].lower()


def test_recency_and_repeated_evidence():
    def row(key, age=0):
        return SimpleNamespace(topic="test", question_key=key, submitted=-age*86400, seconds=8, correct=True)
    recent = [row("a"), row("b"), row("a")]
    assert summarize(recent, 0)[" test "]["score"] == .8
    assert summarize(recent, 31*86400)[" test "]["score"] is None
    assert summarize([row("a")]*10, 0)[" test "]["score"] is None
