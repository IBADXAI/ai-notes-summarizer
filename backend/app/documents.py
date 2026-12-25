import codecs
import re
import unicodedata
from io import BytesIO
from pathlib import PureWindowsPath
from threading import Lock
from zipfile import ZipFile

import pymupdf
from docx import Document
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.table import Table
from fastapi import APIRouter, HTTPException, UploadFile
from pydantic import BaseModel

from .auth import CurrentUser

router = APIRouter(prefix="/api/documents", tags=["Documents"])

MAX_FILE_BYTES = 10 * 1024 * 1024
MAX_DOCX_EXPANDED_BYTES = 50 * 1024 * 1024
MAX_TEXT_CHARS = 10 * 1024 * 1024
_pdf_lock = Lock()


class TextPreview(BaseModel):
    filename: str
    text: str
    word_count: int
    character_count: int


def clean_text(text: str) -> str:
    """Keep real lines and paragraphs, with one blank line between pages."""
    text = text.replace("\r\n", "\n")
    text = re.sub(r"[\r\v\x85\u2028]", "\n", text)
    text = re.sub(r"[\f\u2029]", "\n\n", text)
    # Preserve accents, non-Latin scripts and emoji joiners.
    text = re.sub(
        r"[\x00-\x08\x0e-\x1f\x7f-\x9f\u00ad\u200b\ufeff\ufffc-\uffff]", "", text
    )
    text = re.sub(r"[^\S\n]+", " ", text)
    text = re.sub(r" ?\n ?", "\n", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return unicodedata.normalize("NFC", text.strip())


def _plain_text(data: bytes) -> str:
    if data.startswith((codecs.BOM_UTF32_LE, codecs.BOM_UTF32_BE)):
        return data.decode("utf-32")
    if data.startswith((codecs.BOM_UTF16_LE, codecs.BOM_UTF16_BE)):
        return data.decode("utf-16")
    # Reject renamed binary files, but tolerate stray control characters in notes.
    if data.startswith((b"%PDF-", b"PK\x03\x04")) or data.count(b"\x00") > max(1, len(data) // 10):
        raise ValueError("Binary data")
    return data.decode("utf-8-sig")


def _pdf_text(data: bytes) -> str:
    if b"%PDF-" not in data[:1024]:
        raise ValueError("Missing PDF header")
    # FastAPI runs sync endpoints in a thread pool. Serialize use of PyMuPDF.
    with _pdf_lock, pymupdf.open(stream=data, filetype="pdf") as pdf:
        if pdf.needs_pass:
            raise HTTPException(422, "This PDF is password-protected. Upload an unlocked copy.")
        pages = []
        length = 0
        for page in pdf:
            text = page.get_text("text", sort=True)
            length += len(text)
            if length > MAX_TEXT_CHARS:
                raise HTTPException(413, "Too much text to preview. Split the PDF into smaller files.")
            pages.append(text)
        return "\f".join(pages)


def _docx_blocks(data: bytes) -> list[str]:
    stream = BytesIO(data)
    with ZipFile(stream) as archive:
        parts = archive.infolist()
        if len(parts) > 4000 or len(set(archive.namelist())) != len(parts):
            raise HTTPException(422, "Use a DOCX with at most 4,000 distinct parts.")
        if sum(part.file_size for part in parts) > MAX_DOCX_EXPANDED_BYTES:
            raise HTTPException(413, "This DOCX expands beyond 50 MB. Try a smaller document.")
    document = Document(stream)
    # Paragraph.text normally omits hard page and column breaks, joining adjacent words.
    for br in document.element.body.xpath('.//w:br[@w:type="page" or @w:type="column"]'):
        if br.get(qn("w:type")) == "page":
            br.addnext(OxmlElement("w:br"))
        br.set(qn("w:type"), "textWrapping")

    lines = []
    for block in document.iter_inner_content():
        if isinstance(block, Table):
            for row in block.rows:
                lines.append("\t".join(cell.text for cell in row.cells))
        else:
            lines.append(block.text)
    return lines


def _docx_text(data: bytes) -> str:
    return "\n".join(_docx_blocks(data))


EXTRACTORS = {".pdf": _pdf_text, ".docx": _docx_text, ".txt": _plain_text}


@router.post("/upload")
def upload_document(file: UploadFile, _user: CurrentUser) -> TextPreview:
    """Extract a temporary preview without saving a document or a summary."""
    filename = PureWindowsPath(file.filename or "").name
    extension = PureWindowsPath(filename).suffix.lower()
    if extension not in EXTRACTORS:
        raise HTTPException(415, "Unsupported file type. Choose a PDF, DOCX, or TXT file.")

    data = file.file.read(MAX_FILE_BYTES + 1)
    if not data:
        raise HTTPException(400, "This file is empty. Choose a file with text.")
    if len(data) > MAX_FILE_BYTES:
        raise HTTPException(413, "This file exceeds 10 MB. Choose a smaller file.")

    try:
        raw = EXTRACTORS[extension](data)
    except HTTPException:
        raise
    except Exception:
        # PDF, XML and ZIP parsers raise different errors. Keep their details private.
        kind = extension[1:].upper()
        hint = "Save it as UTF-8 text." if extension == ".txt" else "It may be damaged or mislabeled."
        raise HTTPException(422, f"Could not read this {kind} file. {hint}") from None

    if len(raw) > MAX_TEXT_CHARS:
        raise HTTPException(413, "Too much text to preview. Split the document into smaller files.")
    text = clean_text(raw)
    if not text:
        if extension == ".pdf":
            raise HTTPException(422, "No text found in this PDF. For scanned pages, run OCR first.")
        raise HTTPException(422, "No readable text found. Choose a document containing text.")

    return TextPreview(
        filename=filename,
        text=text,
        word_count=len(text.split()),
        character_count=len(text),
    )
