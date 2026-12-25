from datetime import UTC, date, datetime, timedelta

from sqlalchemy.orm import Session

from app.models import Attempt, CardReview, Flashcard, Recording, Summary
from test_notebooks import add, create, register
from test_quiz import quiz, step


def period(days=7):
    today = datetime.now(UTC).date()
    return dict(start=str(today-timedelta(days=days-1)), end=str(today), speed=120)


def report(client, **filters):
    response = client.get("/api/insights", params={**period(), **filters})
    assert response.status_code == 200, response.text
    return response.json()


def test_assessment_scope_and_erasure(client, quiz):
    path, config = quiz
    book = path.removesuffix("/learn")
    assert client.put(book+"/exam", json=config["plan"]).is_success
    question = client.post(path+"/start", json=dict(config,chapter="Models",kind="choice")).json()
    for _ in range(2):
        question = client.post(path+"/answer",json=step(question,answer="Regression")).json()["active"]
    output = report(client,subject="CS")
    assert output["coverage"][0]["found"] == 4
    assert output["documents"] == 1
    current = output["current"]
    assert (current["completed"],current["answers"],current["correct"]) == (1,2,1)
    assert all(t["score"] is None for t in current["topics"])
    assert report(client,subject="Physics")["current"]["answers"] == 0
    assert client.delete(path).is_success
    assert report(client)["current"]["answers"] == 0


def test_known_period_and_missing_legacy_fields(client):
    register(client)
    path = create(client)
    book = int(path.split("/")[-1])
    source = add(client,path,"lecture.txt",b"Regression is a statistical approach.").json()["id"]
    note = dict(title="Test",content="- Short explanation",source_type="notebook",style="bullet_points",
                source_word_count=102, compression_ratio=0.2, notebook_id=book)
    target = client.post("/api/summaries",json=note)
    assert target.status_code == 201, target.text
    client.post("/api/summaries",json=dict(title="Other",content="No source lengths."))
    then = datetime.now(UTC) - timedelta(days=8)
    with Session(client.app.state.engine) as db:
        db.add(Summary(user_id=target.json()["user_id"],title="Past",content="Prior report",
                       source_word_count=15,compression_ratio=0.5,created_at=then))
        db.add(Attempt(notebook_id=book,source_id=source,topic="Regression",question_key="legacy",
                       details={},correct=False,seconds=5,submitted=int(then.timestamp())))
        card = Flashcard(notebook_id=book,front="Term",back="Text",label="Manual",digest="x",
                         due=date.today()+timedelta(days=2),repetitions=1)
        db.add(card)
        db.flush()
        db.add(CardReview(card_id=card.id,rating="Good",due=card.due,interval=2,ease=250))
        db.commit()
    output = report(client)
    now, previous = output["current"],output["previous"]
    assert now["saved_seconds"] == 50 and now["retained"] == 0.2
    assert (now["summaries"],now["processed"],now["known"],now["ratios"]) == (2,102,1,1)
    assert output["cards"] == output["learning"] == 1 and output["due"] == 0
    assert output["schedule"][0]["total"] == 1
    assert now["ratings"] == {"Good":1}
    assert previous["legacy"] == 1 and previous["completed"] == 0 and previous["processed"] == 15
    assert report(client,subject="CS")["current"]["summaries"] == 1
    assert sum(d["uploads"] for d in now["days"]) == 1
    register(client,"stranger@example.com")
    assert client.post("/api/summaries",json=note).status_code == 404
    assert report(client)["current"]["active_days"] == 0
    assert client.get("/api/insights",params=period(367)).status_code == 422
    client.post("/api/auth/login",json={"email":"learner@example.com","password":"student-pass"})
    assert client.delete(path).is_success
    assert report(client)["current"]["summaries"] == 2
    assert report(client)["current"]["reviews"] == 0


def test_playback_requires_opt_in_and_is_separate_from_position(client):
    register(client)
    path = create(client)
    with Session(client.app.state.engine) as db:
        recording = Recording(notebook_id=int(path.split("/")[-1]),source_ids=[],title="Synthetic",
                              duration=200,size=100,position=150,details={})
        db.add(recording)
        db.flush()
        key = recording.id
        db.commit()
    url = "/api/insights/listening/"+str(key)
    data = dict(milliseconds=1234, retain=True)
    assert report(client)["current"]["listening_ms"] == 0
    for bad in (dict(data,milliseconds=0),dict(data,retain=False),dict(data,milliseconds=61000)):
        assert client.post(url,json=bad).status_code == 422
    assert client.post(url,json=data).is_success
    assert report(client)["current"]["listening_ms"] == 1234
    register(client,"stranger@example.com")
    assert client.post(url,json=data).status_code == 404
    assert client.delete("/api/insights/listening").is_success
    client.post("/api/auth/login",json={"email":"learner@example.com","password":"student-pass"})
    assert report(client)["current"]["listening_ms"] == 1234
    assert client.delete("/api/insights/listening").is_success
    assert report(client)["current"]["listening_ms"] == 0
    assert client.post(url,json=data).is_success
    assert client.delete("/api/audio/"+str(key)).is_success
    assert report(client)["current"]["listening_ms"] == 0
