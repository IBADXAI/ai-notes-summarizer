"""Small academic entry points over the existing owned study services."""
import re
from functools import lru_cache
from threading import Event

from fastapi import APIRouter, HTTPException, Response
from sqlalchemy import func, select

from . import narration
from .auth import CurrentUser
from .database import Database
from .models import Notebook, Source, Summary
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
        "recent": [{"id": src.id, "filename": src.filename, "notebook": title,
                    "notebook_id": src.notebook_id}
                   for src, title in sources],
        "generated": db.scalar(select(func.count()).select_from(Summary).where(
            Summary.user_id == user.id, Summary.engine_used.is_not(None))),
    }


@lru_cache(maxsize=1)
def english_voices():
    # Check the entire path once before exposing Audio Notes on this PC.
    try:
        narration.encoder()
        for voice in narration.installed():
            if re.match(r"en(?:-|$)", voice["culture"], re.I):
                narration.render("Study notes.", voice["name"], Event())
                return [voice["name"]]
    except (HTTPException, OSError, ValueError):
        pass
    return []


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
            raise HTTPException(503, "Check the English Windows voice and MP3 encoder, then restart NUKTA.")
        mp3 = narration.render(text, voices[0], Event())
        return Response(mp3, media_type="audio/mpeg",
                        headers={"Content-Disposition": 'attachment; filename="nukta-summary.mp3"'})
    finally:
        heavy_slot.release()
