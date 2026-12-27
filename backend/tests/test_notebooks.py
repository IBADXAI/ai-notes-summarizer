import sqlite3
from io import BytesIO
from zipfile import ZipFile

import pymupdf
from docx import Document
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.config import Settings
from app.main import create_app
from app.models import Passage, Source

BASE = "/api/notebooks"


def test_upgrade_revision_one(tmp_path):
    path = tmp_path / "version1.db"
    settings = Settings(database_path=path, jwt_secret="x" * 48)
    with TestClient(create_app(settings)) as client:
        register(client)
    with sqlite3.connect(path) as db:
        db.executescript("DROP TABLE passages; DROP TABLE sources; DROP TABLE notebooks; PRAGMA user_version=1;")
    with TestClient(create_app(settings)) as client:
        login = client.post("/api/auth/login", json={"email": "learner@example.com", "password": "student-pass"})
        assert login.status_code == 200
        assert create(client).endswith("/1")
    assert len(list((tmp_path / "backups").glob("*-v1-*.db"))) == 1


def register(client, email="learner@example.com"):
    result = client.post("/api/auth/register", json={"email": email, "password": "student-pass"})
    assert result.status_code == 201


def create(client, title="Foundations"):
    response = client.post(BASE, json={"title": title, "cover": "ML", "subject": "CS"})
    assert response.status_code == 201
    return BASE + "/" + str(response.json()["id"])


def add(client, book, filename, data, retain="true"):
    return client.post(book + "/sources", files={"file": (filename, data)}, data={"retain": retain})


def test_selection_preserves_words_and_locations_at_chunk_boundaries(client):
    register(client)
    book = create(client)
    evidence = "Regression predicts a numerical outcome."
    source = add(client, book, "long.txt", ("A " * 1498 + evidence).encode())
    assert source.status_code == 201
    source_id = source.json()["id"]
    response = client.post(book + "/selection", json={"ids": [source_id]})
    assert response.status_code == 200
    selection = response.json()
    assert selection["text"].splitlines() == [("A " * 1498).strip(), evidence]
    assert [ref["line"] for ref in selection["references"]] == [1, 2]
    assert all(ref["source_id"] == source_id for ref in selection["references"])


def test_removed_routes_are_unavailable_for_an_owned_notebook(client):
    register(client)
    book = create(client)
    path = book + "/conversations"
    assert client.get(path).status_code == 404
    assert client.post(path, json={}).status_code == 404
    assert client.post(path + "/suggestions", json={}).status_code == 404
    assert client.get(path + "/1").status_code == 404
    assert client.delete(path + "/1").status_code == 404


def test_notebooks_and_source_privacy(client):
    assert client.get(BASE).status_code == 401
    register(client)
    book = create(client)
    assert client.post(book + "/open").status_code == 204
    assert client.put(book, json={"title": "New name", "pinned": True}).json()["pinned"]
    assert add(client, book, "n.txt", b"Topic", "false").status_code == 422
    first = add(client, book, "n.md", b"# Topic\nRegression predicts a number.")
    assert first.status_code == 201, first.text
    assert add(client, book, "x.md", b"# Topic\nRegression predicts a number.").status_code == 409
    second = add(client, book, "n.csv", b"model,error\nA,3.0")
    ids = [first.json()["id"], second.json()["id"]]
    path = book + "/sources/" + str(ids[0])
    assert client.get(path).json()["parts"][1]["locator"] == "Paragraph 2 · Topic"
    assert "A | 3.0" in client.post(book + "/selection", json={"ids": ids}).json()["text"]
    assert client.get(BASE).json()[0]["count"] == 2
    register(client, "second@example.com")
    assert client.get(BASE).json() == []
    other = create(client)
    for url in (book + "/sources", path, other + "/sources/" + str(ids[0])):
        assert client.get(url).status_code == 404
    assert add(client, book, "a.txt", b"intrusion").status_code == 404
    assert client.delete(book).status_code == 404
    for action in ("selection", "remove"):
        assert client.post(other + "/" + action, json={"ids": ids}).status_code == 404
    client.post("/api/auth/login", json={"email": "learner@example.com", "password": "student-pass"})
    move = {"ids": ids, "destination": int(other.split("/")[-1]), "folder": "Unit 1", "tags": ["ML"]}
    assert client.post(book + "/organize", json=move).status_code == 404
    target = create(client, "Second")
    move["destination"] = int(target.split("/")[-1])
    assert client.post(book + "/organize", json=move).status_code == 204
    assert client.get(book + "/sources").json() == []
    assert client.get(target + "/sources").json()[0]["tags"] == ["ML"]
    assert client.post(target + "/remove", json={"ids": ids[:1]}).status_code == 204
    assert client.delete(target).status_code == 204
    with client.app.state.engine.connect() as db:
        for table in (Source, Passage):
            assert db.scalar(select(func.count()).select_from(table)) == 0


def test_page_slide_and_paragraph_locators(client):
    register(client)
    book = create(client)

    def parts(name, data):
        row = add(client, book, name, data)
        assert row.status_code == 201, row.text
        return client.get(book + "/sources/" + str(row.json()["id"])).json()["parts"]

    with pymupdf.open() as pdf:
        pdf.new_page()
        pdf.new_page().insert_text((45, 65), "Training set")
        assert parts("page.pdf", pdf.tobytes())[0]["locator"] == "Page 2"
    file = BytesIO()
    doc = Document()
    doc.add_paragraph("Course")
    doc.add_paragraph("Neural networks")
    doc.save(file)
    assert parts("course.docx", file.getvalue())[1]["locator"] == "Paragraph 2"
    file = BytesIO()
    with ZipFile(file, "w") as archive:
        archive.writestr("ppt/presentation.xml", '<presentation xmlns:r="rel"><sldIdLst>'
                         '<sldId r:id="b"/><sldId r:id="a"/></sldIdLst></presentation>')
        archive.writestr("ppt/_rels/presentation.xml.rels", '<Relationships>'
                         '<Relationship Id="a" Type="r/slide" Target="slides/slide1.xml"/>'
                         '<Relationship Id="b" Type="r/slide" Target="slides/slide2.xml"/></Relationships>')
        for i in (1, 2):
            archive.writestr(f"ppt/slides/slide{i}.xml", f"<sld><p><t>Part {i}</t></p></sld>")
    slides = parts("talk.pptx", file.getvalue())
    assert slides[0]["text"] == "Part 2" and slides[0]["locator"] == "Slide 1"
    for name in ("corrupt.pptx", "blank.md"):
        assert add(client, book, name, b"  ").status_code == 422
    assert add(client, book, "test.exe", b"sample").status_code == 415
    for name in ("image.png", "audio.wav"):
        assert add(client, book, name, b"wrong").status_code == 415
