import os
from concurrent.futures import ThreadPoolExecutor
from threading import Event
from uuid import uuid4

import pytest
from fastapi import HTTPException

from app import narration
from test_notebooks import add, create, register


@pytest.fixture
def studio(client):
    register(client)
    book = create(client)
    text = b"# Models\nRegression is a method for predicting numbers.\n# Classes\nClassification is prediction of labels."
    file = add(client, book, "lecture.md", text).json()
    return book + "/audio", dict(ids=[file["id"]], mode="chapters")


def payload(client, path, draft, voices):
    data = client.post(path + "/script", json=draft).json()
    script = [dict(index=s["index"], text=s["text"]) for s in data["segments"]]
    return dict(title="Machine learning", draft=draft, checksum=data["checksum"], script=script, retain=True,
                narrator=voices[0], host=voices[1], rate=1, pause=200)


def test_script_modes_and_consent(client, studio):
    path, draft = studio
    for mode in ("original","lecture","quick","detailed","podcast","viva","chapters"):
        result = client.post(path + "/script", json=dict(draft,mode=mode,minutes=5)).json()
        assert not result["truncated"] and all(s["quote"] for s in result["segments"])
        if mode == "podcast":
            assert set(s["speaker"] for s in result["segments"]) == {1,2}
            assert all(s["text"] == s["quote"] for s in result["segments"] if s["speaker"] == 1)
    assert client.post(path + "/script", json=dict(draft,mode="weak")).status_code == 422
    data = payload(client,path,draft,["A","B"])
    assert client.post(path,json=dict(data,retain=False)).status_code == 422
    assert client.post(path,json=dict(data,checksum="a"*64)).status_code == 409
    data["script"].reverse()
    assert client.post(path,json=data).status_code == 409
    assert client.get("/api/audio").json() == []


def test_unavailable_and_distinct_voices(client, studio, monkeypatch):
    path, draft = studio
    data = payload(client,path,dict(draft,mode="podcast"),["A","A"])
    assert client.post(path,json=data).status_code == 422
    monkeypatch.setattr(narration,"encoder",lambda:"dummy")
    monkeypatch.setattr(narration,"installed",lambda:[dict(name="A")])
    assert client.post(path,json=dict(data,host="missing")).status_code == 422
    assert narration.pronunciation("ML MLP ML", {"ML":"em el"}) == "em el MLP em el"
    assert client.get("/api/audio").json() == []


def test_explicit_cancel_releases_slot_without_saving(client, studio, monkeypatch):
    path, draft = studio
    data = dict(payload(client, path, draft, ["A", "B"]), job=str(uuid4()))
    started = Event()

    def blocked(_segments, _rate, _pause, _dictionary, cancel):
        started.set()
        assert cancel.wait(10)
        raise HTTPException(409, "Rendering cancelled.")

    monkeypatch.setattr(narration, "render", blocked)
    with ThreadPoolExecutor(max_workers=1) as executor:
        rendering = executor.submit(client.post, path, json=data)
        assert started.wait(5)
        assert not client.post(path + "/cancel/" + str(uuid4())).json()["cancelled"]
        assert client.post(path + "/cancel/" + data["job"]).json()["cancelled"]
        assert rendering.result().status_code == 409
    assert client.post(path + "/script", json=draft).is_success
    assert client.get("/api/audio").json() == []


def test_audio_access_and_ranges(client, studio, monkeypatch):
    path, draft = studio
    data = payload(client,path,draft,["A","B"])
    def fixture(segments, *_args):
        return dict(duration=10,size=10,timeline=[dict(s,start=0,end=10) for s in segments],
                    chapters=[],peaks=[]), [b"0123456789"]
    monkeypatch.setattr(narration,"render",fixture)
    data["script"][0]["text"] = "My added introduction."
    record = client.post(path,json=data).json()
    assert record["timeline"][0]["edited"]
    url = "/api/audio/" + str(record["id"])
    track = url + "/track/0"
    for byte_range, expected in [("2-5", b"2345"), ("-2", b"89"), ("8-", b"89")]:
        response = client.get(track,headers={"Range":"bytes="+byte_range})
        assert response.status_code == 206 and response.content == expected
    assert client.get(track,headers={"Range":"bytes=11-"}).status_code == 416
    assert client.put(url,json=dict(title="New name", position=2)).status_code == 204
    assert client.get(url).json()["position"] == 2
    for fmt in ("pdf","docx","txt"):
        assert client.get(url + "/transcript/" + fmt).status_code == 200
    register(client, "other@example.com")
    assert not client.get("/api/audio").json()
    for item in (track, url, url+"/transcript/txt"):
        assert client.get(item).status_code == 404
    assert client.delete(url).status_code == 404
    assert client.put(url,json=dict(title="No")).status_code == 404
    assert client.post(path,json=data).status_code == 404
    client.post("/api/auth/login",json={"email":"learner@example.com","password":"student-pass"})
    client.post(path.removesuffix("/audio")+"/remove",json=dict(ids=draft["ids"]))
    assert client.get(track).status_code == 404 and not client.get("/api/audio").json()


@pytest.mark.skipif(os.name != "nt", reason="Windows speech integration")
def test_real_windows_mp3(client, studio, tmp_path):
    pytest.importorskip("imageio_ffmpeg")
    path, draft = studio
    names = [v["name"] for v in client.get("/api/audio/voices").json() if v["culture"].startswith("en")]
    if len(names) < 2:
        pytest.skip("Two installed English voices needed")
    data = payload(client,path,draft,names)
    data["script"] = [s for s in data["script"] if not s["text"].startswith("#")]
    result = client.post(path,json=data)
    assert result.status_code == 201, result.text
    record = result.json()
    assert len(record["chapters"]) == 2 and max(record["peaks"]) > 0
    assert record["duration"] == pytest.approx(sum(c["duration"] for c in record["chapters"]),abs=.02)
    assert record["timeline"][1]["start"] == pytest.approx(record["chapters"][1]["start"],abs=.01)
    url = "/api/audio/"+str(record["id"])
    for i in range(3):
        response = client.get(url+"/track/"+str(i))
        assert response.headers["content-type"] == "audio/mpeg"
        (tmp_path/"test.mp3").write_bytes(response.content)
        pcm = narration.run([narration.encoder(), "-v","error","-i","test.mp3",
                             "-ar","8000","-ac","1","-f","s16le","pipe:1"],tmp_path, Event())
        target = record["duration"] if not i else record["chapters"][i-1]["duration"]
        assert len(pcm) / 16000 == pytest.approx(target,abs=.02)
    assert client.delete(url).status_code == 204
    assert client.get(url+"/track/0").status_code == 404
    stopped = Event()
    stopped.set()
    with pytest.raises(HTTPException, match="cancelled"):
        narration.run([narration.encoder(), "-version"],tmp_path,stopped)
