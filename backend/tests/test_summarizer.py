import json

import pytest

from app import ollama
from app.config import Settings
from app.schemas import SummarizeRequest
from app.summarizer import chunk_text, summarize

NOTES = (
    "A watershed is an area of land that drains into a common outlet. "
    "Rainfall supplies water to streams and lakes. "
    "Runoff is water that flows over the ground. "
    "Infiltration is the movement of water into soil. "
    "An aquifer is a layer of rock that stores groundwater. "
    "Evaporation is the change from liquid water to vapor. "
    "Condensation is the change from water vapor to liquid. "
    "Transpiration is the release of water vapor by plants. "
    "Paved surfaces reduce infiltration and increase runoff. "
    "Trees can slow runoff during intense storms."
)
LOCAL = {
    "details": {"format": "gguf", "quantization_level": "Q4_K_M"},
    "model_info": {"general.architecture": "qwen2", "general.parameter_count": 7_600_000_000},
}


@pytest.fixture(autouse=True)
def isolate_model_transport(monkeypatch):
    def unexpected_request(*args, **kwargs):
        pytest.fail("Unit tests must use a simulated Ollama transport")

    monkeypatch.setattr(ollama, "HTTPConnection", unexpected_request)


def settings(enabled=False, model="qwen2.5:7b"):
    return Settings(jwt_secret="s" * 48, ollama_enabled=enabled, ollama_model=model)


def test_short_note_has_no_invented_filler():
    note = "Clouds contain water droplets."
    result = summarize(SummarizeRequest(text=note), settings())
    assert result.summary == "- " + note
    assert result.key_takeaways == [note]
    assert all(item.definition == note and item.term in note for item in result.key_terms)
    assert result.chunk_count == result.compression_ratio == 1


def test_lengths_styles_and_source_grounding():
    results = [
        summarize(SummarizeRequest(text=NOTES, length=length), settings())
        for length in ("short", "medium", "long")
    ]
    assert 0 < results[0].compression_ratio < results[1].compression_ratio < results[2].compression_ratio <= 1
    for result in results:
        assert result.engine_used == "extractive"
        points = result.summary.splitlines()
        assert all(line.startswith("- ") and line[2:] in NOTES for line in points)
        assert 6 <= len(result.key_terms) <= 10
        assert len({t.term.casefold() for t in result.key_terms}) == len(result.key_terms)
        for item in result.key_terms:
            assert item.term in item.definition and item.definition in NOTES
        assert 3 <= len(result.key_takeaways) <= 5
        assert all(point in NOTES for point in result.key_takeaways)
    structured = summarize(SummarizeRequest(text=NOTES, style="structured_headings"), settings())
    assert structured.summary.startswith("## Overview\n")
    assert "## Key details\n" in structured.summary
    assert any(point not in results[0].summary for point in results[0].key_takeaways)


def test_long_text_chunk_overlap_and_merge():
    lines = [f"Section {n} describes a separate example of water flow today." for n in range(260)]
    chunks = chunk_text(lines)
    assert len(chunks) == 3
    assert chunks[0][-15:] == chunks[1][:15]
    assert chunks[-1][-1] == lines[-1]
    assert all(len(" ".join(chunk).split()) <= 1200 for chunk in chunks)
    sections = [
        "Forests protect fragile habitats and shelter many woodland birds.",
        "Wetlands absorb floodwater and support native aquatic species.",
        "Deserts experience low rainfall and extreme temperature changes.",
    ]
    text = " ".join((sentence + " ") * 130 for sentence in sections)
    result = summarize(SummarizeRequest(text=text, length="long"), settings())
    assert result.chunk_count >= 3
    assert all(result.summary.count(sentence) == 1 for sentence in sections)


def test_summarize_requires_auth_and_valid_input(client):
    url = "/api/summarize"
    assert client.post(url, json={"text": NOTES}).status_code == 401
    account = {"email": "reader@example.com", "password": "test-password"}
    assert client.post("/api/auth/register", json=account).status_code == 201
    client.app.state.settings.ollama_enabled = False
    for changes in ({"text": " \t "}, {"length": "huge"}, {"style": "html"}, {"model": "other"}):
        assert client.post(url, json={"text": NOTES, **changes}).status_code == 422
    response = client.post(url, json={
        "text": NOTES, "title": "Water", "length": "medium", "style": "structured_headings"
    })
    assert response.status_code == 200
    assert set(response.json()) == {
        "summary", "key_terms", "key_takeaways", "engine_used", "chunk_count", "compression_ratio"
    }
    assert response.json()["engine_used"] == "extractive"
    assert client.get("/api/summaries").json() == []


def test_local_map_and_synthesis_only_render_source_evidence(monkeypatch):
    calls = []

    def fake_post(path, body, timeout):
        calls.append(path)
        assert body["model"] == "qwen2.5:7b"
        if path == "/api/show":
            return LOCAL
        assert path == "/api/generate" and body["stream"] is False
        assert "No outside facts" in body["system"]
        if "sentences" in body["format"]["properties"]:
            output = {"sentences": list(range(1, 11))}
        else:
            output = {"points": [2, 3, 7], "terms": ["Runoff", "ImaginaryCity"], "takeaways": [2, 3, 5]}
        return {"done": True, "response": json.dumps(output)}

    monkeypatch.setattr(ollama, "_post", fake_post)
    source = SummarizeRequest(text=(NOTES + " ") * 17, length="short", title="ImaginaryCity")
    result = summarize(source, settings(True))
    assert result.engine_used == "ollama"
    assert result.chunk_count > 1
    assert calls.count("/api/generate") == result.chunk_count + 1
    assert "ImaginaryCity" not in result.model_dump_json()
    assert all(s[2:] in NOTES for s in result.summary.splitlines())


@pytest.mark.parametrize("failure", ["offline", "timeout", "redirect", "invalid", "remote"])
def test_transport_fails_closed(monkeypatch, failure):
    paths = []

    class FakeConnection:
        def __init__(self, host, port, timeout):
            assert (host, port) == ("127.0.0.1", 11434)
            assert timeout > 0

        def request(self, method, path, body, headers):
            assert method == "POST" and "Authorization" not in headers
            paths.append(path)
            if path == "/api/show":
                assert json.loads(body) == {"model": "qwen2.5:7b"}
            if failure == "offline":
                raise ConnectionRefusedError
            if failure == "timeout":
                raise TimeoutError

        def getresponse(self):
            self.status = 302 if failure == "redirect" else 200
            return self

        def read(self, _limit):
            if paths[-1] == "/api/generate":
                return b'{"done":true,"response":"not JSON"}'
            info = {**LOCAL, "remote_host": "remote.invalid"} if failure == "remote" else LOCAL
            return json.dumps(info).encode()

        def close(self):
            pass

    monkeypatch.setenv("HTTP_PROXY", "http://proxy.invalid")
    monkeypatch.setattr(ollama, "HTTPConnection", FakeConnection)
    result = summarize(SummarizeRequest(text=NOTES), settings(True))
    assert result.engine_used == "extractive"
    assert paths == (["/api/show", "/api/generate"] if failure == "invalid" else ["/api/show"])


def test_disabled_or_cloud_models_never_open_connections():
    for config in (settings(), settings(True, "example:cloud"), settings(True, "https://remote.invalid")):
        assert summarize(SummarizeRequest(text=NOTES), config).engine_used == "extractive"


def test_failure_halfway_through_restarts_with_all_chunks(monkeypatch):
    def fail_second_chunk(*_args):
        nonlocal calls
        calls += 1
        if calls == 2:
            raise ollama.OllamaUnavailable
        return [1]

    request = SummarizeRequest(text=(NOTES + " ") * 24)
    expected = summarize(request, settings(False))
    calls = 0
    monkeypatch.setattr(ollama, "check_local_model", lambda _: None)
    monkeypatch.setattr(ollama, "digest", fail_second_chunk)
    fallback = summarize(request, settings(True))
    assert calls == 2
    assert fallback == expected
