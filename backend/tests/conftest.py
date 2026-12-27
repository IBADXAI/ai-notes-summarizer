import socket

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


@pytest.fixture(autouse=True)
def offline_only(monkeypatch):
    """Catch outbound attempts even when a fallback swallows the network error."""
    attempts = []

    def check(host):
        # Windows asyncio builds its wakeup socket pair over loopback.
        if host in ("127.0.0.1", "::1"):
            return
        attempts.append("unexpected network operation")
        raise OSError("Network disabled in backend tests")

    def guard(original):
        def send(sock, *args):
            check(args[-1][0])
            return original(sock, *args)
        return send

    resolve = socket.getaddrinfo

    def local_resolution(host, *args, **kwargs):
        check(host)
        return resolve(host, *args, **kwargs)

    for method in ("connect", "connect_ex", "sendto"):
        monkeypatch.setattr(socket.socket, method, guard(getattr(socket.socket, method)))
    monkeypatch.setattr(socket, "getaddrinfo", local_resolution)
    yield
    assert not attempts, "Backend attempted network I/O. Mock approved model traffic explicitly."


@pytest.fixture
def client(tmp_path):
    settings = Settings(
        database_path=tmp_path / "test.db", jwt_secret="a" * 48, cookie_secure=False,
        ollama_enabled=False, advanced_features=True,
    )
    with TestClient(create_app(settings)) as test_client:
        yield test_client
