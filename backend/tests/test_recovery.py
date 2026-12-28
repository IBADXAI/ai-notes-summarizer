"""Use only disposable accounts. Never print the issued code."""
import secrets
import sqlite3
from concurrent.futures import ThreadPoolExecutor
from io import StringIO

import bcrypt
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app import recovery
from app.config import Settings
from app.main import create_app
from app.models import RecoveryCode, User

SIGNUP = "/api/auth/register"
RESET = "/api/auth/reset-password"
ROTATE = "/api/auth/recovery-code"
LOGIN = "/api/auth/login"
ME = "/api/auth/me"
ACCOUNT = {"email": "reader@example.com", "password": secrets.token_hex(16)}


def test_recovery_invalidates_all_sessions_and_preserves_owned_data(client):
    response = client.post(SIGNUP, json=ACCOUNT)
    code = response.json()["recovery_code"]
    assert response.headers["cache-control"] == "no-store"
    assert len(code.replace("-", "")) == 32
    assert "recovery_code" not in client.get(ME).json()
    with Session(client.app.state.engine) as db:
        stored = db.get(RecoveryCode, 1)
        assert stored.digest == recovery.digest(code) and stored.expires_at is None
    first = dict(client.cookies)
    note = {"title": "Study", "content": "Keep this summary."}
    client.post("/api/summaries", json=note)
    client.post("/api/notebooks", json={"title": "Keep this book"})
    client.post(LOGIN, json={**ACCOUNT, "remember_me": True})
    second = dict(client.cookies)
    client.post(SIGNUP, json={**ACCOUNT, "email": "other@example.com"})
    other = dict(client.cookies)
    client.cookies.clear()
    new = {"email": " READER@example.com ", "password": secrets.token_hex(16)}
    assert client.post(RESET, json=new).status_code == 422
    bad = client.post(RESET, json={**new, "code": "invalid"})
    missing = client.post(RESET, json={**new, "email": "absent@example.com", "code": code})
    assert bad.status_code == missing.status_code == 400 and bad.json() == missing.json()
    assert client.post(RESET, json={**new, "email": "other@example.com", "code": code}).status_code == 400
    for password in ("short", "😀"*19, ACCOUNT["password"]):
        denied = client.post(RESET, json={**new, "code": code, "password": password})
        assert denied.status_code == 422 and code not in denied.text and password not in denied.text
    body = {**new, "code": code.lower().replace("-", " ")}
    reset = client.post(RESET, json=body)
    assert reset.status_code == 200 and reset.json()["recovery_code"] != code
    assert client.get(ME).status_code == 401
    assert client.post(RESET, json=body).status_code == 400
    for cookies in (first, second):
        client.cookies.update(cookies)
        assert client.get(ME).status_code == 401
    client.cookies.update(other)
    assert client.get(ME).json()["email"] == "other@example.com"
    client.cookies.clear()  # Discard manually injected cookies before a normal browser login.
    assert client.post(LOGIN, json=ACCOUNT).status_code == 401
    assert client.post(LOGIN, json=new).status_code == 200
    assert client.get(ME).json()["email"] == ACCOUNT["email"]
    assert client.get("/api/summaries").json()[0]["content"] == note["content"]
    assert client.get("/api/notebooks").json()[0]["title"] == "Keep this book"
    with Session(client.app.state.engine) as db:
        assert bcrypt.checkpw(new["password"].encode(), db.get(User, 1).password_hash.encode())


def test_current_password_required_for_rotation_and_rate_limits(client):
    assert client.post(ROTATE, json={"password": "test"}).status_code == 401
    code = client.post(SIGNUP, json=ACCOUNT).json()["recovery_code"]
    assert client.post(ROTATE, json={"password": "incorrect"}).status_code == 403
    assert client.post(ROTATE, json={"password": "😀"*19}).status_code == 422
    updated = client.post(ROTATE, json={"password": ACCOUNT["password"]})
    assert updated.status_code == 200 and updated.json()["recovery_code"] != code
    body = {**ACCOUNT, "code": code, "password": secrets.token_hex(16)}
    assert client.post(RESET, json=body, headers={"Origin": "https://example.org"}).status_code == 403
    assert client.post(RESET, json=body).status_code == 400
    for _ in range(12):
        result = client.post(RESET, json=body)
    assert result.status_code == 429


def test_simultaneous_resets_consume_a_code_only_once(client):
    code = client.post(SIGNUP, json=ACCOUNT).json()["recovery_code"]
    def redeem(_):
        body = {**ACCOUNT, "password": secrets.token_hex(16), "code": code}
        return client.post(RESET, json=body).status_code
    with ThreadPoolExecutor(max_workers=2) as pool:
        assert sorted(pool.map(redeem, range(2))) == [200, 400]


def test_upgrade_and_admin_assistance(tmp_path, monkeypatch):
    path = tmp_path / "legacy.db"
    settings = Settings(_env_file=None, database_path=path, jwt_secret=secrets.token_hex(32))
    with TestClient(create_app(settings)) as first:
        first.post(SIGNUP, json=ACCOUNT)
        first.post("/api/summaries", json={"title": "Old", "content": "Preserve me."})
    with sqlite3.connect(path) as db:
        db.executescript("DROP TABLE recovery_codes; PRAGMA user_version=14;")
    with TestClient(create_app(settings)) as upgraded:
        assert upgraded.post(LOGIN, json=ACCOUNT).is_success
    assert len(list((tmp_path / "backups").glob("*-v14-*.db"))) == 1
    monkeypatch.setattr(recovery, "elevated", lambda: False)
    with pytest.raises(PermissionError):
        recovery.admin_recovery(settings)

    class Terminal(StringIO):
        def isatty(self):
            return True

    def assist(confirm):
        output = Terminal()
        with monkeypatch.context() as m:
            m.setattr(recovery, "elevated", lambda: True)
            m.setattr(recovery.sys, "stdin", Terminal(ACCOUNT["email"] + "\n" + confirm + "\n"))
            m.setattr(recovery.sys, "stdout", output)
            recovery.admin_recovery(settings)
        return output.getvalue().splitlines()[-1]

    assert "Cancelled" in assist("NO")
    monkeypatch.setattr(recovery, "time", lambda: 1)
    expired = assist("VERIFIED")
    with TestClient(create_app(settings)) as client:
        change = {**ACCOUNT, "password": secrets.token_hex(16)}
        assert client.post(RESET, json={**change, "code": expired}).status_code == 400
    monkeypatch.undo()
    active = assist("VERIFIED")
    with TestClient(create_app(settings)) as client:
        assert client.post(RESET, json={**change, "code": active}).status_code == 200
        assert client.post(RESET, json={**change, "code": active}).status_code == 400
        assert client.post(LOGIN, json=change).is_success
        assert client.get("/api/summaries").json()[0]["content"] == "Preserve me."
