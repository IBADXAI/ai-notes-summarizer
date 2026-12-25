from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import ollama
from app.demonstration import LESSON
from app.documents import clean_text
from app.extractive import rank
from app.models import Attempt, Notebook, Summary
from app.retrieval import vectorize
from app.summarizer import _sentences, chunk_text
from test_notebooks import register


def test_sample_uses_executable_steps_without_saving(client, monkeypatch):
    def forbidden(*args):
        raise AssertionError("Demonstration must not contact any model")

    monkeypatch.setattr(ollama,"_post",forbidden)
    assert client.post("/api/demo",json={}).status_code == 401
    register(client)
    client.app.state.settings.ollama_enabled = True
    assert client.post("/api/demo",json={"text":"arbitrary"}).status_code == 422
    assert client.post("/api/demo",json={"budget":100}).status_code == 422
    first = client.post("/api/demo",json={}).json()
    assert first["decoded"] == LESSON
    lines = list(_sentences(clean_text(LESSON)))
    assert first["lines"] == lines
    assert first["chunks"] == [len(chunk) for chunk in chunk_text(lines)]
    assert first["vectors"] == [vectorize(line) for line in lines]
    assert first["order"] == [i+1 for i in rank(lines)]
    assert first["hits"][0]["passage_id"] == 4
    assert first["summary"]["engine_used"] == "extractive"
    assert first["coverage"][-1]["state"] == "Missing from supplied material"
    assert first["additions"]
    for item in first["additions"]+first["adaptive"]["items"]:
        assert lines[item["line"]-1] == item["quote"]
    assert first["assessment"]["score"] == 0.2
    second = client.post("/api/demo",json={"profile":"secure"}).json()
    assert second["assessment"]["score"] == 0.8
    assert first["priority"]["score"] > second["priority"]["score"]
    small = client.post("/api/demo",json={"budget":15}).json()
    assert small["adaptive"]["words"] <= small["budget"] == 15
    with Session(client.app.state.engine) as db:
        for model in (Attempt, Notebook, Summary):
            assert db.scalar(select(func.count()).select_from(model)) == 0
