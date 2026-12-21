from io import BytesIO

import pymupdf
import pytest
from docx import Document
from docx.enum.text import WD_BREAK

from app import documents

URL = "/api/documents/upload"


@pytest.fixture
def upload(client):
    account = {"email": "reader@example.com", "password": "test-pass"}
    assert client.post("/api/auth/register", json=account).status_code == 201

    def send(filename, data):
        return client.post(URL, files={"file": (filename, data)})

    return send


def test_authentication_required(client):
    response = client.post(URL, files={"file": ("notes.txt", b"Private text")})
    assert response.status_code == 401


def test_clean_txt_and_counts(upload, client):
    raw = "\ufeff  Cafe\u0301\t  notes \r\n line\x00 \u200b two\ufffd\r\n\r\n\r\n新\fpage  🌕 "
    expected = "Café notes\nline two\n\n新\n\npage 🌕"
    for encoding in ("utf-8", "utf-16"):
        result = upload("notes.TXT", raw.encode(encoding))
        assert result.status_code == 200
        assert result.json() == {
            "filename": "notes.TXT",
            "text": expected,
            "word_count": 7,
            "character_count": len(expected),
        }
    assert client.get("/api/summaries").json() == []


def test_docx_paragraph_table_and_page_order(upload):
    doc = Document()
    doc.add_paragraph("  Project    notes")
    row = doc.add_table(rows=1, cols=2).rows[0]
    row.cells[0].text = "Date"
    row.cells[1].text = "Friday"
    paragraph = doc.add_paragraph("Before")
    paragraph.add_run().add_break(WD_BREAK.PAGE)
    paragraph.add_run("After")
    data = BytesIO()
    doc.save(data)
    response = upload("meeting.docx", data.getvalue())
    assert response.status_code == 200
    assert response.json()["text"] == "Project notes\nDate Friday\nBefore\n\nAfter"


def test_pdf_preserves_page_breaks(upload):
    with pymupdf.open() as pdf:
        pdf.new_page().insert_text((72, 72), "Page one")
        pdf.new_page().insert_text((72, 72), "Page two")
        response = upload("report.pdf", pdf.tobytes())
    assert response.status_code == 200
    assert response.json()["text"] == "Page one\n\nPage two"
    assert response.json()["word_count"] == 4


def test_no_text_and_password_protected_pdf(upload):
    with pymupdf.open() as pdf:
        page = pdf.new_page()
        page.draw_rect((30, 30, 80, 80))
        image_only = upload("scan.pdf", pdf.tobytes())
        locked = pdf.tobytes(
            encryption=pymupdf.PDF_ENCRYPT_AES_256, owner_pw="owner", user_pw="reader"
        )
    assert image_only.status_code == 422
    assert "OCR" in image_only.json()["detail"]
    response = upload("locked.pdf", locked)
    assert response.status_code == 422
    assert "password-protected" in response.json()["detail"]


def test_upload_errors(upload, client):
    missing = client.post(URL)
    assert missing.status_code == 422
    assert "Choose" in missing.json()["detail"]
    for filename, body, status, message in [
        ("empty.docx", b"", 400, "empty"),
        ("blank.txt", b"\r\n \t\f", 422, "No readable text"),
        ("bad.txt", b"\x80\x81\xff", 422, "UTF-8"),
        ("bad.pdf", b"%PDF-1.7\ninvalid", 422, "Could not read this PDF"),
        ("invalid.docx", b"no zip", 422, "Could not read this DOCX"),
        ("wrong.pdf", b"actually text", 422, "Could not read this PDF"),
        ("slides.pptx", b"content", 415, "Unsupported"),
        ("no_extension", b"content", 415, "Unsupported"),
    ]:
        response = upload(filename, body)
        assert response.status_code == status, filename
        assert message in response.json()["detail"]


def test_size_limits(upload, monkeypatch):
    monkeypatch.setattr(documents, "MAX_DOCX_EXPANDED_BYTES", 128)
    data = BytesIO()
    Document().save(data)
    assert upload("compressed.docx", data.getvalue()).status_code == 413
    monkeypatch.setattr(documents, "MAX_FILE_BYTES", 4)
    assert upload("small.txt", b"1234").status_code == 200
    assert upload("large.txt", b"12345").status_code == 413
