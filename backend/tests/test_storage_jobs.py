import sqlite3
from threading import Event
from time import monotonic, sleep

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import update

from app import ollama, summarizer
from app.backup import SCHEMA_VERSION, snapshot
from app.config import Settings
from app.main import create_app
from app.models import SummaryJob

ACCOUNT = {"email": "first@example.com", "password": "test-passphrase"}
DATA = {"retain_source": True, "source": {"text": "A label is the expected answer."}}
URL = "/api/jobs"


def config(path):
    return Settings(database_path=path, jwt_secret="z" * 48, ollama_enabled=False, advanced_features=True)


def wait_for(client, path, state):
    end = monotonic() + 8
    while monotonic() < end:
        response = client.get(path).json()
        if response["state"] == state:
            return response
        sleep(0.04)
    pytest.fail(f"Job did not reach {state}")


def test_upgrade_backup_restore_and_login(tmp_path):
    path = tmp_path / "original.db"
    with TestClient(create_app(config(path))) as api:
        before = api.post("/api/auth/register", json=ACCOUNT).json()
        note = api.post("/api/summaries", json={"title": "Course", "content": "Original"}).json()
    with sqlite3.connect(path) as db:
        db.execute("DROP TABLE summary_jobs")
        db.execute("PRAGMA user_version=0")
    for _ in range(2):
        with TestClient(create_app(config(path))) as api:
            assert api.post("/api/auth/login", json=ACCOUNT).json() == before
            assert api.get("/api/summaries").json() == [note]
            assert api.get("/api/summaries?limit=1&offset=1").json() == []
    backups = list((tmp_path / "backups").glob("*.db"))
    assert len(backups) == 1
    with sqlite3.connect(backups[0]) as db:
        assert db.execute("PRAGMA user_version").fetchone()[0] == 0
    restored = tmp_path / "restored.db"
    snapshot(backups[0], restored)
    with pytest.raises(FileExistsError):
        snapshot(restored, path)
    with TestClient(create_app(config(restored))) as api:
        assert api.post("/api/auth/login", json=ACCOUNT).json() == before
        assert api.get("/api/summaries").json() == [note]
        assert api.get(f"/api/summaries/{note['id']}/export/pdf").content.startswith(b"%PDF")
    with sqlite3.connect(restored) as db:
        assert db.execute("PRAGMA user_version").fetchone()[0] == SCHEMA_VERSION


def test_unknown_schema_and_transaction_rollback(tmp_path):
    path = tmp_path / "sample.db"
    with sqlite3.connect(path) as db:
        db.execute("CREATE TABLE users (id INTEGER PRIMARY KEY)")
    with pytest.raises(ValueError, match="Incomplete schema"):
        with TestClient(create_app(config(path))):
            pass
    with sqlite3.connect(path) as db:
        assert db.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall() == [("users",)]
        db.execute("PRAGMA user_version=999")
    with pytest.raises(ValueError, match="Unsupported"):
        with TestClient(create_app(config(path))):
            pass


def test_jobs_consent_isolation_and_removal(client):
    assert client.get(URL).status_code == 401
    client.post("/api/auth/register", json=ACCOUNT)
    for bad in ({"source": DATA["source"]}, {**DATA, "retain_source": False}):
        assert client.post(URL, json=bad).status_code == 422
    created = client.post(URL, json=DATA)
    assert created.status_code == 202, created.text
    path = URL + "/" + created.json()["id"]
    done = wait_for(client, path, "completed")
    assert done["result"]["summary"] == "- " + DATA["source"]["text"]
    assert "submission" not in client.get(URL).json()["items"][0]
    assert client.get("/api/summaries").json() == []
    client.post("/api/auth/register", json={**ACCOUNT, "email": "next@example.com"})
    assert client.get(URL).json()["items"] == []
    for method, suffix in (("get", ""), ("delete", ""), ("post", "/retry"), ("post", "/cancel")):
        assert getattr(client, method)(path + suffix).status_code == 404
    client.post("/api/auth/login", json=ACCOUNT)
    assert client.delete(path).status_code == 204
    assert client.get(path).status_code == 404


def test_cancel_while_running_and_retry(client, monkeypatch):
    real = summarizer.summarize
    release, running = Event(), Event()

    def slow(*args):
        running.set()
        assert release.wait(10)
        return real(*args)

    client.post("/api/auth/register", json=ACCOUNT)
    monkeypatch.setattr(summarizer, "summarize", slow)
    path = URL + "/" + client.post(URL, json=DATA).json()["id"]
    try:
        assert running.wait(5)
        second = URL + "/" + client.post(URL, json=DATA).json()["id"]
        assert client.get(second).json()["state"] == "queued"
        assert client.delete(path).status_code == 409
        for job in (path, second):
            assert client.post(job + "/cancel").json()["state"] == "cancelled"
        assert client.post(path + "/retry").json()["attempt"] == 2
        assert client.post(path + "/retry").status_code == 409
    finally:
        release.set()
    assert wait_for(client, path, "completed")["attempt"] == 2
    assert client.get(second).json()["result"] is None


def test_failed_restart_and_expiry(tmp_path, monkeypatch):
    settings = config(tmp_path / "queue.db")
    with TestClient(create_app(settings)) as api:
        api.post("/api/auth/register", json=ACCOUNT)
        with monkeypatch.context() as patch:
            def fail(*args):
                raise MemoryError("private diagnostic")
            patch.setattr(summarizer, "summarize", fail)
            path = URL + "/" + api.post(URL, json=DATA).json()["id"]
            assert "private diagnostic" not in wait_for(api, path, "failed")["error"]
        assert api.post(path + "/retry").status_code == 200
        wait_for(api, path, "completed")
        with api.app.state.engine.begin() as db:
            db.execute(update(SummaryJob).values(state="processing", result=None))
    with TestClient(create_app(settings)) as api:
        api.post("/api/auth/login", json=ACCOUNT)
        assert api.get(path).json()["state"] == "interrupted"
        assert api.post(path + "/retry").status_code == 200
        wait_for(api, path, "completed")
        with api.app.state.engine.begin() as db:
            db.exec_driver_sql("UPDATE summary_jobs SET updated_at='2001-01-01'")
        api.app.state.queue.cleanup()
        assert api.get(URL).json()["items"] == []


def test_budget_and_low_performance_skip_inference(monkeypatch):
    def show_only(path, *args):
        assert path == "/api/show"
        return {"details": {"format": "gguf"}, "model_info": {"general.parameter_count": 10**10}}
    monkeypatch.setattr(ollama, "_post", show_only)
    settings = Settings(jwt_secret="t" * 48, ollama_enabled=True, model_budget_mb=2048)
    with pytest.raises(ollama.OllamaUnavailable):
        ollama.check_local_model(settings)
    settings.low_performance = True
    monkeypatch.setattr(ollama, "_post", lambda *args: pytest.fail("unexpected request"))
    with pytest.raises(ollama.OllamaUnavailable):
        ollama.check_local_model(settings)
