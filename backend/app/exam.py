"""Exam planning uses explicit roles for evidence, syllabus and historical material."""

import re
from collections import defaultdict
from datetime import date
from math import floor

from fastapi import APIRouter, HTTPException
from pydantic import Field
from sqlalchemy import select

from .adaptive import Experiment, Signal, Weights, compare, priority, readable
from .auth import CurrentUser
from .database import Database
from .learning import profile
from .models import ExamPlan, Passage, Source, Summary
from .notebooks import Book, Document, Selection, combine, selected
from .repair import Topic, coverage, normalize
from .schemas import Input
from .summarizer import heavy_slot

router = APIRouter(prefix="/api/notebooks/{book_id}", tags=["Exam intelligence"])
MARKS = re.compile(r"(?<![\w.+,–/-])(\d{1,3})\s*(?:marks?|points?|pts?)\b", re.I)
PREFIX = re.compile(r"^(?:[-•*#]+\s*|(?:week|unit|chapter)?\s*\d+(?:\.\d+)*[.):\s-]+)", re.I)


class Plan(Input):
    lectures: list[int] = Field(min_length=1, max_length=100)
    papers: list[int] = Field(default_factory=list, max_length=30)
    topics: list[Topic] = Field(min_length=1, max_length=40)
    outlines: list[int] = Field(default_factory=list, max_length=30)
    deadline: date | None = None
    summary_id: int | None = None
    minutes: int = Field(ge=1, le=480)
    speed: int = Field(ge=50, le=500)
    days: int = Field(default=1, ge=1, le=30)


@router.get("/sources/{source_id}/outline")
def outline(source: Document, db: Database):
    parts = db.scalars(select(Passage.text).filter_by(source_id=source.id).order_by(Passage.position))
    topics = []
    for part in parts:
        for line in part.splitlines():
            topic = PREFIX.sub("", line.strip()).strip()
            if 1 < len(topic) <= 100 and len(topic.split()) <= 10 and topic not in topics:
                topics.append(topic)
                if len(topics) == 40:
                    return topics
    return topics


def past_evidence(topics, papers):
    evidence = defaultdict(list)
    terms_by_topic = {t: normalize(t) for t in topics}
    total = 0
    for source_id, name, locator, text in papers:
        for line in text.splitlines():
            terms = normalize(line)
            hits = [t for t, phrase in terms_by_topic.items() if phrase in terms]
            if not hits:
                continue
            total += len(hits)
            if total > 15000:
                raise HTTPException(413, "Narrow the topics or select fewer past papers.")
            marks = MARKS.findall(line)
            kind = "Mention"
            for label, verbs in (("Recall", "define|list|state|identify|name"),
                                 ("Explanation", "describe|explain|discuss|justify"),
                                 ("Comparison", "compare|contrast|differentiate"),
                                 ("Application", "apply|calculate|derive|solve|compute")):
                if re.search(r"\b(" + verbs + r")\b", line, re.I):
                    kind = label
                    break
            if kind == "Mention" and ("?" in line or marks):
                kind = "Question"
            for topic in hits:
                evidence[topic].append({
                    "source_id":source_id, "filename":name, "locator":locator,
                    "question":line[:500], "kind":kind,
                    "marks":int(marks[0]) if len(hits) == len(marks) == 1 else None,
                })
    return evidence


def schedule(rows, days, minutes):
    """Allocate the requested total minutes once, never multiplying by day count."""
    days = min(days, minutes, len(rows))
    items = [[] for _ in range(days)]
    for index, row in enumerate(rows):
        items[index % days].append(row["topic"])
    return [dict(day=i+1, topics=topics, minutes=minutes//days+int(i < minutes % days))
            for i, topics in enumerate(items)]


def cloze(topic, sentence):
    pattern = re.compile(r"(?<!\w)" + re.escape(topic) + r"(?!\w)", re.I)
    match = pattern.search(sentence)
    if not match or len(sentence.split()) <= len(topic.split())+1:
        return None
    return pattern.sub("____", sentence)


def validate_plan(data, book, db, user):
    ids = data.lectures + data.papers + data.outlines
    if len(ids) != len(set(ids)):
        raise HTTPException(422, "Use each source once. Keep papers separate from lectures.")
    sources = selected(book, ids, db)
    if sum(s.character_count for s in sources) > 500_000:
        raise HTTPException(413, "Choose up to 500,000 characters for exam analysis.")
    summary = None
    if data.summary_id is not None:
        summary = db.scalar(select(Summary.content).filter_by(id=data.summary_id, user_id=user.id))
        if summary is None:
            raise HTTPException(404, "Summary not found.")
    chapters, important, seen = {}, set(), set()
    for entry in data.topics:
        chapter, _, topic = entry.lstrip("* ").rpartition(">")
        topic = topic.strip()
        key = normalize(topic)
        if not key.strip() or key in seen:
            raise HTTPException(422, "Use a distinct topic name on each line.")
        seen.add(key)
        chapters[topic] = chapter.strip()
        if entry.startswith("*"):
            important.add(topic)
    return chapters, important, summary


@router.get("/exam")
def get_setup(book: Book, db: Database):
    plan = db.get(ExamPlan, book.id)
    return {**plan.settings, "summary_id": plan.summary_id} if plan else None


@router.put("/exam", status_code=204)
def save_setup(data: Plan, book: Book, db: Database, user: CurrentUser):
    db.connection().exec_driver_sql("BEGIN IMMEDIATE")
    validate_plan(data, book, db, user)
    db.merge(ExamPlan(notebook_id=book.id, summary_id=data.summary_id,
                      settings=data.model_dump(mode="json", exclude={"summary_id"})))
    db.commit()


@router.delete("/exam", status_code=204)
def clear_setup(book: Book, db: Database):
    plan = db.get(ExamPlan, book.id)
    if plan:
        db.delete(plan)
        db.commit()


@router.post("/exam")
def analyze(data: Plan, book: Book, db: Database, user: CurrentUser):
    chapters, important, summary = validate_plan(data, book, db, user)
    if not heavy_slot.acquire(timeout=2):
        raise HTTPException(409, "Another local task is active. Retry shortly.")
    try:
        raw = combine(Selection(ids=data.lectures), book, db)
        if len(raw["text"]) > 500_000:
            raise HTTPException(413, "Choose fewer course notes.")
        papers = db.execute(select(Passage.source_id, Source.filename, Passage.locator, Passage.text)
                            .join(Source).where(Source.notebook_id == book.id, Source.id.in_(data.papers))
                            .order_by(Passage.source_id, Passage.position))
        topics = list(chapters)
        historical = past_evidence(topics, papers)
        lines = readable(raw["text"])
        report = coverage(lines, summary or "", topics)
        normalized_summary = normalize(summary or "")
        assessments = profile(db, book.id, data.lectures)
        rows, signals = [], []
        for r in report[:len(topics)]:
            topic = r["topic"]
            occurrences = historical[topic]
            count = len({e["source_id"] for e in occurrences})
            included = normalize(topic) in normalized_summary if summary is not None else None
            source = r["evidence"]
            gap = 1 if not source or included is False else 0 if included else None
            assessment = assessments.get(normalize(topic))
            estimate = assessment["score"] if assessment else None
            signal = Signal(topic=topic, syllabus=1 if topic in important else 0.5,
                            weakness=round(1-estimate, 3) if estimate is not None else None,
                            exam=count/len(data.papers) if data.papers else None)
            signals.append(signal)
            marks = [e["marks"] for e in occurrences if e["marks"] is not None]
            score = priority(signal, gap, Weights())
            rows.append({
                **score, "chapter": chapters[topic], "summary": included, "assessment": assessment,
                "source": source, "papers": count,
                "occurrences":len(occurrences), "history":occurrences[:10],
                "marks":sum(marks) if marks else None,
                "question":cloze(topic, source["quote"]) if source else None,
            })
        rows.sort(key=lambda r: -r["score"])
        # Keep part of each session available for practice and independent source review.
        if len(raw["unverified_ocr_lines"]) > 5000:
            raise HTTPException(413, "Review OCR text before planning this many lines.")
        minutes = min(data.minutes * 0.7, floor(100_000_000 / data.speed) / 10000)
        revision = {"items": [], "words": 0}
        if lines:
            revision = compare(Experiment(
                text=raw["text"], signals=signals, minutes=round(minutes, 4), speed=data.speed,
                unverified_ocr_lines=raw["unverified_ocr_lines"]
            ))["adaptive"]
        return {"topics": rows, "schedule":schedule(rows, data.days, data.minutes),
                "revision": revision, "preview": raw}
    finally:
        heavy_slot.release()
