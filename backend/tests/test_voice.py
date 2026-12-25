import os
import wave
from io import BytesIO

import pytest

from app import voice
from app.summarizer import heavy_slot
from test_notebooks import register


def clip(channels=1, seconds=1):
    buffer = BytesIO()
    with wave.open(buffer, "wb") as out:
        out.setparams((channels, 2, 16000, 0, "NONE", ""))
        out.writeframes(b"\0" * 32000 * channels * seconds)
    return buffer.getvalue()


def dictate(client, data):
    return client.post("/api/voice/listen", content=data, headers={"Content-Type":"audio/wav"})


def test_bounded_voice_and_text_fallback(client, monkeypatch):
    assert dictate(client,clip()).status_code == 401
    assert client.post("/api/voice/speak", json={"text":"Private text"}).status_code == 401
    register(client)
    for data in (b"bogus", clip(2), clip()[:-450], clip(seconds=46)):
        assert dictate(client,data).status_code == 422
    assert dictate(client,b"x" * (voice.LIMIT+1)).status_code == 413
    assert client.post("/api/voice/listen", content=b"other").status_code == 415
    assert client.post("/api/voice/speak", json={"text":"x"*3001}).status_code == 422
    assert heavy_slot.acquire(blocking=False)
    try:
        assert dictate(client,clip()).status_code == 409
        assert client.post("/api/voice/speak",json={"text":"Try later"}).status_code == 409
    finally:
        heavy_slot.release()
    def missing(*args, **kwargs):
        raise voice.HTTPException(503, "engine missing")
    monkeypatch.setattr(voice, "run", missing)
    result = dictate(client,clip())
    assert result.status_code == 503 and "Type" in result.json()["detail"]
    monkeypatch.setattr(voice,"run",lambda *args, **kwargs:b"")
    assert dictate(client,clip()).status_code == 422
    assert not client.get("/api/audio").json()


@pytest.mark.skipif(os.name!="nt", reason="Windows speech integration")
def test_windows_transient_synthetic_dialogue(client):
    register(client)
    text = "What is machine learning? Please explain the meaning of the words."
    audio = client.post("/api/voice/speak", json={"text":text})
    if audio.status_code == 503:
        pytest.skip("No Windows desktop voice")
    assert audio.status_code == 200 and audio.content.startswith(b"RIFF")
    assert audio.headers["cache-control"]=="no-store"
    answer = dictate(client,audio.content)
    if answer.status_code == 503:
        pytest.skip("No local Windows dictation")
    assert answer.status_code==200
    assert "machine learning" in answer.json()["text"].lower()
    assert not client.get("/api/audio").json()
