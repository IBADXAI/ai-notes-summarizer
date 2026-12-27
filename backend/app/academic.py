"""Small academic entry points over the existing owned study services."""
import re
from threading import Event
from typing import Literal

from fastapi import APIRouter, HTTPException, Response
from pydantic import Field
from sqlalchemy import func, select

from . import narration, quiz
from .adaptive import readable
from .auth import CurrentUser
from .database import Database
from .exam import Plan
from .models import Notebook, Source, Summary
from .notebooks import Book, Selection, combine
from .repair import coverage
from .summaries import OwnedSummary
from .summarizer import heavy_slot

router = APIRouter(prefix="/api", tags=["Academic workspace"])


@router.get("/academic/dashboard")
def dashboard(user: CurrentUser, db: Database):
    owned = select(Source, Notebook.title).join(Notebook).where(Notebook.user_id == user.id)
    sources = db.execute(owned.order_by(Source.created_at.desc(), Source.id.desc()).limit(5))
    return {
        "documents": db.scalar(select(func.count()).select_from(Source).join(Notebook)
                               .where(Notebook.user_id == user.id)),
        "recent": [{"id": src.id, "filename": src.filename, "notebook": title}
                   for src, title in sources],
        "generated": db.scalar(select(func.count()).select_from(Summary).where(
            Summary.user_id == user.id, Summary.engine_used.is_not(None))),
    }


class Practice(Selection):
    retain: Literal[True]
    limit: int = Field(default=5, ge=1, le=10)


@router.post("/notebooks/{book_id}/learn/practice")
def practice(data: Practice, book: Book, db: Database, user: CurrentUser):
    raw = combine(Selection(ids=data.ids), book, db)
    if len(raw["text"]) > 500_000:
        raise HTTPException(413, "Select fewer documents for a quiz.")
    topics = [row["topic"] for row in coverage(readable(raw["text"]), "", []) if row["evidence"]]
    if len(topics) < 2:
        raise HTTPException(422, "Choose notes that define at least two distinct study concepts.")
    plan = Plan(lectures=data.ids, topics=topics, minutes=1, speed=200)
    return quiz.start_quiz(quiz.Start(plan=plan, kind="choice", limit=data.limit,
                                 delayed=True, retain=True), book, db, user)


def english_voices():
    narration.encoder()
    return [v["name"] for v in narration.installed()
            if re.match(r"en(?:-|$)", v["culture"], re.I)]


@router.get("/academic/narrators")
def narrators(_user: CurrentUser):
    return english_voices()


@router.post("/summaries/{summary_id}/audio")
def speak_summary(summary: OwnedSummary):
    if not heavy_slot.acquire(timeout=1):
        raise HTTPException(409, "Another local task is active. Try again shortly.")
    try:
        text = re.sub(r"^\s*(?:[-*] |#+ )", "", summary.content, flags=re.M).strip()
        if not text or len(text) > 6000:
            raise HTTPException(422, "Choose a summary with up to 6,000 characters of readable text.")
        voices = english_voices()
        if not voices:
            raise HTTPException(503, "Install an English Windows desktop voice first.")
        _, tracks = narration.render([{"text": text, "voice": voices[0], "chapter": "Summary"}],
                                     0, 0, {}, Event())
        return Response(tracks[0], media_type="audio/mpeg",
                        headers={"Content-Disposition": 'attachment; filename="nukta-summary.mp3"'})
    finally:
        heavy_slot.release()
