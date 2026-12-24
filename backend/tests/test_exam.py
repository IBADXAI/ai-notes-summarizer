import pytest

from app.exam import cloze
from test_notebooks import add, create, register


@pytest.fixture
def course(client):
    register(client)
    book = create(client)
    files = [
        "Regression is a method that predicts a numerical value.\nClassification predicts a label.",
        "1. Regression\nWeek 2: Classification\n- Clustering",
        "Explain regression. [4 marks]\nCompare classification and regression. 5 marks\nDiscuss regression.",
        "Define regression (6 points)\nClassification (2.5 marks)\nDescribe clustering.",
    ]
    ids = [add(client, book, f"part-{i}.txt", t.encode()).json()["id"] for i, t in enumerate(files)]
    sid = client.post("/api/summaries", json={"title": "Notes", "content": "Regression overview."}).json()["id"]
    return book, dict(lectures=ids[:1], outlines=ids[1:2], papers=ids[2:], summary_id=sid,
                      topics=["* Unit 1 > Regression", "Classification", "Clustering", "Neural nets"],
                      minutes=30, speed=221, days=3, deadline="2030-01-31")


def test_evidence_and_marks(client, course):
    book, data = course
    url = book + "/sources/" + str(data["outlines"][0]) + "/outline"
    assert client.get(url).json() == ["Regression", "Classification", "Clustering"]
    report = client.post(book + "/exam", json=data).json()
    rows = {r["topic"]: r for r in report["topics"]}
    first = rows["Regression"]
    assert first["papers"] == 2 and first["marks"] == 10 and first["occurrences"] == 4
    assert first["history"][1]["kind"] == "Comparison"
    assert first["chapter"] == "Unit 1" and first["summary"] and first["values"]["syllabus"] == 1
    assert first["question"].startswith("____ is a method")
    assert cloze("net", "The net is on the internet.") == "The ____ is on the internet."
    assert rows["Classification"]["marks"] is None and rows["Classification"]["summary"] is False
    assert rows["Clustering"]["source"] is None and rows["Clustering"]["papers"] == 1
    assert rows["Neural nets"]["question"] is None and not rows["Neural nets"]["history"]
    assert client.get(book + "/exam").json() is None


def test_schedules_and_constraints(client, course):
    book, data = course
    path = book + "/exam"
    for minutes in (1, 15, 30, 60, 120, 47, 480):
        result = client.post(path, json=dict(data, minutes=minutes, papers=[], summary_id=None)).json()
        assert sum(day["minutes"] for day in result["schedule"]) == minutes
        assert result["revision"]["words"] <= min(minutes * 221 * .7, 10000)
        assert all(row["summary"] is None and row["values"]["exam"] is None for row in result["topics"])
    for update in (dict(minutes=0), dict(days=31), dict(papers=data["lectures"]),
                   dict(topics=["*"]), dict(topics=["Net", "NET"])):
        assert client.post(path, json={**data, **update}).status_code == 422
    heading = add(client, book, "heading.txt", b"# Regression").json()["id"]
    result = client.post(path, json=dict(data, lectures=[heading])).json()
    assert result["revision"]["words"] == 0
    assert not any(row["source"] for row in result["topics"])


def test_saved_plan_scopes_and_cleanup(client, course):
    book, data = course
    path = book + "/exam"
    assert client.put(path, json=data).status_code == 204
    assert client.get(path).json() == data
    assert client.delete(path).status_code == 204
    assert client.get(path).json() is None
    assert client.put(path, json=data).status_code == 204
    unrelated = add(client, book, "other.txt", b"Something unrelated").json()["id"]
    client.post(book + "/remove", json={"ids": [unrelated]})
    assert client.get(path).json() == data
    client.post(book + "/remove", json={"ids": data["outlines"]})
    assert client.get(path).json() is None
    register(client, "intruder@example.com")
    other = create(client)
    lecture = add(client, other, "mine.txt", b"A definition of regression.").json()["id"]
    for verb in ("GET", "DELETE", "PUT", "POST"):
        assert client.request(verb, path, json=data).status_code == 404
    assert client.post(other + "/exam", json=dict(data, outlines=[])).status_code == 404
    assert client.put(other + "/exam", json=dict(data, outlines=[], papers=[], lectures=[lecture])).status_code == 404
