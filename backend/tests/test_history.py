import sqlite3

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


BASE = "/api/summaries"
NOTE = {
    "title": "Café & ecology",
    "content": "## Overview\nWater enters the soil.\n\n## Details\n- Runoff can decrease.",
    "source_type": "file",
    "filename": "fieldwork.pdf",
    "file_size": 3500,
    "source_word_count": 160,
    "source_character_count": 910,
    "source_snippet": "Private excerpt from the original field notes.",
    "key_terms": [{"term": "Infiltration", "definition": "Movement of water into soil."}],
    "key_takeaways": ["Trees can slow runoff."],
    "engine_used": "extractive",
    "chunk_count": 2,
    "compression_ratio": 0.21,
    "length": "short",
    "style": "structured_headings",
}


def signup(client, email):
    result = client.post("/api/auth/register", json={"email": email, "password": "passphrase"})
    assert result.status_code == 201
    return result.json()


def test_history_are_owner_only(client):
    owner = signup(client, "owner@example.com")
    created = client.post(BASE, json=NOTE)
    assert created.status_code == 201
    row = created.json()
    assert row["user_id"] == owner["id"]
    assert row["created_at"].endswith("Z")
    assert all(row[k] == value for k, value in NOTE.items())
    url = f"{BASE}/{row['id']}"
    assert client.get(url).json() == row
    assert client.get(BASE).json() == [row]
    client.post("/api/auth/logout")
    assert client.get(url).status_code == 401
    other = signup(client, "other@example.com")
    assert client.get(BASE).json() == []
    assert client.post(BASE, json={**NOTE, "user_id": owner["id"]}).status_code == 422
    assert client.get(url).status_code == 404
    assert client.patch(url, json={"title": "changed"}).status_code == 404
    assert client.delete(url).status_code == 404
    personal = client.post(BASE, json={"title": "Private", "summary": "Other user"}).json()
    assert personal["user_id"] == other["id"]
    assert client.get(BASE).json() == [personal]

    client.post("/api/auth/logout")
    client.post("/api/auth/login", json={"email": owner["email"], "password": "passphrase"})
    assert client.get(url).json() == row
    assert client.delete(f"{BASE}/{personal['id']}").status_code == 404
    assert client.delete(url).status_code == 204


def test_legacy_summary_survives_two_startups(tmp_path):
    path = tmp_path / "old.db"
    with sqlite3.connect(path) as db:
        db.executescript("""
            CREATE TABLE summaries (
              id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL,
              title TEXT NOT NULL, content TEXT NOT NULL,
              created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL
            );
            INSERT INTO summaries VALUES (32, 1, 'Old title', 'Original text',
              '2025-01-01 10:00:00', '2025-01-01 10:00:00');
        """)
    config = Settings(database_path=path, jwt_secret="t" * 48, cookie_secure=False)
    with TestClient(create_app(config)) as first:
        signup(first, "old@example.com")
        old = first.get(f"{BASE}/32").json()
        assert old["content"] == "Original text"
        assert old["key_terms"] == [] and old["key_takeaways"] == []
        assert old["created_at"] == "2025-01-01T10:00:00Z"
    with TestClient(create_app(config)) as second:
        second.post("/api/auth/login", json={"email": "old@example.com", "password": "passphrase"})
        assert second.get(f"{BASE}/32").json() == old
