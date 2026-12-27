from test_notebooks import register, create, add

LECTURE = b"Regression is a way to predict a number. Classification is a way to predict a category."


def test_answers_are_graded_once_and_cite_the_selected_file(client):
    register(client)
    book = create(client)
    source = add(client, book, "ml.txt", LECTURE).json()["id"]
    path = book + "/learn"
    body = {"ids": [source], "retain": True}
    first = client.post(path + "/practice", json=body).json()
    assert first["total"] == 2 and "expected" not in first
    assert client.post(path + "/practice", json=body).status_code == 409
    step = {"token": first["token"], "index": 0, "answer": "Regression"}
    assert client.post(path + "/answer", json={**step, "answer": "invalid"}).status_code == 422
    response = client.post(path + "/answer", json=step).json()
    assert response["active"]["index"] == 1
    assert client.post(path + "/answer", json=step).status_code == 409
    results = client.post(path + "/answer", json={**step, "index": 1}).json()["results"]
    assert sum(r["correct"] for r in results) == 1
    for row in results:
        assert row["quote"] in LECTURE.decode()
        assert row["label"] == "ml.txt · Paragraph 1"
        assert row["expected"] in row["quote"]
    assert len(client.get(path).json()["recent"]) == 2
    client.post(book + "/remove", json={"ids": [source]})
    assert not client.get(path).json()["recent"]


def test_quiz_needs_two_supported_terms_and_consent(client):
    register(client)
    book = create(client)
    source = add(client, book, "one.txt", b"Regression is a numerical prediction.").json()["id"]
    for consent in (False, True):
        response = client.post(book + "/learn/practice", json={"ids": [source], "retain": consent})
        assert response.status_code == 422
