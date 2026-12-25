import json
from io import BytesIO
from zipfile import ZipFile

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import COOKIE
from app.models import AudioTrack, Base, Recording, User
from app.privacy import selections
from test_exchange import login, proposal, publish
from test_notebooks import add, create, register


def action(client, name, password="student-pass", confirm=True):
    return client.post("/api/privacy", json=dict(password=password, action=name, confirm=confirm))


def account(client, email, content):
    register(client, email)
    book = create(client, content)
    assert add(client, book, "notes.txt", content.encode()).status_code == 201
    assert client.post(book+"/cards", json=dict(front=content, back="Definition")).status_code == 200
    assert client.post("/api/summaries", json=dict(title="Title", content=content)).status_code == 201
    with Session(client.app.state.engine) as db:
        rec = Recording(notebook_id=int(book.split("/")[-1]), title=content, source_ids=[],
                        duration=12, size=len(content), details={})
        db.add(rec)
        db.flush()
        db.add(AudioTrack(recording_id=rec.id, track=0, mp3=content.encode()))
        db.commit()


def test_owner_zip_and_erasure(client):
    assert action(client, "export").status_code == 401
    account(client, "other@example.com", "OtherPrivate")
    account(client, "learner@example.com", "MyPrivate")
    token = client.cookies[COOKIE]
    assert action(client, "export", "incorrect").status_code == 401
    assert action(client, "delete", confirm=False).status_code == 422
    response = action(client, "export")
    assert response.status_code == 200 and response.headers["cache-control"] == "no-store"
    with ZipFile(BytesIO(response.content)) as archive:
        tables = {m.__tablename__ for m, _ in selections(2)}
        assert tables == set(Base.metadata.tables) - {"users", "login_sessions", "withdrawn_packs"}
        assert archive.testzip() is None
        assert json.loads(archive.read("account.json"))["email"] == "learner@example.com"
        assert archive.read("audio/2-0.mp3") == b"MyPrivate"
        assert b"MyPrivate" in archive.read("passages.jsonl")
        assert b"MyPrivate" in archive.read("flashcards.jsonl")
        raw = b"".join(archive.read(n) for n in archive.namelist())
        for private in [b"OtherPrivate", b"other@example.com", b"password_hash", token.encode()]:
            assert private not in raw
    assert action(client, "delete", "incorrect").status_code == 401
    assert action(client, "delete").status_code == 204
    assert COOKIE not in client.cookies
    assert client.get("/api/auth/me", headers={"Cookie": f"{COOKIE}={token}"}).status_code == 401
    with Session(client.app.state.engine) as db:
        assert db.get(User, 2) is None and db.get(User, 1)
        assert db.scalars(select(AudioTrack.mp3)).all() == [b"OtherPrivate"]
        assert db.connection().exec_driver_sql("PRAGMA foreign_key_check").fetchall() == []
    register(client, "new@example.com")
    assert client.get("/api/auth/me").json()["id"] == 3
    assert client.get("/api/notebooks").json() == []
    login(client, "other@example.com")
    assert client.get("/api/summaries").json()[0]["content"] == "OtherPrivate"


def test_sign_out_others_and_withdraw_all(client):
    register(client)
    old = client.cookies[COOKIE]
    login(client)
    current = client.cookies[COOKIE]
    assert action(client, "sessions").status_code == 204
    client.cookies.clear()
    assert client.get("/api/auth/me", headers={"Cookie": f"{COOKIE}={old}"}).status_code == 401
    client.cookies.set(COOKIE, current, domain="testserver.local", path="/api")
    _, raw = publish(client, proposal())
    assert action(client, "revoke").status_code == 204
    assert client.get("/api/exchange").json()["items"][0]["withdrawn"]
    _, next_file = publish(client, proposal(title="Learning"))
    assert action(client, "delete").status_code == 204
    register(client, "reader@example.com")
    book = int(create(client).split("/")[-1])
    for pack in (raw, next_file):
        assert client.post("/api/exchange/inspect", json={"notebook_id": book, "raw": pack}).status_code == 410


def test_request_controls(client):
    assert client.get("/api/health", headers={"host": "untrusted.invalid"}).status_code == 400
    assert client.post("/api/auth/logout", headers={"Sec-Fetch-Site": "same-site"}).status_code == 403
    assert client.post("/api/auth/login", content=b"x"*8193).status_code == 413
    assert client.post("/api/auth/login", content=iter([b"x"*8193])).status_code == 413
    # The streamed, oversized attempt already consumed one slot.
    for _ in range(11):
        assert client.post("/api/auth/login", json={}).status_code == 422
    assert client.post("/api/auth/login", json={}).status_code == 429
    assert client.get("/api/health").status_code == 200
