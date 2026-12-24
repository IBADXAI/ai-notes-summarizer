"""Private daily flashcard collections and review events."""

from datetime import UTC, date, timedelta
from hashlib import sha256
from json import dumps
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException
from pydantic import Field, StringConstraints
from sqlalchemy import delete, func, select, update

from .auth import CurrentUser
from .database import Database
from .extractive import key_terms
from .learning import profile
from .models import Attempt, CardReview, Flashcard, Passage, Summary
from .notebooks import Book, owned_source
from .repair import SPLIT, normalize
from .schemas import Input
from .summarizer import heavy_slot

router = APIRouter(prefix="/api/notebooks/{book_id}/cards", tags=["Spaced repetition"])
QUALITY = {"Again": 1, "Hard": 3, "Good": 4, "Easy": 5}
MAX_CARDS = 500


def today():
    return date.today()


class Text(Input):
    front: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
    back: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1800)]


class Edit(Text):
    revision: int = Field(ge=1)


class Rating(Input):
    revision: int = Field(ge=1)
    rating: Literal["Again", "Hard", "Good", "Easy"]


class Generate(Input):
    kind: Literal["source", "summary", "errors", "weak"]
    id: int | None = None


def schedule(card, rating, day):
    """SM-2 adaptation. Store ease in hundredths and round intervals up exactly."""
    quality = QUALITY[rating]
    if quality < 3:
        card.repetitions = card.interval = 0
    else:
        card.repetitions += 1
        if card.repetitions <= 2:
            card.interval = 1 if card.repetitions == 1 else 6
        else:
            card.interval = min(3650, (card.interval * card.ease + 99) // 100)
        diff = 5 - quality
        card.ease = max(130, card.ease + 10 - diff * (8 + diff * 2))
    card.due = day + timedelta(days=card.interval)


def digest(front, back):
    parts = [" ".join(s.casefold().split()) for s in (front, back)]
    return sha256(dumps(parts).encode()).hexdigest()


def show(c, day, reviews):
    return dict(id=c.id, front=c.front, back=c.back, label=c.label, edited=c.edited,
                revision=c.revision, due=c.due, interval=c.interval, repetitions=c.repetitions,
                ease=c.ease / 100, ready=c.due <= day, overdue=c.due < day, reviews=reviews)


@router.get("")
def collection(book: Book, db: Database):
    day = today()
    query = (select(Flashcard, func.count(CardReview.id)).outerjoin(CardReview)
             .where(Flashcard.notebook_id == book.id).group_by(Flashcard.id)
             .order_by(Flashcard.due, Flashcard.id))
    return [show(c, day, reviews) for c, reviews in db.execute(query)]


def content_terms(parts):
    lines, labels = [], []
    for text, label in parts:
        for line in text.splitlines():
            for sentence in SPLIT.split(line.strip().lstrip("- ")):
                if 3 <= len(sentence.split()) and len(sentence) <= 1000:
                    lines.append(sentence)
                    labels.append(label)
                if len(lines) >= 300:
                    break
            if len(lines) >= 300:
                break
        if len(lines) >= 300:
            break
    for term in key_terms(lines, []):
        excerpt = term.definition.strip("…")
        index = next((i for i, line in enumerate(lines) if excerpt in line and term.term in line), None)
        if index is not None:
            yield term.term, lines[index], labels[index]


def candidates(data, book, db, user):
    if data.kind == "source":
        source = owned_source(data.id, book, db)
        if source.ocr and not source.corrected:
            raise HTTPException(422, "Review the OCR text before generating cards.")
        parts = db.execute(select(Passage.text, Passage.locator).filter_by(source_id=source.id)
                           .order_by(Passage.position).limit(300))
        for front, back, locator in content_terms(parts):
            yield front, back, source.filename + " · " + locator, dict(source_id=source.id)
    elif data.kind == "summary":
        note = db.scalar(select(Summary).filter_by(id=data.id, user_id=user.id))
        if not note:
            raise HTTPException(404, "Summary not found.")
        for term in note.key_terms:
            yield term["term"], term["definition"], "Saved glossary · " + note.title, dict(summary_id=note.id)
        for front, back, label in content_terms([(note.content, "Saved summary · " + note.title)]):
            yield front, back, label, dict(summary_id=note.id)
    else:
        stats = profile(db, book.id)
        attempts = db.scalars(select(Attempt).filter_by(notebook_id=book.id)
                              .order_by(Attempt.id.desc()).limit(500))
        for a in attempts:
            score = stats[normalize(a.topic)]["score"]
            if (not a.correct if data.kind == "errors" else score is not None and score < 0.6):
                yield a.topic, a.details["quote"], a.details["label"], dict(source_id=a.source_id, attempt_id=a.id)


def add(db, book, items):
    known = set(db.scalars(select(Flashcard.digest).filter_by(notebook_id=book.id)))
    if len(known) >= MAX_CARDS:
        raise HTTPException(409, "This notebook has reached its limit of 500 cards.")
    added = 0
    for front, back, label, links in items:
        key = digest(front, back)
        if key in known or not front.strip() or not back.strip():
            continue
        db.add(Flashcard(notebook_id=book.id, front=front.strip(), back=back.strip(), label=label,
                         digest=key, due=today(), **links))
        known.add(key)
        added += 1
        if len(known) >= MAX_CARDS or added == 40:
            break
    db.commit()
    return {"added": added}


@router.post("")
def create(data: Text, book: Book, db: Database):
    db.connection().exec_driver_sql("BEGIN IMMEDIATE")
    return add(db, book, [(data.front, data.back, "Personal card", {})])


@router.post("/generate")
def generate(data: Generate, book: Book, db: Database, user: CurrentUser):
    if not heavy_slot.acquire(timeout=2):
        raise HTTPException(409, "Another local task is active. Retry shortly.")
    try:
        db.connection().exec_driver_sql("BEGIN IMMEDIATE")
        return add(db, book, candidates(data, book, db, user))
    finally:
        heavy_slot.release()


def checked(db, book, card_id, revision):
    db.connection().exec_driver_sql("BEGIN IMMEDIATE")
    card = db.scalar(select(Flashcard).filter_by(id=card_id, notebook_id=book.id))
    if not card:
        raise HTTPException(404, "Card no longer available.")
    if revision != card.revision:
        raise HTTPException(409, "This card changed. Refresh the collection and try again.")
    return card


@router.put("/{card_id}", status_code=204)
def edit(card_id: int, data: Edit, book: Book, db: Database):
    card = checked(db, book, card_id, data.revision)
    key = digest(data.front, data.back)
    conflict = select(Flashcard.id).filter_by(notebook_id=book.id, digest=key).where(Flashcard.id != card_id)
    if db.scalar(conflict):
        raise HTTPException(409, "This card is already in your collection.")
    if card.front != data.front or card.back != data.back:
        card.front, card.back, card.digest = data.front, data.back, key
        card.edited = True
        card.revision += 1
        card.interval = card.repetitions = 0
        card.ease, card.due = 250, today()
    db.commit()


@router.get("/{card_id}/reviews")
def history(card_id: int, book: Book, db: Database):
    if not db.scalar(select(Flashcard.id).filter_by(id=card_id, notebook_id=book.id)):
        raise HTTPException(404, "Card not found.")
    rows = db.scalars(select(CardReview).filter_by(card_id=card_id)
                      .order_by(CardReview.id.desc()).limit(50))
    return [dict(rating=r.rating, reviewed_at=r.reviewed_at.replace(tzinfo=UTC),
                 interval=r.interval, due=r.due) for r in rows]


@router.post("/{card_id}/review")
def review(card_id: int, data: Rating, book: Book, db: Database):
    card = checked(db, book, card_id, data.revision)
    day = today()
    if card.due > day:
        raise HTTPException(409, "This card is already scheduled for a future day.")
    schedule(card, data.rating, day)
    card.revision += 1
    db.add(CardReview(card_id=card_id, rating=data.rating, interval=card.interval,
                      ease=card.ease, due=card.due))
    db.commit()
    return dict(due=card.due, revision=card.revision)


@router.delete("/{card_id}", status_code=204)
def remove(card_id: int, revision: int, book: Book, db: Database):
    db.delete(checked(db, book, card_id, revision))
    db.commit()


@router.delete("", status_code=204)
def reset_schedule(book: Book, db: Database):
    ids = select(Flashcard.id).filter_by(notebook_id=book.id)
    db.execute(delete(CardReview).where(CardReview.card_id.in_(ids)))
    db.execute(update(Flashcard).where(Flashcard.notebook_id == book.id).values(
        due=today(), interval=0, repetitions=0, ease=250, revision=Flashcard.revision + 1))
    db.commit()
