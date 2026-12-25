import json
from uuid import uuid4

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import KnowledgePack, Passage
from app.teacher import assign
from test_notebooks import add, create, register


BASE = "/api/exchange"


def proposal(**kwargs):
    return dict(dict(format="nukta-1", token=str(uuid4()), alias="Anonymous",
                     subject="Statistics", community="Study group", kind="concept",
                     title="Regression", reference="Course handbook, chapter 4",
                     text="Regression predicts numerical values. For example, it can estimate a price."), **kwargs)


def login(client, email="learner@example.com"):
    response = client.post("/api/auth/login", json={"email":email, "password":"student-pass"})
    assert response.status_code == 200


def publish(client, pack):
    preview = client.post(BASE+"/preview", json=pack).json()
    assert not preview["flags"]
    data = dict(pack=pack, rights=True, consent=True, digest=preview["digest"])
    response = client.post(BASE+"/approve", json=data)
    assert response.status_code == 201, response.text
    path = BASE+"/"+str(response.json()["id"])
    raw = client.get(path+"/download").content
    assert raw == preview["raw"].encode("utf-8")
    return path, raw.decode()


def receiver(client, raw, extra="Features include numerical values."):
    register(client,"reader@example.com")
    book = create(client,"Private lesson")
    add(client,book,"local.txt",extra.encode())
    data = dict(notebook_id=int(book.split("/")[-1]), raw=raw)
    preview = client.post(BASE+"/inspect", json=data)
    assert preview.status_code == 200, preview.text
    result = preview.json()
    return result, dict(**data,digest=result["digest"],action="accepted",acknowledge=True)


def test_rights_exact_preview_and_minimal_pack(client):
    pack = proposal()
    assert client.post(BASE+"/preview", json=pack).status_code == 401
    register(client)
    book = create(client,"My private notebook")
    add(client,book,"private-handout.pdf.txt",b"Private material with a unique code ZB-52.")
    preview = client.post(BASE+"/preview", json=pack).json()
    data = dict(pack=pack, rights=True, consent=True, digest=preview["digest"])
    for flag in ["rights","consent"]:
        assert client.post(BASE+"/approve", json=dict(data,**{flag:False})).status_code == 422
    assert client.post(BASE+"/approve", json=dict(data,pack=proposal())).status_code == 409
    assert client.get(BASE).json()["items"] == []
    path, raw = publish(client, pack)
    assert json.loads(raw) == pack
    for marker in ("learner@example.com", "My private", "ZB-52", "private-handout",
                   "user_id", "passage", "vector", "notebook_id"):
        assert marker not in raw
    result, decision = receiver(client,raw)
    assert result["quality"]["example"] and "numerical" in result["overlap"]
    assert not result["conflict"] and not result["verified"]
    assert client.get(path+"/download").status_code == 404
    assert client.post(path+"/revoke").status_code == 404
    assert client.delete(path).status_code == 404
    assert client.post(BASE+"/decide",json=dict(decision,acknowledge=False)).status_code == 409
    imported = client.post(BASE+"/decide",json=decision)
    assert imported.status_code == 201
    assert client.post(BASE+"/decide",json=decision).status_code == 409
    own = BASE+"/"+str(imported.json()["id"])
    assert client.get(own+"/download").status_code == 403
    assert client.post(own+"/review",json={"action":"verified"}).status_code == 403
    assert client.post(own+"/review",json={"action":"helpful"}).status_code == 204
    with Session(client.app.state.engine) as db:
        assert len(db.scalars(select(Passage)).all()) == 2
    login(client)
    assert client.get(BASE).json()["points"] == 1
    assert client.post(path+"/revoke").status_code == 204
    assert client.get(path+"/download").status_code == 403
    assert client.delete(path).status_code == 204
    login(client,"reader@example.com")
    assert client.get(BASE).json()["items"][0]["pack"] is None
    assert client.delete(own).status_code == 204
    assert client.post(BASE+"/decide",json=decision).status_code == 410


def test_conflict_report_teacher_and_rejected_content(client):
    register(client)
    path,raw = publish(client,proposal(kind="notes"))
    result,data = receiver(client,raw,"Regression is used to study relationships between variables.")
    assert result["conflict"] and not result["duplicate"]
    assert "relationships between variables" in result["local_match"] and "local_match" not in raw
    rejected = client.post(BASE+"/decide",json=dict(data,action="rejected")).json()
    with Session(client.app.state.engine) as db:
        assert db.get(KnowledgePack,rejected["id"]).payload == {}
    client.delete(BASE+"/"+str(rejected["id"]))
    accepted = client.post(BASE+"/decide",json=data).json()
    review = BASE+"/"+str(accepted["id"])+"/review"
    assert client.post(review,json={"action":"report"}).is_success
    with Session(client.app.state.engine) as db:
        assign(db, "reader@example.com", True)
    assert client.post(review,json={"action":"verified"}).status_code == 204
    item = client.get(BASE).json()["items"][0]
    assert item["verified"] and item["reports"] == 1
    assert client.post(review,json={"action":"blocked"}).is_success
    login(client)
    assert client.get(path+"/download").status_code == 410
    assert client.get(BASE).json()["items"][0]["blocked"]
    with Session(client.app.state.engine) as db:
        assign(db, "reader@example.com", False)
    assert client.get(path+"/download").status_code == 200


def test_duplicate_and_untrusted_input(client):
    register(client)
    pack = proposal()
    _, raw = publish(client,pack)
    result,decision = receiver(client,raw,pack["text"])
    assert result["duplicate"]
    assert client.post(BASE+"/decide",json=decision).status_code == 409
    for value in ("{", "[]", "a"*65537, "["*1200, raw.replace("{", '{"title":"extra",',1),
                  raw.replace("Regression","<script>run()</script>"),json.dumps(dict(pack,verified=True))):
        response = client.post(BASE+"/inspect",json=dict(raw=value,notebook_id=decision["notebook_id"]))
        assert response.status_code in (413,422)
    assert client.post(BASE+"/inspect",json=dict(raw=raw,notebook_id=99)).status_code == 404
    assert not client.get(BASE).json()["items"]


@pytest.mark.parametrize("marker", ["Name: Example Learner", "student ID 731", "test@example.com",
                                    "+44 1234 567890", "confidential", r"C:\Users\Sample", "file.pdf",
                                    "\u202ehidden", "https://example.com"])
def test_privacy_gate(client,marker):
    register(client)
    pack = proposal(text="Regression notes include " + marker)
    preview = client.post(BASE+"/preview",json=pack).json()
    assert preview["flags"]
    data = dict(pack=pack,rights=True,consent=True,digest=preview["digest"])
    assert client.post(BASE+"/approve",json=data).status_code == 409
    assert not client.get(BASE).json()["items"]
