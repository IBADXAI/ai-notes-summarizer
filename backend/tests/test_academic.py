from io import BytesIO
from threading import Event

import pytest
from fastapi.testclient import TestClient

from app import narration
from app.config import Settings
from app.main import create_app
from test_notebooks import add, create, register

LECTURE = b"Regression is a way to predict a number.\nClassification is a way to predict a category.\nClustering is a way to group similar observations."


def test_academic_defaults_and_owned_study(tmp_path):
    config = Settings(_env_file=None, database_path=tmp_path/"academic.db",
                      jwt_secret="t"*48)
    with TestClient(create_app(config)) as client:
        assert client.get("/api/academic/dashboard").status_code == 401
        register(client)
        assert client.get("/api/exchange").status_code == 404
        assert client.get("/api/insights").status_code == 404
        book = create(client)
        assert client.get(book+"/vivas").status_code == 404
        assert client.get(book+"/exam").status_code == 404
        assert add(client, book, "lecture.wav", b"narration").status_code == 415
        result = add(client, book, "lecture.txt", LECTURE)
        assert result.status_code == 201
        source = result.json()["id"]
        assert client.get("/api/academic/dashboard").json()["documents"] == 1
        response = client.post(book+"/learn/practice", json={"ids":[source],"retain":True})
        assert response.status_code == 200, response.text
        quiz = response.json()
        assert quiz["kind"] == "choice" and len(quiz["options"]) >= 2
        saved = client.post("/api/summaries",json={"title":"Test","content":"- Regression predicts numbers.",
                            "engine_used":"extractive", "source_type":"notebook","notebook_id":int(book.split("/")[-1])})
        assert saved.status_code == 201
        url = "/api/summaries/"+str(saved.json()["id"])
        register(client,"other@example.com")
        assert client.post(url+"/audio").status_code == 404
        assert client.post(book+"/learn/practice",json={"ids":[source],"retain":True}).status_code == 404
        assert client.get("/api/academic/dashboard").json()["documents"] == 0
    with TestClient(create_app(config)) as restarted:
        response = restarted.post("/api/auth/login",json={"email":"learner@example.com","password":"student-pass"})
        assert response.status_code == 200
        report = restarted.get("/api/academic/dashboard").json()
        assert report["generated"] == report["documents"] == 1
        assert restarted.get(url).json()["notebook_id"] == int(book.split("/")[-1])
        assert restarted.get(book+"/learn").json()["active"]["token"] == quiz["token"]


def test_summary_mp3_decodes(client, tmp_path):
    import os
    if os.name != "nt":
        pytest.skip("Windows speech integration")
    pytest.importorskip("imageio_ffmpeg")
    register(client)
    voices = client.get("/api/academic/narrators")
    if not voices.is_success or not voices.json():
        pytest.skip("Installed English desktop voice and FFmpeg required")
    note = client.post("/api/summaries", json={"title":"Revision","content":"- Regression predicts numbers."})
    assert note.status_code == 201
    result = client.post(f"/api/summaries/{note.json()['id']}/audio")
    assert result.status_code == 200
    assert result.headers["content-type"] == "audio/mpeg"
    assert len(BytesIO(result.content).read()) > 1000
    (tmp_path/"summary.mp3").write_bytes(result.content)
    pcm = narration.run([narration.encoder(), "-v","error","-i","summary.mp3","-ar","8000",
                         "-ac","1","-f","s16le","pipe:1"],tmp_path,Event())
    assert len(pcm) >= 8000 and any(pcm)


def test_audio_unavailable_if_synthesis_fails(client, monkeypatch):
    from fastapi import HTTPException
    from app.academic import english_voices

    register(client)
    def fail(*_args):
        raise HTTPException(503, "Voice cannot render")

    monkeypatch.setattr(narration, "encoder", lambda: "unused")
    monkeypatch.setattr(narration, "installed", lambda: [{"name": "Unavailable", "culture": "en-US"}])
    monkeypatch.setattr(narration, "render", fail)
    english_voices.cache_clear()
    try:
        assert client.get("/api/academic/narrators").json() == []
    finally:
        english_voices.cache_clear()
