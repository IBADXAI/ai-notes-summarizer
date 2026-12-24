import pytest

from test_notebooks import add, create, register


@pytest.fixture
def setup(client):
    register(client)
    book = create(client)
    text = "Regression predicts numerical outcomes.\nClassification assigns category labels."
    source = add(client, book, "notes.txt", text.encode()).json()["id"]
    return book + "/vivas", dict(ids=[source], mode="concept", level=1, limit=4, strict=False, retain=True)


def test_marks_followup_and_challenge(setup, client, monkeypatch):
    url, data = setup
    clock = [200]
    monkeypatch.setattr("app.viva.time", lambda: clock[0])
    viva = client.post(url, json=data).json()
    assert viva["question"]["hint"] == ["p…", "n…"]
    assert "quote" not in viva["question"] and viva["count"] == 0
    path = f"{url}/{viva['id']}"
    clock[0] += 16
    answer = dict(index=0, answer="Regression predicts values")
    res = client.post(path + "/answer", json=answer).json()
    assert res["question"]["follow"] and res["seconds"] == 16
    assert res["score"] == 1 and res["maximum"] == 2
    assert res["turns"][0]["missing"] == ["numerical"]
    assert client.post(path + "/answer", json=answer).status_code == 409
    res = client.post(path + "/answer", json=dict(index=1, answer="Numerical")).json()
    assert res["question"]["level"] == 2 and not res["question"]["follow"]
    res = client.post(path + "/answer", json=dict(index=2, answer="It assigns category labels.")).json()
    assert res["closed"] and res["score"] == 5 and res["maximum"] == 6
    dispute = dict(index=0, reason="Values was a paraphrase.")
    revised = client.post(path + "/challenge", json=dispute).json()
    assert revised["score"] == 4 and revised["maximum"] == 4 and revised["disputed"] == 1
    assert revised["turns"][0]["score"] == 1 and revised["turns"][0]["dispute"] == dispute["reason"]
    assert client.post(path + "/challenge", json=dispute).status_code == 409
    assert client.get(path).json() == revised


def test_strict_and_ambiguous(setup, client):
    url, data = setup
    for response, caution in [("Regression predicts", False), ("It does not predict numerical outcomes", True)]:
        viva = client.post(url, json=dict(data, strict=True, mode="research", level=3)).json()
        assert viva["question"]["hint"] is None
        path = f"{url}/{viva['id']}"
        res = client.post(path + "/answer", json=dict(index=0, answer=response)).json()
        assert res["score"] == 0 and res["turns"][0]["caution"] is caution
        assert res["question"]["level"] == 2
        assert client.post(path + "/finish").json()["closed"]
        assert client.delete(path).status_code == 204
    assert client.get(url).json() == []


def test_code_is_text_only_and_references_revoke(client, tmp_path, setup):
    url, data = setup
    book = url.removesuffix("/vivas")
    sentinel = tmp_path / "unexpected.txt"
    code = f"from pathlib import Path\nPath({str(sentinel)!r}).write_text('unexpected')\ndef train(dataset, epochs):\n    return dataset"
    source = add(client, book, "model.py", code.encode()).json()["id"]
    info = client.post(url, json=dict(data, ids=[source], mode="project")).json()
    assert "train" in info["question"]["text"] and info["question"]["label"] == "model.py · Code line 3"
    path = f"{url}/{info['id']}"
    result = client.post(path + "/answer", json=dict(index=0,answer="dataset and epochs")).json()
    assert result["score"] == 2 and not sentinel.exists()
    assert result["turns"][0]["quote"] == "def train(dataset, epochs):"
    client.post(book + "/remove", json={"ids":[source]})
    assert client.get(path).status_code == 404
    assert client.get(url).json() == []


def test_viva_consent_and_access(client, setup):
    url, data = setup
    assert client.post(url, json=dict(data,retain=False)).status_code == 422
    info = client.post(url, json=data).json()
    path = f"{url}/{info['id']}"
    register(client, "other@example.com")
    other = create(client) + "/vivas"
    assert client.get(url).status_code == 404
    assert client.post(other, json=data).status_code == 404
    assert client.get(other + f"/{info['id']}").status_code == 404
    assert client.post(path + "/answer",json=dict(index=0,answer="guess")).status_code == 404
    assert client.post(path + "/challenge",json=dict(index=0,reason="wrong")).status_code == 404
    assert client.delete(path).status_code == 404
