from io import BytesIO
import unicodedata

import pymupdf
from docx import Document

from app.exports import MIME
from test_api import register


def read_download(response, kind):
    assert response.status_code == 200
    assert response.headers["content-type"].startswith(MIME[kind])
    assert response.headers["content-disposition"].endswith("." + kind)
    if kind == "pdf":
        with pymupdf.open(stream=response.content, filetype="pdf") as doc:
            assert len(doc) > 0 and not doc.needs_pass
            text = "\n".join(page.get_text() for page in doc)
        return unicodedata.normalize("NFKC", text)
    if kind == "docx":
        return "\n".join(p.text for p in Document(BytesIO(response.content)).paragraphs)
    return response.content.decode("utf-8")


def test_export_draft_and_saved_summary_require_owner(client):
    base = "/api/summaries"
    data = {"title": "Résumé & <study>", "content": "- Classification predicts a label."}
    assert client.post(base + "/export/pdf", json=data).status_code == 401
    register(client)
    result = client.post("/api/summarize", json={
        "text": "Classification predicts a label. Regression predicts a number.",
        "style": "structured_headings",
    }).json()
    data.update(result)
    data["content"] = data.pop("summary")
    data["source_snippet"] = "private original"
    data["personal_notes"] = "private notes"
    saved = client.post(base, json=data)
    assert saved.status_code == 201
    path = f"{base}/{saved.json()['id']}/export/"
    for kind in MIME:
        for response in (client.post(base + "/export/" + kind, json=data), client.get(path + kind)):
            text = read_download(response, kind)
            assert "Résumé & <study>" in text
            assert "private" not in text and "Key Terms" in text
            for line in data["content"].splitlines():
                assert line.removeprefix("## ") in text
    assert client.get(path + "html").status_code == 422
    client.post("/api/auth/logout")
    assert client.get(path + "pdf").status_code == 401
    register(client, "someone-else@example.com")
    for kind in MIME:
        assert client.get(path + kind).status_code == 404


def test_multipage_and_unbroken_tokens(client):
    register(client)
    data = {"title": "Demo", "content": "- " + "A" * 490 + "\n" + "More detail.\n" * 160 + "Last line."}
    for kind in MIME:
        response = client.post("/api/summaries/export/" + kind, json=data)
        text = read_download(response, kind)
        assert "A" * 490 in "".join(text.split())
        assert text.count("More detail.") == 160 and "Last line." in text
