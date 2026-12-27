"""Local notebook parsers. No original binary or user-controlled path is retained."""

import csv
import json
import os
import re
import subprocess
import wave
from io import BytesIO, StringIO
from pathlib import Path, PureWindowsPath
from tempfile import TemporaryDirectory
from zipfile import ZipFile

from fastapi import HTTPException, UploadFile
from lxml import etree
from PIL import Image

from . import documents
from .config import Settings
from .summarizer import heavy_slot

MAX_CHARS = 2_000_000
MAX_PARTS = 5000
PASSAGE_SIZE = 3000
SENTENCE_END = re.compile(r"[.!?。！？]\s+")
CODE_EXTENSIONS = {".py", ".js", ".jsx", ".ts", ".tsx", ".java", ".c", ".h", ".cpp", ".cs",
                   ".go", ".rs", ".rb", ".sql"}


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


def image_text(data: bytes, extension: str) -> str:
    with Image.open(BytesIO(data), formats=["PNG" if extension == ".png" else "JPEG"]) as image:
        if max(image.size) > 4000 or image.width * image.height > 10_000_000:
            raise HTTPException(413, "Use an image up to 4,000 px per side and 10 megapixels.")
        image.verify()
    if os.name != "nt":
        raise HTTPException(503, "This OCR adapter requires installed Windows OCR languages.")
    shell = Path(os.environ["SystemRoot"]) / "System32/WindowsPowerShell/v1.0/powershell.exe"
    try:
        result = subprocess.run(
            [str(shell), "-NoProfile", "-NonInteractive", "-File", str(Path(__file__).with_name("ocr.ps1"))],
            input=data, capture_output=True, check=True, timeout=30,
            creationflags=subprocess.CREATE_NO_WINDOW,
        )
    except (OSError, subprocess.SubprocessError):
        raise HTTPException(503, "Local OCR failed. Check your Windows OCR language and image.") from None
    return result.stdout.decode("utf-8-sig")


def transcript(data: bytes, settings: Settings):
    exe, model = settings.whisper_executable, settings.whisper_model
    if not all(p and p.is_absolute() and p.is_file() for p in (exe, model)):
        raise HTTPException(503, "Set local whisper.cpp executable and model paths for WAV transcription.")
    with wave.open(BytesIO(data)) as audio:
        if (audio.getsampwidth(), audio.getnchannels(), audio.getframerate()) != (2, 1, 16000):
            raise HTTPException(422, "Use a 16 kHz mono PCM 16-bit WAV recording.")
    with TemporaryDirectory() as folder:
        path = Path(folder) / "input.wav"
        path.write_bytes(data)
        try:
            subprocess.run(
                [str(exe), "-m", str(model), "-f", str(path), "-t", str(settings.cpu_threads),
                 "-oj", "-of", str(path)], cwd=folder, check=True, timeout=300,
                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
            )
        except (OSError, subprocess.SubprocessError):
            raise HTTPException(503, "The local transcription engine could not finish.") from None
        result = json.loads(Path(str(path) + ".json").read_text(encoding="utf-8"))
        for item in result["transcription"]:
            start = int(item["offsets"]["from"]) // 1000
            yield f"{start // 60:02}:{start % 60:02}", item["text"]


def sections(extension: str, data: bytes, settings: Settings):
    if extension == ".pptx":
        yield from slides(data)
    elif extension in (".png", ".jpg", ".jpeg", ".wav"):
        if extension == ".wav" and not settings.advanced_features:
            raise HTTPException(415, "Lecture transcription is unavailable in the academic edition.")
        if not heavy_slot.acquire(timeout=2):
            raise HTTPException(409, "Another local task is running. Retry shortly.")
        try:
            if extension == ".wav":
                yield from transcript(data, settings)
            else:
                yield "Image · OCR", image_text(data, extension)
        finally:
            heavy_slot.release()
    elif extension == ".pdf":
        for n, page in enumerate(documents._pdf_text(data).split("\f"), 1):
            yield f"Page {n}", page
    elif extension == ".csv":
        rows = csv.reader(StringIO(documents._plain_text(data)), strict=True)
        for n, row in enumerate(rows, 1):
            yield f"Row {n}", " | ".join(row)
    elif extension in CODE_EXTENSIONS:
        for n, line in enumerate(documents._plain_text(data).splitlines(), 1):
            yield f"Code line {n}", line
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
        raise HTTPException(415, "Choose PDF, DOCX, PPTX, TXT, MD, CSV, PNG, JPEG, WAV or a supported source file.")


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


def extract(file: UploadFile, settings: Settings):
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
        for label, raw in sections(extension, data, settings):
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
        raise HTTPException(422, "No readable text found. For scanned PDFs, import page images.")
    return name, len(data), parts
