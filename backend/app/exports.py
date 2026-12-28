"""Render a note in memory. No files, URLs, or HTML supplied by a user are opened."""

import re
from collections.abc import Iterator
from io import BytesIO
from typing import Literal
from urllib.parse import quote
from xml.sax.saxutils import escape

import pymupdf
from docx import Document
from docx.shared import Pt, RGBColor
from fastapi import Response

from .documents import _pdf_lock
from .schemas import SummaryCreate

ExportFormat = Literal["pdf", "docx", "txt"]
MIME = {
    "pdf": "application/pdf",
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "txt": "text/plain",
}
BRAND = "NUKTA Academic"
NOTICE = "AI summaries can miss details or introduce errors. Verify facts against your source notes."


def _clean(value: str) -> str:
    return re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]", "", value)


def _blocks(note: SummaryCreate) -> Iterator[tuple[str, str]]:
    yield "title", note.title
    yield "heading", "Summary"
    for line in note.content.splitlines():
        if line.startswith("## "):
            yield "subheading", line[3:]
        elif line.startswith("- "):
            yield "bullet", line[2:]
        elif line.strip():
            yield "body", line
    if note.key_terms:
        yield "heading", "Key Terms"
    for item in note.key_terms:
        yield "term", f"{item.term} — {item.definition}"
    if note.key_takeaways:
        yield "heading", "Important Points"
    for i, point in enumerate(note.key_takeaways, 1):
        yield "body", f"{i}. {point}"
    yield "notice", NOTICE


def _txt(note: SummaryCreate) -> bytes:
    prefixes = {"heading": "\n", "subheading": "\n", "bullet": "- ", "notice": "\n"}
    lines = [prefixes.get(kind, "") + _clean(text) for kind, text in _blocks(note)]
    return (BRAND + "\n\n" + "\n".join(lines) + "\n").encode("utf-8")


def _docx(note: SummaryCreate) -> bytes:
    document = Document()
    document.core_properties.title = _clean(note.title)
    document.core_properties.author = BRAND
    document.sections[0].footer.paragraphs[0].text = BRAND
    document.styles["Normal"].font.size = Pt(11)
    for style in ("Heading 1", "Heading 2"):
        document.styles[style].font.color.rgb = RGBColor.from_string("183153")
    for kind, value in _blocks(note):
        text = _clean(value)
        if kind == "title":
            document.add_heading(text, level=0)
        elif kind in ("heading", "subheading"):
            document.add_heading(text, level=1 if kind == "heading" else 2)
        elif kind == "term":
            term, sep, definition = text.partition(" — ")
            paragraph = document.add_paragraph()
            paragraph.add_run(term).bold = True
            paragraph.add_run(sep + definition)
        elif kind == "notice":
            document.add_paragraph().add_run(text).italic = True
        else:
            document.add_paragraph(text, style="List Bullet" if kind == "bullet" else "Normal")
    buffer = BytesIO()
    document.save(buffer)
    return buffer.getvalue()


def _pdf(note: SummaryCreate) -> bytes:
    # Share the parser lock. MuPDF runs in the API thread pool.
    tags = {"title": "h1", "heading": "h2", "subheading": "h3", "notice": "em"}
    blocks = [f"<strong>{BRAND}</strong>"]
    for kind, value in _blocks(note):
        tag = tags.get(kind, "p")
        bullet = "• " if kind == "bullet" else ""
        # MuPDF Story can clip a single unbroken URL at the page edge.
        width = 18 if kind == "title" else 28
        wrapped = re.sub(r"(\S{%d})(?=\S)" % width, r"\1\n", _clean(value))
        text = escape(wrapped).replace("\n", "<br>")
        blocks.append(f"<{tag}>{bullet}{text}</{tag}>")
    css = """
        body { font: 11pt sans-serif; line-height: 1.45; color: #192321; }
        strong, em { color: #805115; }
        h1, h2, h3 { color: #142D2B; page-break-after: avoid; }
        h1 { font-size: 21pt; } h2 { font-size: 15pt; } h3 { font-size: 12pt; }
        p { margin: 0 0 8pt; overflow-wrap: anywhere; }
    """
    with _pdf_lock:
        page = pymupdf.paper_rect("a4")
        body = page + (48, 48, -48, -48)
        buffer = BytesIO()
        writer = pymupdf.DocumentWriter(buffer)
        story = pymupdf.Story(html="".join(blocks), user_css=css)
        story.write(writer, lambda *_: (page, body, None))
        writer.close()
        return buffer.getvalue()


def download(note: SummaryCreate, format: ExportFormat) -> Response:
    if format == "pdf":
        body = _pdf(note)
    else:
        body = _docx(note) if format == "docx" else _txt(note)
    basename = re.sub(r'[^\w .-]+', " ", note.title)[:100].strip(". ") or "summary"
    encoded = quote(f"{basename}.{format}", safe="")
    disposition = f"attachment; filename=\"summary.{format}\"; filename*=UTF-8''{encoded}"
    return Response(body, media_type=MIME[format], headers={
        "Content-Disposition": disposition, "X-Content-Type-Options": "nosniff",
    })
