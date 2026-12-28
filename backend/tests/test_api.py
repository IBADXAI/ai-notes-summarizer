import time

import bcrypt
import jwt
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import LEGACY_COOKIE
from app.models import User


ACCOUNT = {"name": "Sam Lee", "email": "Sam@example.com", "password": "a-test-password"}
SUMMARY = {"title": "Biology", "content": "My notes on photosynthesis."}


def register(client, email=ACCOUNT["email"]):
    response = client.post("/api/auth/register", json={**ACCOUNT, "email": email})
    assert response.status_code == 201, response.text
    data = response.json()
    assert data.pop("recovery_code")
    return data


def test_academic_endpoints_only(client):
    register(client)
    for path in ("/docs", "/redoc", "/api/exchange", "/api/insights", "/api/jobs", "/api/privacy"):
        assert client.get(path).status_code == 404
    assert client.post("/api/summarize/review", json={}).status_code == 404
    assert client.post("/api/summaries/export/pdf", json={}).status_code == 422


def test_authentication_and_logout_revocation(client):
    assert client.get("/api/health").json() == {"status": "ok"}
    assert client.get("/api/auth/session").json() is None
    user = register(client)
    assert user == {"id": 1, "email": "sam@example.com", "name": "Sam Lee"}
    assert client.get("/api/auth/session").json() == user
    assert client.get("/api/auth/me").json() == user
    with Session(client.app.state.engine) as db:
        stored = db.scalar(select(User)).password_hash
        assert bcrypt.checkpw(ACCOUNT["password"].encode(), stored.encode())
    duplicate = client.post("/api/auth/register", json={**ACCOUNT, "email": user["email"]})
    assert duplicate.status_code == 409

    cookie_name = client.app.state.settings.session_cookie
    token = client.cookies[cookie_name]
    assert client.post("/api/auth/logout").status_code == 204
    assert cookie_name not in client.cookies
    assert client.get("/api/auth/me", headers={"Cookie": f"{cookie_name}={token}"}).status_code == 401
    assert client.post("/api/auth/logout").status_code == 204

    login = {"email": user["email"], "password": ACCOUNT["password"]}
    assert client.post("/api/auth/login", json={**login, "password": "wrong"}).status_code == 401
    result = client.post("/api/auth/login", json={**login, "remember_me": True})
    assert result.json() == user
    cookie = result.headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=strict" in cookie and "max-age=2592000" in cookie
    assert client.get("/api/auth/me").json() == user


def test_expired_or_invalid_cookie(client):
    register(client)
    cookie_name = client.app.state.settings.session_cookie
    claims = jwt.decode(client.cookies[cookie_name], "a" * 48, algorithms=["HS256"])
    expired = jwt.encode({**claims, "exp": int(time.time()) - 1}, "a" * 48, algorithm="HS256")
    client.cookies.clear()
    for token in ("invalid", expired):
        result = client.get("/api/auth/me", headers={"Cookie": f"{cookie_name}={token}"})
        assert result.status_code == 401


def test_legacy_cookie_and_email_whitespace(client):
    user = register(client)
    name = client.app.state.settings.session_cookie
    token = client.cookies[name]
    client.cookies.clear()
    header = {"Cookie": f"{LEGACY_COOKIE}={token}"}
    assert client.get("/api/auth/me", headers=header).json() == user
    client.post("/api/auth/logout", headers=header)
    assert client.get("/api/auth/me", headers=header).status_code == 401
    credentials = {"email": "  SAM@Example.com\t", "password": ACCOUNT["password"]}
    assert client.post("/api/auth/login", json=credentials).json() == user
    credentials["password"] += " "
    assert client.post("/api/auth/login", json=credentials).status_code == 401


def test_inputs_and_origin(client):
    for password in ("short", "😀" * 19):
        response = client.post("/api/auth/register", json={**ACCOUNT, "password": password})
        assert response.status_code == 422
        assert password not in response.text
    denied = client.post(
        "/api/auth/register", json=ACCOUNT, headers={"Origin": "https://other.example"}
    )
    assert denied.status_code == 403


def test_guests_cannot_access_summaries(client):
    for method, path in [
        ("GET", ""), ("POST", ""), ("GET", "/1"), ("PATCH", "/1"), ("DELETE", "/1")
    ]:
        result = client.request(method, f"/api/summaries{path}", json=SUMMARY)
        assert result.status_code == 401


def test_two_users_have_separate_summaries(client):
    owner = register(client)
    base = "/api/summaries"
    result = client.post(base, json=SUMMARY)
    assert result.status_code == 201
    saved = result.json()
    assert saved["user_id"] == owner["id"]
    url = f"{base}/{saved['id']}"
    assert client.get(base).json() == [saved]
    assert client.get(url).json() == saved
    client.post("/api/auth/logout")

    register(client, "other@example.com")
    assert client.get(base).json() == []
    assert client.get(url).status_code == 404
    assert client.patch(url, json={"content": "changed"}).status_code == 404
    assert client.delete(url).status_code == 404
    assert client.post(base, json={**SUMMARY, "user_id": owner["id"]}).status_code == 422
    client.post("/api/auth/logout")

    client.post("/api/auth/login", json={"email": owner["email"], "password": ACCOUNT["password"]})
    assert client.get(url).json() == saved
    for patch in ({}, {"title": "  "}, {"content": None}, {"user_id": 2}):
        assert client.patch(url, json=patch).status_code == 422
    edited = client.patch(url, json={"title": "New title"}).json()
    assert edited["title"] == "New title" and edited["content"] == SUMMARY["content"]
    assert client.delete(url).status_code == 204
    assert client.get(url).status_code == 404
    assert client.get(base).json() == []
