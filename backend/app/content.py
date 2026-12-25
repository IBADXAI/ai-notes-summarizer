"""Notebook-scoped draft and version APIs. Evidence is always reconstructed on the server."""

import json
import re
from collections import OrderedDict
from hashlib import sha256
from itertools import zip_longest
from typing import Annotated, Literal
from uuid import uuid4

from fastapi import APIRouter, HTTPException
from pydantic import Field, StringConstraints, field_validator
from sqlalchemy import func, select

from .database import Database
from .extractive import SUBJECT, keywords, rank
from .models import Artifact, Passage
from .notebooks import Book, selected
from .publishing import Format, download
from .repair import SPLIT
from .schemas import Input
from .summarizer import heavy_slot

router = APIRouter(prefix="/api/notebooks/{book_id}/content", tags=["Content Studio"])
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
Short = Annotated[str, StringConstraints(strip_whitespace=True, max_length=100)]
HEADINGS = (
    ("Problem statement", r"problem|challenge|motivation"),
    ("Objectives", r"aim|objectives?|purpose|goal"),
    ("Dataset", r"dataset|samples?|participants?|records"),
    ("Methodology", r"methodology|methods?|procedure|approach"),
    ("Algorithm", r"algorithm|classifier|architecture"),
    ("Results", r"results?|accuracy|findings?|precision|recall"),
    ("Limitations", r"limitations?|constraints?|bias"),
    ("Future work", r"future|further|improvements?"),
)


class Plan(Input):
    ids: list[int] = Field(min_length=1, max_length=8)
    kind: Literal["guide", "lecture", "revision", "glossary", "faq", "comparison",
                  "practice", "answers", "cards", "report", "slides", "diagram", "schedule", "concepts"]
    count: int = Field(default=5, ge=3, le=30)
    minutes: int = Field(default=60, ge=1, le=480)


class Section(Input):
    heading: Name
    body: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]
    notes: str = Field(default="", max_length=1500)

    @field_validator("heading", "body", "notes")
    @classmethod
    def safe(cls, text):
        if re.search(r"[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]", text):
            raise ValueError("Remove control characters.")
        return text


class Document(Input):
    plan: Plan
    checksum: str = Field(min_length=64, max_length=64)
    title: Name
    student: Short = ""
    course: Short = ""
    branding: bool = True
    theme: Literal["navy", "forest", "ink"] = "navy"
    sections: list[Section] = Field(min_length=1, max_length=30)
    parent: int | None = None

    @field_validator("title", "student", "course")
    @classmethod
    def safe(cls, text):
        if re.search(r"[\x00-\x1f\ufffe\uffff]", text):
            raise ValueError("Use single-line labels.")
        return text


def chart(parts, filename):
    if not filename.lower().endswith(".csv") or not 3 <= len(parts) <= 9:
        return None
    rows = [p.text.split(" | ") for p in parts]
    if any(len(row) != 2 or not row[0] or len(row[0]) > 22 or row[0][0] in "=+-@"
           for row in rows):
        return None
    title = rows[0][1]
    if not title or len(title) > 40 or title[0] in "=+-@":
        return None
    if not all(re.fullmatch(r"-?\d{1,9}(?:\.\d{1,6})?", r[1]) for r in rows[1:]):
        return None
    values = [(label, float(value)) for label, value in rows[1:]]
    return dict(heading=title, body="\n".join(" · ".join(r) for r in rows[1:]),
                notes="", quote="\n".join(p.text for p in parts),
                ref=f"{filename} · Rows 1–{len(rows)}", chart=values)


def heading(sentence, term):
    for title, pattern in HEADINGS:
        if re.search(r"\b(?:" + pattern + r")\b", sentence, re.I):
            return title
    return term


def compose(plan, book, db):
    sources = selected(book, plan.ids, db)
    if sum(s.character_count for s in sources) > 250_000:
        raise HTTPException(413, "Choose fewer than 250,000 characters of material.")
    groups, seen, charts = [], set(), []
    for source in sources:
        if source.ocr and not source.corrected:
            raise HTTPException(422, "Review the image text first.")
        parts = db.scalars(select(Passage).filter_by(source_id=source.id)
                           .order_by(Passage.position).limit(500)).all()
        series = chart(parts, source.filename) if plan.kind == "slides" else None
        if series:
            charts.append(series)
            continue
        candidates = []
        for p in parts:
            for sentence in SPLIT.split(p.text):
                sentence = sentence.strip().lstrip("- ")
                maximum = 340 if plan.kind == "slides" else 500
                if not 8 <= len(sentence) <= maximum or sentence in seen or len(sentence.split()) < 3:
                    continue
                match = SUBJECT.match(sentence)
                words = keywords(sentence)
                if not words or (plan.kind == "glossary" and not match):
                    continue
                term = match[1] if match else next((w for w in words if len(w) > 3), words[0]).capitalize()
                if len(term) > 65 or (plan.kind in ("practice", "answers") and len(sentence)>460):
                    continue
                if plan.kind in ("practice", "answers") and not re.search(
                    r"(?<!\w)" + re.escape(term) + r"(?!\w)", sentence, re.I
                ):
                    continue
                seen.add(sentence)
                candidates.append(dict(term=term, quote=sentence, ref=source.filename+" · "+p.locator,
                                       definition=bool(match), chart=None))
                if len(candidates) >= 250:
                    break
            if len(candidates) >= 250:
                break
        groups.append(candidates)
    items = [r for row in zip_longest(*groups) for r in row if r]
    if plan.kind in ("guide", "revision", "concepts", "schedule") and items:
        order = rank([r["quote"] for r in items])
        items = [items[i] for i in order]
    if plan.kind in ("glossary", "concepts", "cards", "schedule", "diagram"):
        items.sort(key=lambda r: not r["definition"])
        items = list(OrderedDict((r["term"].casefold(), r) for r in reversed(items)).values())[::-1]
    limits = dict(slides=plan.count-2, revision=5, concepts=8, schedule=min(10, plan.minutes), diagram=8)
    limit = limits.get(plan.kind, 16)
    sections = charts[:limit]
    items = items[:limit-len(sections)]
    for i, item in enumerate(items):
        term, sentence = item["term"], item["quote"]
        kind = plan.kind
        label, body = term, sentence
        if kind in ("report", "slides"):
            label = heading(sentence, term)
        elif kind == "faq":
            label = f"What does the source say about {term}?"
        elif kind in ("practice", "answers"):
            label = f"Question {i+1}"
            if kind == "practice":
                body = "Complete the passage. " + re.sub(r"(?<!\w)" + re.escape(term) + r"(?!\w)",
                                                          "____", sentence, flags=re.I)
            else:
                body = term + " — " + sentence if len(term) + len(sentence) < 497 else sentence
        elif kind == "schedule":
            minutes = plan.minutes//len(items) + int(i < plan.minutes % len(items))
            label = f"Review {i+1} · {minutes} min · {term}"
        elif kind == "guide":
            label = f"Explain {term}"
        elif kind == "lecture":
            label = f"Note {i+1} · {term}"
        sections.append(dict(heading=label, body=body, notes="", ref=item["ref"],
                             quote=sentence, chart=None))
    if not sections:
        raise HTTPException(422, "No suitable passages. Choose prose or explicit definitions.")
    if plan.kind == "slides" and len(sections) != limit:
        raise HTTPException(422, f"This selection supports up to {len(sections)+2} slides. Reduce the count or add evidence.")
    return {"sections": sections, "checksum":sha256(json.dumps(sections, sort_keys=True).encode()).hexdigest()}


def prepare(plan, book, db):
    if not heavy_slot.acquire(timeout=1):
        raise HTTPException(409, "Another local task is running.")
    try:
        return compose(plan, book, db)
    finally:
        heavy_slot.release()


def validate(data, book, db):
    draft = prepare(data.plan, book, db)
    if data.checksum != draft["checksum"] or len(data.sections) != len(draft["sections"]):
        raise HTTPException(409, "Source evidence has changed. Generate a fresh draft.")
    for section, original in zip(data.sections, draft["sections"]):
        if original["chart"] and (section.body != original["body"] or section.heading != original["heading"]):
            raise HTTPException(422, "Chart labels and values must match the selected CSV.")
        original["edited"] = any(getattr(section, k) != original[k] for k in ("heading","body","notes"))
        original.update(section.model_dump())
    return draft


def owned(item_id, book, db):
    row = db.scalar(select(Artifact).filter_by(notebook_id=book.id, id=item_id))
    if not row:
        raise HTTPException(404, "Version unavailable.")
    return row


def describe(row):
    return dict(id=row.id, title=row.title, kind=row.kind, version=row.version)


@router.get("")
def versions(book: Book, db: Database):
    return [describe(row) for row in db.scalars(select(Artifact).filter_by(notebook_id=book.id)
                                                 .order_by(Artifact.id.desc()))]


@router.get("/{item_id}")
def read(item_id: int, book: Book, db: Database):
    row = owned(item_id, book, db)
    return {**row.content, "parent":row.id}


@router.delete("/{item_id}", status_code=204)
def remove(item_id: int, book: Book, db: Database):
    db.delete(owned(item_id, book, db))
    db.commit()


@router.post("/draft")
def draft(plan: Plan, book: Book, db: Database):
    return prepare(plan, book, db)


@router.post("/save", status_code=201)
def save(data: Document, book: Book, db: Database):
    db.connection().exec_driver_sql("BEGIN IMMEDIATE")
    draft = validate(data, book, db)
    series, version = uuid4().hex, 1
    if data.parent:
        previous = owned(data.parent, book, db)
        if previous.content["checksum"] != data.checksum or previous.kind != data.plan.kind:
            raise HTTPException(409, "Use the same sources when revising an artifact.")
        series = previous.series
        version = db.scalar(select(func.max(Artifact.version)).filter_by(series=series)) + 1
    row = Artifact(notebook_id=book.id, series=series, version=version, source_ids=data.plan.ids,
                   title=data.title, kind=data.plan.kind, content={**data.model_dump(), **draft})
    db.add(row)
    db.commit()
    return describe(row)


@router.post("/export/{format}")
def export(data: Document, format: Format, book: Book, db: Database):
    draft = validate(data, book, db)
    if not heavy_slot.acquire(timeout=1):
        raise HTTPException(409, "Another local task is running.")
    try:
        return download(data, draft["sections"], format)
    finally:
        heavy_slot.release()
