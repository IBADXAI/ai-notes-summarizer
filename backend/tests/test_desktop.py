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
    finally:
        second.stop()
