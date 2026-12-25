from time import time

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Attempt, MapDecision
from test_notebooks import add, create, register


@pytest.fixture
def materials(client):
    register(client)
    first, second = create(client, "Statistics"), create(client, "Machine learning")
    lecture = add(client, first, "probability.txt", (
        b"Probability is a measure of uncertain events. "
        b"Variance is the average squared deviation. "
        b"Variance and probability appear in many applications. "
        b"Variance does not require probability."
    )).json()
    other = add(client, second, "networks.txt", (
        b"Bayesian networks are models of uncertain events. "
        b"Classification is a technique for predicting categories. "
        b"Classification requires probability."
    )).json()
    return [int(p.split("/")[-1]) for p in (first, second)], lecture["id"], other["id"]


def graph(client, books):
    response = client.post("/api/maps", json={"books": books})
    assert response.status_code == 200, response.text
    return response.json()


def review(client, books, edge, action, text=""):
    return client.post("/api/maps/review", json=dict(
        books=books, key=edge["key"], decision=action, correction=text
    ))


def test_evidence_and_learning_signals(client, materials):
    books, lecture, _ = materials
    single = graph(client, books[:1])
    assert {n["book"] for n in single["nodes"]} == {books[0]}
    assert [e["basis"] for e in single["edges"]] == ["source"]
    assert all(n["score"] is None for n in single["nodes"])
    with Session(client.app.state.engine) as db:
        for i in range(3):
            db.add(Attempt(notebook_id=books[0], source_id=lecture, topic="Probability",
                           question_key=str(i), details={}, correct=False, seconds=5, submitted=int(time())))
        db.commit()
    both = graph(client, books)
    assert len(both["nodes"]) == 4
    assert both["nodes"][0]["score"] == 0.2
    edges = {r["basis"]: r for r in both["edges"]}
    assert edges["prerequisite"]["label"] == "Probability before Classification"
    assert edges["prerequisite"]["evidence"]["quote"] == "Classification requires probability."
    assert "networks.txt" in edges["prerequisite"]["evidence"]["ref"]
    assert edges["inferred"]["evidence"] is None
    assert "uncertain" in edges["inferred"]["label"]
    assert edges["source"]["label"] == "Mentioned together"


def test_decisions_rebuilt_and_cleared(client, materials):
    books, lecture, _ = materials
    edge = next(e for e in graph(client, books)["edges"] if e["basis"] == "inferred")
    assert review(client, books[:1], edge, "confirmed").status_code == 409
    assert review(client, books, edge, "corrected", "  ").status_code == 422
    for action in ("confirmed", "rejected", "reset", "corrected"):
        assert review(client, books, edge, action, "Models uncertain variables").is_success
        updated = next(e for e in graph(client, books[::-1])["edges"] if e["key"] == edge["key"])
        assert updated["decision"] == ("pending" if action == "reset" else action)
        assert updated["basis"] == "inferred"
    assert updated["correction"] == "Models uncertain variables"
    response = client.post(f"/api/notebooks/{books[0]}/remove", json={"ids":[lecture]})
    assert response.is_success
    assert review(client, books, edge, "confirmed").status_code == 409
    with Session(client.app.state.engine) as db:
        assert not db.scalar(select(MapDecision))


def test_no_foreign_or_moved_evidence(client, materials):
    books, lecture, _ = materials
    edge = graph(client, books)["edges"][0]
    assert review(client, books, edge, "confirmed").is_success
    response = client.post(f"/api/notebooks/{books[0]}/organize",
                           json=dict(ids=[lecture], destination=books[1], folder="", tags=[]))
    assert response.is_success
    with Session(client.app.state.engine) as db:
        assert not db.scalar(select(MapDecision))
    register(client,"second@example.com")
    assert client.post("/api/maps", json={"books":books}).status_code == 404
    assert review(client, books, edge, "confirmed").status_code == 404
    assert client.post("/api/maps", json={"books":[]}).status_code == 422
    own = int(create(client).split("/")[-1])
    assert client.post("/api/maps", json={"books":[own, own]}).status_code == 404
    assert graph(client,[own])["empty"] == ["Foundations"]
