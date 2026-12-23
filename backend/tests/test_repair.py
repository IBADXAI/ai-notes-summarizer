import pytest
from fastapi import HTTPException

from app.repair import Review, review

TEXT = """# Notes
Regression predicts a number.
Classification is the assignment of a category.
Clustering is grouping similar observations.
Decision trees
Error = total / count"""
BASE = dict(text=TEXT, original="- Regression predicts a number.\n- Classification helps.",
            topics=["Regression", "Classification", "Clustering", "Decision trees", "Oceans"])


def test_review_states_and_budgets():
    initial = review(Review(**BASE, budget=6, restore=[]))
    assert [r["state"] for r in initial["concepts"]] == [
        "Adequately covered", "Partially covered", "Omitted from summary", "Uncertain",
        "Missing from supplied material",
    ]
    for limit in (10, 11):
        result = review(Review(**BASE, budget=limit, restore=["Oceans", "Clustering"]))
        assert result["words"] == (6 if limit == 10 else 11)
        assert len(result["items"]) == int(limit == 11)
    assert len(review(Review(**BASE, budget=100))["items"]) == 2
    with pytest.raises(HTTPException):
        review(Review(**BASE, budget=5))


@pytest.mark.parametrize("mode", ["formulas", "definitions", "topic", "chapters", "executive", "exam"])
def test_study_modes(mode):
    result = review(Review(**BASE, budget=40, mode=mode))
    assert result["items"]
    assert all(i["quote"] in TEXT.splitlines()[i["line"]-1] for i in result["items"])
    assert sum(len(i["quote"].split()) for i in result["items"]) == result["words"] <= 40


def test_review_original_immutable_and_notes_excluded(client):
    payload = dict(**BASE, budget=50)
    assert client.post("/api/summarize/review", json=payload).status_code == 401
    client.post("/api/auth/register", json={"email":"case@example.com","password":"test-pass"})
    assert client.post("/api/summarize/review", json=payload).status_code == 200
    note = client.post("/api/summaries", json={
        "title":"New", "content":"Repaired", "original_content": BASE["original"],
        "personal_notes":"Private annotation", "duration_ms":42,
    }).json()
    url = "/api/summaries/" + str(note["id"])
    assert client.patch(url, json={"original_content":"changed"}).status_code == 422
    changed = client.patch(url, json={"personal_notes":"Another private annotation"}).json()
    assert changed["original_content"] == BASE["original"] and changed["duration_ms"] == 42
    assert "annotation" not in client.get(url+"/export/txt").text
