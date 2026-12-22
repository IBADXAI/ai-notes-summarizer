"""Render a note in memory. No files, URLs, or HTML supplied by a user are opened."""

import re
from collections.abc import Iterator
from functools import lru_cache
from io import BytesIO
from pathlib import Path
from threading import Lock
from typing import Literal
from urllib.parse import quote
from xml.sax.saxutils import escape

import pymupdf
import reportlab
from docx import Document
from docx.shared import Pt, RGBColor
from fastapi import Response
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph, SimpleDocTemplate

from .schemas import SummaryCreate

ExportFormat = Literal["pdf", "docx", "txt"]
MIME = {
    "pdf": "application/pdf",
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "txt": "text/plain",
}
BRAND = "Nukta · AI Notes Summarizer"
NOTICE = "AI summaries can miss details or introduce errors. Verify facts against your source notes."
_pdf_lock = Lock()
_cjk = re.compile(r"([\u3000-\u30ff\u3400-\u9fff\uac00-\ud7af\uf900-\ufaff]+)")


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
    yield "heading", "Key Terms"
    for item in note.key_terms:
        yield "term", f"{item.term} — {item.definition}"
    if not note.key_terms:
        yield "body", "No key terms recorded."
    yield "heading", "Key Takeaways"
    for i, point in enumerate(note.key_takeaways, 1):
        yield "body", f"{i}. {point}"
    if not note.key_takeaways:
        yield "body", "No takeaways recorded."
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


@lru_cache
def _register_fonts() -> None:
    # Prefer a broad Unicode font already installed on the host. Vera ships with ReportLab.
    for folder, regular, bold in (
        (Path("C:/Windows/Fonts"), "NotoSans-Regular.ttf", "NotoSans-Bold.ttf"),
        (Path("/usr/share/fonts/truetype/dejavu"), "DejaVuSans.ttf", "DejaVuSans-Bold.ttf"),
        (Path(reportlab.__file__).parent / "fonts", "Vera.ttf", "VeraBd.ttf"),
    ):
        if (folder / regular).is_file() and (folder / bold).is_file():
            pdfmetrics.registerFont(TTFont("Notes", str(folder / regular)))
            pdfmetrics.registerFont(TTFont("NotesBold", str(folder / bold)))
            break


@lru_cache
def _register_cjk() -> None:
    pdfmetrics.registerFont(TTFont("NotesCJK", BytesIO(pymupdf.Font("cjk").buffer)))


def _page(canvas, doc) -> None:
    canvas.saveState()
    canvas.setStrokeColor(HexColor("#DCD9D0"))
    canvas.line(52, 51, A4[0] - 52, 51)
    canvas.setFillColor(HexColor("#C65336"))
    canvas.circle(56, 35, 3.5, stroke=0, fill=1)
    canvas.setFillColor(HexColor("#626B72"))
    canvas.setFont("Notes", 9)
    canvas.drawString(66, 32, BRAND)
    canvas.drawRightString(A4[0] - 52, 32, f"Page {doc.page}")
    canvas.restoreState()


def _pdf(note: SummaryCreate) -> bytes:
    _register_fonts()
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer, pagesize=A4, title=_clean(note.title), author=BRAND,
        leftMargin=46, rightMargin=46, topMargin=44, bottomMargin=64,
    )
    body = ParagraphStyle("body", fontName="Notes", fontSize=10.5, leading=16,
                          spaceAfter=7, textColor=HexColor("#202B38"))
    styles = {
        "title": ParagraphStyle("title", parent=body, fontName="NotesBold", fontSize=22,
                                leading=29, spaceAfter=12),
        "heading": ParagraphStyle("heading", parent=body, fontName="NotesBold", fontSize=14,
                                  leading=20, textColor=HexColor("#183153"), spaceBefore=10,
                                  keepWithNext=True),
        "subheading": ParagraphStyle("subheading", parent=body, fontName="NotesBold",
                                     spaceBefore=4, keepWithNext=True),
        "bullet": ParagraphStyle("bullet", parent=body, leftIndent=15, bulletFontName="Notes"),
        "notice": ParagraphStyle("notice", parent=body, fontSize=9, leading=14, spaceBefore=10,
                                 textColor=HexColor("#626B72")),
    }
    story = []
    for kind, value in _blocks(note):
        text = escape(_clean(value))
        if _cjk.search(text):
            _register_cjk()
            text = _cjk.sub(r'<font name="NotesCJK">\1</font>', text)
        if kind == "term":
            term, sep, definition = text.partition(" — ")
            text = f'<font name="NotesBold">{term}</font>{sep}{definition}'
        story.append(Paragraph(text, styles.get(kind, body), bulletText="•" if kind == "bullet" else None))
    doc.build(story, onFirstPage=_page, onLaterPages=_page)
    return buffer.getvalue()


def download(note: SummaryCreate, format: ExportFormat) -> Response:
    if format == "pdf":
        # ReportLab shares registered TrueType fonts between documents.
        with _pdf_lock:
            body = _pdf(note)
    else:
        body = _docx(note) if format == "docx" else _txt(note)
    basename = re.sub(r'[^\w .-]+', " ", note.title)[:100].strip(". ") or "summary"
    encoded = quote(f"{basename}.{format}", safe="")
    disposition = f"attachment; filename=\"summary.{format}\"; filename*=UTF-8''{encoded}"
    return Response(body, media_type=MIME[format], headers={
        "Content-Disposition": disposition, "X-Content-Type-Options": "nosniff",
    })
