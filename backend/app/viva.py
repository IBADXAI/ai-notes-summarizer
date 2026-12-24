"""Practice viva with deterministic, inspectable source-term rubrics."""

import re
from itertools import zip_longest
from time import time
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException
from pydantic import Field, StringConstraints
from sqlalchemy import select

from .database import Database
from .extractive import STOP, SUBJECT
from .models import Passage, Viva
from .notebooks import Book, selected
from .repair import SPLIT
from .schemas import Input
from .summarizer import heavy_slot

router = APIRouter(prefix="/api/notebooks/{book_id}/vivas", tags=["Practice viva"])
WORDS = re.compile(r"\d+(?:\.\d+)?|[^\W\d]\w*(?:[-'][\w]+)*", re.UNICODE)
NEGATION = re.compile(r"\b(no|not|never|without|cannot|neither|none)\b|n't\b", re.I)
SKIP = STOP | {"use", "using", "used", "uses", "using", "based", "such", "also", "example",
               "some", "these", "our", "function", "def", "class", "return", "public", "const",
               "static", "let", "var", "void", "self", "none", "true", "false", "int", "string"}
SIGNATURE = re.compile(r"\b(?:def|function|fn|func|class|interface|const|let|var)\s+(\w+)")
Reason = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)]


class Setup(Input):
    ids: list[int] = Field(min_length=1, max_length=12)
    mode: Literal["concept", "project", "research"]
    strict: bool
    level: int = Field(ge=1, le=3)
    limit: int = Field(ge=1, le=15)
    retain: Literal[True]


class Response(Input):
    index: int = Field(ge=0, le=14)
    answer: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=3000)]


class Dispute(Input):
    index: int = Field(ge=0, le=14)
    reason: Reason


def candidate(line, filename, locator):
    code = locator.startswith("Code line")
    definition = SIGNATURE.search(line) if code else SUBJECT.match(line)
    if code and not definition and not re.search(r"\b(?:return|SELECT|INSERT|UPDATE|if|for)\b", line, re.I):
        return None
    if len(line) > 1000 or (not code and len(line.split()) < 4):
        return None
    distinct = {}
    for word in WORDS.findall(line):
        key = word.casefold()
        if key not in SKIP and (code or len(key) > 2 or key[0].isdigit()):
            distinct.setdefault(key, word)
    if not distinct:
        return None
    subject = definition[1] if definition else next(iter(distinct.values()))
    for word in WORDS.findall(subject):
        distinct.pop(word.casefold(), None)
    if not distinct:
        return None
    terms = list(distinct.values())
    return {"topic": subject, "quote": line, "terms": terms[:8], "code": code,
            "label": filename + " · " + locator, "follow": False, "definition": bool(definition)}


def bank(sources, db, setup):
    groups = []
    seen = set()
    for source in sources:
        if source.ocr and not source.corrected:
            raise HTTPException(422, "Review the image text before using it in a viva.")
        records = db.execute(select(Passage.text, Passage.locator).filter_by(source_id=source.id)
                             .order_by(Passage.position).limit(500))
        items = []
        for text, locator in records:
            for line in SPLIT.split(text):
                line = line.strip()
                if line in seen:
                    continue
                item = candidate(line, source.filename, locator)
                if item:
                    items.append(item)
                    seen.add(line)
            if len(items) >= 60:
                break
        groups.append(items)
    items = [q for row in zip_longest(*groups) for q in row if q]
    if setup.mode == "research":
        items.sort(key=lambda q: not re.search(r"\b(method|findings?|results?|dataset|study|evaluat\w*|sampl\w*|evidence)\b",
                                               q["quote"], re.I))
    elif setup.mode == "project":
        items.sort(key=lambda q: not q["code"])
    else:
        items.sort(key=lambda q: not q["definition"])
    return items[:setup.limit]


def prompt(session):
    item = session.queue[0]
    topic = item["topic"]
    count = min(len(item["terms"]), session.level + 1)
    if item["follow"]:
        text = f"Revisit “{topic}”. Which details did your first answer leave out?"
    elif item["code"]:
        text = f"Walk through the code at {item['label']}. Which identifiers or values occur alongside “{topic}”?"
    else:
        lead = {
            "project": "Explain the project’s use or description of",
            "research": "State the paper’s claim or observation about",
            "concept": "Explain the source’s description of",
        }[session.settings["mode"]]
        text = f"{lead} “{topic}”."
    return dict(text=text, label=item["label"], level=session.level, target=count,
                hint=None if session.settings["strict"] else [t[0] + "…" for t in item["terms"][:count]],
                follow=item["follow"])


def grade(item, question, answer, strict):
    terms = item["terms"][:question["target"]]
    words = {w.casefold() for w in WORDS.findall(answer)}
    found = [t for t in terms if t.casefold() in words]
    missing = [t for t in terms if t not in found]
    caution = bool(NEGATION.search(answer)) != bool(NEGATION.search(item["quote"]))
    # Flag possible polarity changes and conflicting quantities for human review.
    numbers = {w for w in WORDS.findall(item["quote"]) if w[0].isdigit()}
    if numbers and any(w[0].isdigit() and w not in numbers for w in words):
        caution = True
    score = 0 if caution or (strict and missing) else len(found)
    return dict(found=found, missing=missing, caution=caution, score=score, maximum=len(terms))


def describe(session):
    scored = [t for t in session.turns if not t["dispute"]]
    return dict(id=session.id, closed=session.closed, settings=session.settings,
                score=sum(t["score"] for t in scored), maximum=sum(t["maximum"] for t in scored),
                seconds=sum(t["seconds"] for t in session.turns),
                disputed=len(session.turns) - len(scored), count=len(session.turns))


def report(session):
    return {**describe(session), "turns":session.turns,
            "question":None if session.closed else prompt(session)}


def owned(db, book, viva_id, write=False):
    if write:
        db.connection().exec_driver_sql("BEGIN IMMEDIATE")
    session = db.scalar(select(Viva).filter_by(id=viva_id, notebook_id=book.id))
    if not session:
        raise HTTPException(404, "Viva unavailable. Check that the sources are still in this notebook.")
    return session


@router.get("")
def sessions(book: Book, db: Database):
    return [describe(s) for s in db.scalars(select(Viva).filter_by(notebook_id=book.id)
                                            .order_by(Viva.id.desc()))]


@router.get("/{viva_id}")
def read(viva_id: int, book: Book, db: Database):
    return report(owned(db, book, viva_id))


@router.post("")
def start(data: Setup, book: Book, db: Database):
    if not heavy_slot.acquire(timeout=2):
        raise HTTPException(409, "Another local task is running. Retry shortly.")
    try:
        db.connection().exec_driver_sql("BEGIN IMMEDIATE")
        if db.scalar(select(Viva.id).filter_by(notebook_id=book.id).offset(19).limit(1)):
            raise HTTPException(409, "This notebook holds 20 vivas. Remove an old session first.")
        sources = selected(book, data.ids, db)
        if sum(s.character_count for s in sources) > 300_000:
            raise HTTPException(413, "Choose fewer sources for the viva.")
        queue = bank(sources, db, data)
        if not queue:
            raise HTTPException(422, "No supported questions. Choose explanatory text or code with named inputs.")
        session = Viva(notebook_id=book.id, source_ids=data.ids,
                       settings=data.model_dump(exclude={"retain", "ids"}), level=data.level,
                       asked_at=time(), queue=queue, turns=[], closed=False)
        db.add(session)
        db.commit()
        return report(session)
    finally:
        heavy_slot.release()


@router.post("/{viva_id}/answer")
def submit(viva_id: int, data: Response, book: Book, db: Database):
    session = owned(db, book, viva_id, True)
    if session.closed or data.index != len(session.turns):
        raise HTTPException(409, "The question has changed. Reopen this session.")
    now = time()
    question = prompt(session)
    item, *pending = session.queue
    result = grade(item, question, data.answer, session.settings["strict"])
    turn = {**result, "question": question, "answer": data.answer, "quote": item["quote"],
            "seconds": max(0, round(now - session.asked_at)), "dispute": None}
    session.turns = [*session.turns, turn]
    if result["score"] == result["maximum"]:
        session.level = min(3, session.level + 1)
    else:
        session.level = max(1, session.level - 1)
        if not item["follow"]:
            pending.insert(0, {**item, "follow":True, "terms":result["missing"] or item["terms"]})
    session.asked_at = now
    session.closed = len(session.turns) >= session.settings["limit"] or not pending
    session.queue = [] if session.closed else pending
    db.commit()
    return report(session)


@router.post("/{viva_id}/challenge")
def challenge(viva_id: int, data: Dispute, book: Book, db: Database):
    session = owned(db, book, viva_id, True)
    if data.index >= len(session.turns) or session.turns[data.index]["dispute"]:
        raise HTTPException(409, "Choose an assessed response that has not already been challenged.")
    turns = list(session.turns)
    turns[data.index] = {**turns[data.index], "dispute":data.reason}
    session.turns = turns
    db.commit()
    return report(session)


@router.post("/{viva_id}/finish")
def finish(viva_id: int, book: Book, db: Database):
    session = owned(db, book, viva_id, True)
    session.closed = True
    session.queue = []
    db.commit()
    return report(session)


@router.delete("/{viva_id}", status_code=204)
def remove(viva_id: int, book: Book, db: Database):
    db.delete(owned(db, book, viva_id, True))
    db.commit()
