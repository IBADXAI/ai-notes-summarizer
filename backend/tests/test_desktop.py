import json
from http.client import HTTPConnection

import pytest

from app.desktop import DesktopServer
from app.config import Settings


def call(node, path, data=None, cookie=""):
    c = HTTPConnection("127.0.0.1", node.port, timeout=10)
    try:
        c.request("GET" if data is None else "POST", path, json.dumps(data) if data else None,
                  {"Content-Type":"application/json", "Cookie":cookie})
        r = c.getresponse()
        return r.status, r.read(), r.headers.get("Set-Cookie","").split(";")[0]
    finally:
        c.close()


def test_owned_server_restart_conflict(tmp_path):
    web = tmp_path / "dist"
    web.mkdir()
    (web / "index.html").write_text("Test UI")
    settings = Settings(_env_file=None, database_path=tmp_path/"test.db", jwt_secret="t"*48)
    node = DesktopServer(settings, 0, web)
    node.start()
    creds = dict(email="desktop@example.com", password="desktop-test")
    try:
        assert node.healthy()
        assert call(node, "/dashboard")[:2] == (200, b"Test UI")
        assert call(node, "/notes.db")[0] == 404
        with pytest.raises(OSError):
            DesktopServer(settings, node.port, web)
        assert node.healthy()
        code, _, cookie = call(node, "/api/auth/register", creds)
        assert code == 201
    finally:
        node.stop()
    assert not node.thread.is_alive() and not node.healthy()
    second = DesktopServer(settings, 0, web)
    second.start()
    try:
        assert call(second, "/api/auth/me", cookie=cookie)[0] == 200
        assert call(second, "/api/auth/logout", {}, cookie)[0] == 204
        assert call(second, "/api/auth/me", cookie=cookie)[0] == 401
        assert call(second, "/api/auth/login", creds)[0] == 200
    finally:
        second.stop()


def test_two_local_workspaces_keep_independent_accounts_and_cookies(tmp_path):
    from fastapi.testclient import TestClient
    from app.main import create_app

    a = Settings(_env_file=None, database_path=tmp_path/"a.db", jwt_secret="a"*48)
    b = Settings(_env_file=None, database_path=tmp_path/"b.db", jwt_secret="b"*48)
    user = {"email": "student@example.com", "password": "first-test-password"}
    with TestClient(create_app(a)) as first, TestClient(create_app(b)) as second:
        assert first.post("/api/auth/register", json=user).status_code == 201
        assert second.post("/api/auth/register", json={**user, "password": "second-test-password"}).status_code == 201
        assert a.workspace != b.workspace
        first.cookies.update(second.cookies)
        assert first.get("/api/auth/me").status_code == 200
        assert first.get("/api/auth/session").headers["X-Nukta-Workspace"] == a.workspace
        assert second.post("/api/auth/login", json=user).status_code == 401
        assert first.post("/api/auth/login", json=user).status_code == 200
        first.post("/api/auth/logout")
        assert b.session_cookie in first.cookies
        assert first.get("/api/auth/me").status_code == 401


def test_existing_database_selector_prevents_accidental_empty_workspace(tmp_path):
    from app.academic_start import select_database
    settings = Settings(_env_file=None, jwt_secret="a"*48)
    missing = tmp_path / "wrong.db"
    with pytest.raises(ValueError, match="not found"):
        select_database(settings, missing)
    assert not missing.exists()


def test_launcher_opens_the_healthy_dashboard_on_port_conflict(tmp_path, monkeypatch):
    import socket
    from urllib.parse import urlsplit
    from app import academic_start, desktop

    (tmp_path / "index.html").write_text("Test UI")
    monkeypatch.setenv("NUKTA_TEST_RUN", "1")
    monkeypatch.setenv("DATABASE_PATH", str(tmp_path / "launch.db"))
    monkeypatch.setenv("JWT_SECRET", "a" * 48)
    monkeypatch.setattr(academic_start, "prepare", lambda: None)
    monkeypatch.setattr(desktop, "DesktopServer",
                        lambda settings, port: DesktopServer(settings, port, tmp_path))
    opened = []

    def browser(url):
        address = urlsplit(url)
        assert address.hostname == "127.0.0.1" and address.path == "/dashboard"
        assert address.port != occupied
        connection = HTTPConnection(address.hostname, address.port, timeout=5)
        connection.request("GET", address.path)
        assert connection.getresponse().read() == b"Test UI"
        connection.close()
        opened.append(url)
        raise KeyboardInterrupt  # End this launch after intercepting the OS browser call.

    monkeypatch.setattr(academic_start.webbrowser, "open", browser)
    with socket.socket() as reserved:
        reserved.bind(("127.0.0.1", 0))
        reserved.listen()
        occupied = reserved.getsockname()[1]
        monkeypatch.setattr("sys.argv", ["academic_start", "--port", str(occupied)])
        academic_start.main()
    assert len(opened) == 1
