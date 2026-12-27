"""Local notebook parsers. No original binary or user-controlled path is retained."""

import csv
import re
from io import BytesIO, StringIO
from pathlib import PureWindowsPath
from zipfile import ZipFile

from fastapi import HTTPException, UploadFile
from lxml import etree

from . import documents

MAX_CHARS = 2_000_000
MAX_PARTS = 5000
PASSAGE_SIZE = 3000
SENTENCE_END = re.compile(r"[.!?。！？]\s+")


def slides(data: bytes):
    """Follow presentation relationships, which can differ from numeric slide order."""
    with ZipFile(BytesIO(data)) as archive:
        entries = archive.infolist()
        if len(entries) > 4000 or sum(e.file_size for e in entries) > 50 * 1024**2:
            raise HTTPException(413, "This presentation exceeds the archive limit.")
        if len(set(archive.namelist())) != len(entries):
            raise ValueError("Duplicate archive parts")

        def xml(path):
            parser = etree.XMLParser(resolve_entities=False, no_network=True, load_dtd=False)
            root = etree.fromstring(archive.read(path), parser)
            if root.getroottree().docinfo.doctype:
                raise ValueError("Unexpected XML declaration")
            return root

        links = {r.get("Id"): r.get("Target") for r in xml("ppt/_rels/presentation.xml.rels")
                 if r.get("Type", "").endswith("/slide") and r.get("TargetMode") != "External"}
        ids = xml("ppt/presentation.xml").findall("./{*}sldIdLst/{*}sldId")
        seen = set()
        for n, slide in enumerate(ids, 1):
            key = next(v for k, v in slide.attrib.items() if k.endswith("}id"))
            name = links[key]
            if name in seen or not re.fullmatch(r"slides/slide[0-9]+\.xml", name):
                raise ValueError("Invalid slide target")
            seen.add(name)
            paragraphs = xml("ppt/" + name).iterfind(".//{*}p")
            yield f"Slide {n}", "\n".join(
                "".join(t.text or "" for t in p.iterfind(".//{*}t")) for p in paragraphs
            )


def sections(extension: str, data: bytes):
    if extension == ".pptx":
        yield from slides(data)
    elif extension == ".pdf":
        for n, page in enumerate(documents._pdf_text(data).split("\f"), 1):
            yield f"Page {n}", page
    elif extension == ".csv":
        rows = csv.reader(StringIO(documents._plain_text(data)), strict=True)
        for n, row in enumerate(rows, 1):
            yield f"Row {n}", " | ".join(row)
    elif extension in (".docx", ".txt", ".md"):
        if extension == ".docx":
            lines = documents._docx_blocks(data)
        else:
            lines = documents._plain_text(data).splitlines()
        heading = ""
        for n, line in enumerate(lines, 1):
            if extension == ".md" and re.match(r"^#{1,6}\s", line):
                heading = documents.clean_text(line.lstrip("#"))[:80]
            yield f"Paragraph {n}" + (f" · {heading}" if heading else ""), line
    else:
        raise HTTPException(415, "Choose PDF, DOCX, PPTX, TXT, MD or CSV.")


def passage_chunks(text: str):
    """Prefer a nearby sentence ending and keep whole words where possible."""
    start = 0
    while start < len(text):
        end = min(start + PASSAGE_SIZE, len(text))
        if end < len(text):
            nearby = text[start + PASSAGE_SIZE // 2:end + 1]
            sentence = None
            for match in SENTENCE_END.finditer(nearby):
                sentence = match
            if sentence:
                end = start + PASSAGE_SIZE // 2 + sentence.start() + 1
            else:
                for boundary in range(end, start, -1):
                    if text[boundary].isspace():
                        end = boundary
                        break
        yield text[start:end].strip()
        start = end
        while start < len(text) and text[start].isspace():
            start += 1


def extract(file: UploadFile):
    name = documents.clean_text(PureWindowsPath(file.filename or "").name)
    extension = PureWindowsPath(name).suffix.lower()
    if not name or len(name) > 255 or "\n" in name:
        raise HTTPException(422, "Choose a shorter, single-line filename.")
    data = file.file.read(documents.MAX_FILE_BYTES + 1)
    if not data:
        raise HTTPException(400, "This file is empty.")
    if len(data) > documents.MAX_FILE_BYTES:
        raise HTTPException(413, "Each source must be at most 10 MiB.")
    parts = []
    total = 0
    try:
        for label, raw in sections(extension, data):
            text = documents.clean_text(raw)
            total += len(text)
            if total > MAX_CHARS:
                raise HTTPException(413, "Split this source into smaller files.")
            for chunk in passage_chunks(text):
                if len(parts) >= MAX_PARTS:
                    raise HTTPException(413, "Too many sections. Split this document.")
                parts.append((label, chunk))
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(422, "Unable to read this file. Check the format and contents.") from None
    if not any(any(ch.isalnum() for ch in part) for _, part in parts):
        raise HTTPException(422, "No readable text found. Use a PDF with selectable text.")
    return name, len(data), parts
