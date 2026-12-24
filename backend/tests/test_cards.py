from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.config import Settings
from app.main import create_app
from app.models import CardReview
from test_notebooks import add, create, register


@pytest.fixture
def clock(monkeypatch):
    now = [date(2026, 12, 30)]
    monkeypatch.setattr("app.cards.today", lambda: now[0])
    return now


def personal(client, path):
    data = dict(front="Regression", back="Predict a numerical value.")
    assert client.post(path, json=data).json() == {"added": 1}
    assert client.post(path, json=data).json() == {"added": 0}
    return client.get(path).json()[0]


def rate(client, path, card, rating="Good"):
    return client.post(f"{path}/{card['id']}/review", json={"rating": rating, "revision": card["revision"]})


def events(client):
    with client.app.state.engine.connect() as db:
        return db.scalar(select(func.count(CardReview.id)))


def test_intervals_lapse_replay_and_restart(tmp_path, clock):
    config = Settings(database_path=tmp_path / "reviews.db", jwt_secret="s"*48, ollama_enabled=False)
    with TestClient(create_app(config)) as client:
        register(client)
        path = create(client) + "/cards"
        card = personal(client, path)
        assert card["ready"] and not card["overdue"] and card["reviews"] == 0
        for rating, delta, ease in [("Hard", 1, 2.36), ("Good", 6, 2.36), ("Easy", 15, 2.46),
                                    ("Again", 0, 2.46), ("Good", 1, 2.46)]:
            result = rate(client, path, card, rating)
            assert result.json()["due"] == (clock[0] + timedelta(days=delta)).isoformat()
            assert rate(client, path, card).status_code == 409
            card = client.get(path).json()[0]
            assert card["ease"] == ease and card["interval"] == delta
            if delta:
                assert rate(client, path, card).status_code == 409
                assert not card["ready"]
            clock[0] += timedelta(days=delta)
            assert client.get(path).json()[0]["ready"]
        assert events(client) == 5
        history = client.get(path + f"/{card['id']}/reviews").json()
        assert len(history) == 5 and history[1]["rating"] == "Again"
    with TestClient(create_app(config)) as client:
        client.post("/api/auth/login", json={"email":"learner@example.com","password":"student-pass"})
        assert not client.get(path).json()[0]["overdue"]
        clock[0] += timedelta(days=1)
        assert client.get(path).json()[0]["overdue"]
        assert client.delete(path).status_code == 204
        card = client.get(path).json()[0]
        assert card["ease"] == 2.5 and not card["overdue"] and not events(client)


def test_edit_and_ownership(client, clock):
    register(client)
    path = create(client) + "/cards"
    card = personal(client, path)
    assert rate(client, path, card).is_success
    url = f"{path}/{card['id']}"
    change = dict(front="How?", back="Check the lecture.", revision=1)
    assert client.put(url, json=change).status_code == 409
    change["revision"] = 2
    assert client.put(url, json=change).status_code == 204
    assert client.get(path).json()[0]["edited"] and client.get(path).json()[0]["ready"]
    assert client.delete(url+"?revision=2").status_code == 409
    register(client, "new@example.com")
    assert client.get(path).status_code == 404
    assert client.delete(path).status_code == 404
    other = create(client) + "/cards"
    assert rate(client, other, card).status_code == 404
    assert client.delete(other+"/"+str(card["id"])+"?revision=3").status_code == 404
    assert events(client) == 1
    client.post("/api/auth/login", json={"email":"learner@example.com","password":"student-pass"})
    assert client.delete(url+"?revision=3").status_code == 204
    assert not events(client) and not client.get(path).json()


def test_sources_summaries_and_erasure(client, clock):
    register(client)
    book = create(client)
    source = add(client, book, "notes.txt", b"Regression is a way to predict a value.").json()["id"]
    summary = client.post("/api/summaries", json={
        "title":"Summary", "content":"Classification predicts a category.",
        "key_terms":[{"term":"Labels","definition":"Labels are the expected outputs."}]
    }).json()["id"]
    path = book + "/cards"
    assert client.post(path + "/generate", json=dict(id=source, kind="source")).json()["added"] >= 1
    assert client.post(path + "/generate", json=dict(id=summary, kind="summary")).json()["added"] >= 2
    cards = client.get(path).json()
    assert cards[0]["front"] == "Regression" and "Paragraph 1" in cards[0]["label"]
    assert any(c["front"] == "Labels" for c in cards)
    assert rate(client, path, cards[0]).is_success
    client.post(book + "/remove", json={"ids":[source]})
    assert not events(client) and client.get(path).json()
    register(client, "intruder@example.com")
    attempt = client.post(create(client) + "/cards/generate", json=dict(id=summary, kind="summary"))
    assert attempt.status_code == 404
    client.post("/api/auth/login", json={"email":"learner@example.com","password":"student-pass"})
    assert client.delete(f"/api/summaries/{summary}").status_code == 204
    assert client.get(path).json() == []


@pytest.mark.parametrize("kind", ["weak", "errors"])
def test_quiz_cards(client, clock, kind):
    register(client)
    book = create(client)
    lecture = add(client, book, "lesson.txt", b"Regression is a way to predict a value.").json()["id"]
    plan = dict(lectures=[lecture], topics=["Regression"], minutes=5, speed=100)
    generate = book + "/cards/generate"
    assert client.post(generate, json=dict(kind=kind)).json()["added"] == 0
    for qtype in ["concept","short","short"]:
        q = client.post(book + "/learn/start", json=dict(plan=plan, kind=qtype, retain=True)).json()
        result = client.post(book + "/learn/answer", json=dict(token=q["token"],index=0,answer="incorrect"))
        assert result.status_code == 200
    assert client.post(generate, json=dict(kind=kind)).json()["added"] == 1
    assert client.post(generate, json=dict(kind=kind)).json()["added"] == 0
    client.delete(book + "/learn")
    assert not client.get(book + "/cards").json()
