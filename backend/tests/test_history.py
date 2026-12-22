import sqlite3
from io import BytesIO

import pymupdf
import pytest
from docx import Document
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


def test_history_and_exports_are_owner_only(client):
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
    for fmt in ("pdf", "docx", "txt"):
        assert client.get(f"{url}/export/{fmt}").status_code == 401
        assert client.post(f"{BASE}/export/{fmt}", json=NOTE).status_code == 401

    other = signup(client, "other@example.com")
    assert client.get(BASE).json() == []
    assert client.post(BASE, json={**NOTE, "user_id": owner["id"]}).status_code == 422
    assert client.get(url).status_code == 404
    assert client.patch(url, json={"title": "changed"}).status_code == 404
    for fmt in ("pdf", "docx", "txt"):
        assert client.get(f"{url}/export/{fmt}").status_code == 404
    assert client.delete(url).status_code == 404
    personal = client.post(BASE, json={"title": "Private", "summary": "Other user"}).json()
    assert personal["user_id"] == other["id"]
    assert client.get(BASE).json() == [personal]

    client.post("/api/auth/logout")
    client.post("/api/auth/login", json={"email": owner["email"], "password": "passphrase"})
    assert client.get(url).json() == row
    assert client.delete(f"{BASE}/{personal['id']}").status_code == 404
    assert client.delete(url).status_code == 204
    assert client.get(f"{url}/export/pdf").status_code == 404


@pytest.mark.parametrize("fmt,mime", [
    ("pdf", "application/pdf"),
    ("docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"),
    ("txt", "text/plain"),
])
def test_downloads_round_trip_with_and_without_saving(client, fmt, mime):
    signup(client, "export@example.com")
    draft = client.post(f"{BASE}/export/{fmt}", json=NOTE)
    assert client.get(BASE).json() == []
    row = client.post(BASE, json=NOTE).json()
    saved = client.get(f"{BASE}/{row['id']}/export/{fmt}")
    for result in (draft, saved):
        assert result.status_code == 200
        assert result.headers["content-type"].startswith(mime)
        assert result.headers["cache-control"] == "no-store"
        assert "attachment;" in result.headers["content-disposition"]
        assert f".{fmt}" in result.headers["content-disposition"]
        if fmt == "pdf":
            with pymupdf.open(stream=result.content, filetype="pdf") as pdf:
                text = "\n".join(page.get_text() for page in pdf)
        elif fmt == "docx":
            text = "\n".join(p.text for p in Document(BytesIO(result.content)).paragraphs)
        else:
            text = result.content.decode("utf-8")
        for value in (NOTE["title"], "Water enters the soil.", "Runoff can decrease.",
                      "Infiltration", "Movement of water into soil.", "Trees can slow runoff."):
            assert value in text
        assert NOTE["source_snippet"] not in text
        if fmt == "docx":
            doc = Document(BytesIO(result.content))
            assert "Nukta" in doc.core_properties.author
            assert "Nukta" in doc.sections[0].footer.paragraphs[0].text
        else:
            assert "Nukta" in text


def test_export_validation_and_multilingual_pagination(client):
    signup(client, "pdf@example.com")
    assert client.post(f"{BASE}/export/html", json=NOTE).status_code == 422
    assert client.post(BASE, json={**NOTE, "source_snippet": "x" * 501}).status_code == 422
    content = "α < β & 東京\n" + "A paragraph of field notes.\n" * 120 + "Final paragraph."
    response = client.post(f"{BASE}/export/pdf", json={
        **NOTE, "title": "../Bad\r\nName", "content": content,
    })
    assert "\r" not in response.headers["content-disposition"]
    with pymupdf.open(stream=response.content, filetype="pdf") as pdf:
        assert len(pdf) > 1
        assert "α < β & 東京" in pdf[0].get_text()
        assert "Final paragraph." in "".join(p.get_text() for p in pdf)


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
        assert second.get(f"{BASE}/32/export/txt").status_code == 200
