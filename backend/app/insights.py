"""Compute private learning reports from retained records with explicit UTC windows."""

import re
from collections import Counter, defaultdict
from datetime import UTC, date, datetime, time, timedelta
from typing import Literal

from fastapi import APIRouter, HTTPException, Query
from pydantic import Field
from sqlalchemy import delete, func, select

from .audio import access
from .auth import CurrentUser
from .database import Database
from .learning import summarize
from .models import (Attempt, CardReview, ExamPlan, Flashcard, Listening, Notebook, Passage,
                     Recording, Source, Summary)
from .repair import normalize
from .schemas import Input

router = APIRouter(prefix="/api/insights", tags=["Learning Insights"])


class Listen(Input):
    milliseconds: int = Field(ge=1, le=60000, strict=True)
    retain: Literal[True]


@router.post("/listening/{recording_id}", status_code=204)
def record(recording_id: int, data: Listen, user: CurrentUser, db: Database):
    db.connection().exec_driver_sql("BEGIN IMMEDIATE")
    row = access(recording_id, user, db)
    db.add(Listening(recording_id=row.id, milliseconds=data.milliseconds))
    db.commit()


@router.delete("/listening", status_code=204)
def erase(user: CurrentUser, db: Database):
    ids = select(Recording.id).join(Notebook).where(Notebook.user_id == user.id)
    db.execute(delete(Listening).where(Listening.recording_id.in_(ids)))
    db.commit()


def syllabus(db, books):
    result = []
    for plan in db.scalars(select(ExamPlan).where(ExamPlan.notebook_id.in_(books.keys()))):
        topics = {normalize(t.lstrip("* ").rpartition(">")[2]) for t in plan.settings["topics"]}
        passages = db.scalars(select(Passage.text).join(Source).where(
            Source.notebook_id == plan.notebook_id, Source.id.in_(plan.settings["lectures"]),
            ~Source.ocr | Source.corrected).order_by(Passage.id).limit(1001)).all()
        found = set()
        for paragraph in passages[:1000]:
            clean = normalize(paragraph)
            found.update(t for t in topics - found if t in clean and len(clean) > len(t))
        result.append(dict(book=books[plan.notebook_id], found=len(found), total=len(topics),
                           limited=len(passages) > 1000))
    return result


def counts(db, user, ids, start, end, filtered, speed):
    # End is exclusive. SQLite stores the original UTC timestamps without offsets.
    first = datetime.combine(start, time.min, UTC)
    stop = datetime.combine(end, time.min, UTC)
    days = {start + timedelta(days=i):dict(uploads=0, summaries=0, answers=0, correct=0,
                                            reviews=0, listening_ms=0)
            for i in range((end-start).days)}
    source_rows = db.execute(select(Source.created_at, Source.word_count).where(
        Source.notebook_id.in_(ids), Source.created_at >= first, Source.created_at < stop))
    uploaded_words = 0
    for created, words in source_rows:
        days[created.date()]["uploads"] += 1
        uploaded_words += words

    notes = select(Summary.created_at, Summary.source_word_count, Summary.compression_ratio,
                   Summary.content, Summary.style).where(
        Summary.user_id == user.id, Summary.created_at >= first, Summary.created_at < stop)
    if filtered:
        notes = notes.where(Summary.notebook_id.in_(ids))
    known = processed = saved = 0
    rates = []
    for created, words, ratio, body, style in db.execute(notes.execution_options(yield_per=50)):
        days[created.date()]["summaries"] += 1
        if words is not None:
            known += 1
            processed += words
            if style == "bullet_points":
                body = re.sub(r"^- ", "", body, flags=re.M)
            if style == "structured_headings":
                body = re.sub(r"^## .*$", "", body, flags=re.M)
            saved += max(0, words-len(body.split()))
        if ratio is not None:
            rates.append(ratio)

    attempts = db.execute(select(Attempt.notebook_id, Attempt.topic, Attempt.question_key,
                                 Attempt.correct, Attempt.seconds, Attempt.submitted,
                                 Attempt.details["session"].as_string().label("session"),
                                 Attempt.details["expired"].as_boolean().label("expired"))
                          .where(Attempt.notebook_id.in_(ids), Attempt.submitted >= first.timestamp(),
                                 Attempt.submitted < stop.timestamp()).order_by(Attempt.id.desc()))
    grouped = defaultdict(list)
    legacy = 0
    for row in attempts:
        day = days[datetime.fromtimestamp(row.submitted, UTC).date()]
        day["answers"] += 1
        day["correct"] += int(row.correct)
        grouped[row.notebook_id].append(row)
        if not row.session:
            legacy += 1
    # Group by completion time even when a session crosses midnight.
    completed_at = Attempt.details["completed"].as_integer()
    completed = db.execute(select(Attempt.details["session"].as_string(),
                                  Attempt.details["expired"].as_boolean())
                           .where(Attempt.notebook_id.in_(ids), completed_at >= first.timestamp(),
                                  completed_at < stop.timestamp()).distinct()).all()
    topics = []
    now = min(stop.timestamp(), datetime.now(UTC).timestamp())
    for book_id, rows in grouped.items():
        for key, item in summarize(rows, now).items():
            topics.append(dict(book_id=book_id, key=key, topic=item["topic"], correct=item["correct"],
                               total=item["total"], score=item["score"]))
    topics.sort(key=lambda t:(t["topic"].casefold(), t["book_id"]))

    ratings = Counter()
    reviews = db.execute(select(CardReview.reviewed_at, CardReview.rating).join(Flashcard).where(
        Flashcard.notebook_id.in_(ids), CardReview.reviewed_at >= first, CardReview.reviewed_at < stop))
    for reviewed, rating in reviews:
        days[reviewed.date()]["reviews"] += 1
        ratings[rating] += 1
    playback = db.execute(select(Listening.played_at, Listening.milliseconds).join(Recording).where(
        Recording.notebook_id.in_(ids), Listening.played_at >= first, Listening.played_at < stop))
    for when, duration in playback:
        days[when.date()]["listening_ms"] += duration
    totals = Counter()
    for daily in days.values():
        totals.update(daily)
    return dict(start=start, end=end-timedelta(days=1), days=[dict(date=d, **r) for d,r in days.items()],
                **totals, uploaded_words=uploaded_words, known=known, processed=processed if known else None,
                retained=sum(rates)/len(rates) if rates else None, ratios=len(rates),
                saved_seconds=round(saved*60/speed) if known else None, topics=topics,
                completed=sum(not expired for _, expired in completed), expired=sum(bool(x) for _,x in completed),
                legacy=legacy, ratings=ratings, active_days=sum(any(day.values()) for day in days.values()))


@router.get("")
def insights(user: CurrentUser, db: Database, start: date, end: date,
             subject: str | None = Query(default=None, max_length=100),
             speed: int = Query(default=200, ge=50, le=500)):
    today = datetime.now(UTC).date()
    due_today = date.today()
    if not date(1971,1,1) <= start <= end <= today or (end-start).days >= 366:
        raise HTTPException(422, "Choose up to 366 days through today in UTC.")
    owned = db.execute(select(Notebook.id, Notebook.title, Notebook.subject)
                       .where(Notebook.user_id == user.id).order_by(Notebook.id)).all()
    books = {r.id:r.title for r in owned if subject is None or subject == r.subject}
    ids = list(books)
    period = end-start+timedelta(days=1)
    current = counts(db, user, ids, start, end+timedelta(days=1), subject is not None, speed)
    previous = counts(db, user, ids, start-period, start, subject is not None, speed)
    cards = db.execute(select(Flashcard.due, Flashcard.repetitions).where(Flashcard.notebook_id.in_(ids))).all()
    due = Counter(day for day, _ in cards)
    return dict(subjects=sorted({r.subject for r in owned}), books=books, speed=speed,
                documents=db.scalar(select(func.count()).select_from(Source).where(Source.notebook_id.in_(ids))),
                cards=len(cards), learning=sum(repetitions > 0 for _,repetitions in cards),
                due=sum(n for day,n in due.items() if day<=due_today),
                schedule=[dict(date=day, total=due[day]) for day in sorted(due) if day>due_today][:10],
                coverage=syllabus(db,books), current=current, previous=previous)
