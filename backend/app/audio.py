"""Source-checked audio rendering, private MP3 range playback and local library."""

import asyncio
import json
import re
from hashlib import sha256
from threading import Event
from typing import Annotated, Literal
from urllib.parse import quote
from uuid import UUID

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import Field, StringConstraints
from sqlalchemy import func, select
from starlette.concurrency import run_in_threadpool

from . import exports, narration
from .audio_script import Draft, build
from .auth import CurrentUser
from .database import Database
from .models import AudioTrack, Notebook, Recording
from .notebooks import Book, selected
from .schemas import Input, SummaryCreate, Title
from .summarizer import heavy_slot

router = APIRouter(prefix="/api", tags=["Audio Studio"])
active: dict[tuple[int, UUID], Event] = {}
Short = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]


class Line(Input):
    index: int = Field(ge=0, lt=500)
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=3200)]


class Project(Input):
    job: UUID | None = None
    title: Title
    draft: Draft
    checksum: str = Field(min_length=64, max_length=64)
    script: list[Line] = Field(min_length=1, max_length=500)
    narrator: Short
    host: Short | None = None
    rate: int = Field(ge=-5, le=5)
    pause: int = Field(ge=0, le=3000)
    dictionary: dict[Short, Short] = Field(default_factory=dict, max_length=40)
    retain: Literal[True]


class Change(Input):
    position: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    title: Title | None = None


def checksum(items):
    return sha256(json.dumps(items, sort_keys=True).encode()).hexdigest()


@router.get("/audio/voices")
def voices(_user: CurrentUser):
    narration.encoder()
    return narration.installed()


@router.post("/notebooks/{book_id}/audio/script")
def script(data: Draft, book: Book, db: Database):
    if not heavy_slot.acquire(timeout=1):
        raise HTTPException(409, "Another local task is active.")
    try:
        segments, truncated = build(data, book, db)
        return dict(segments=segments, checksum=checksum(segments), truncated=truncated)
    finally:
        heavy_slot.release()


def prepare(data, book, db):
    if data.draft.mode == "podcast" and (not data.host or data.host == data.narrator):
        raise HTTPException(422, "Choose two different installed voices for a podcast.")
    original, _ = build(data.draft, book, db)
    ids = [entry.index for entry in data.script]
    if (checksum(original) != data.checksum or ids != sorted(set(ids)) or max(ids) >= len(original)):
        raise HTTPException(409, "The material or script order changed. Rebuild the script.")
    segments = []
    for line in data.script:
        item = original[line.index]
        name = data.narrator if item["speaker"] == 1 else data.host
        segments.append({**item, "voice":name, "text":line.text, "edited":line.text != item["text"]})
    if data.draft.mode == "podcast" and len({s["voice"] for s in segments}) != 2:
        raise HTTPException(422, "Keep turns by both speakers in the podcast.")
    if sum(len(s["text"]) + len(s["label"]) + len(s["voice"]) + 20 for s in segments) > 100_000:
        raise HTTPException(413, "Split the script so its full timed transcript fits 100,000 characters.")
    return segments


def info(row):
    return dict(id=row.id, title=row.title, duration=row.duration, size=row.size, position=row.position)


@router.post("/notebooks/{book_id}/audio/cancel/{job}")
async def stop(job: UUID, book: Book):
    event = active.get((book.id, job))
    if event:
        event.set()
    return {"cancelled": event is not None}


@router.post("/notebooks/{book_id}/audio", status_code=201)
async def create(data: Project, book: Book, db: Database, request: Request):
    if not heavy_slot.acquire(blocking=False):
        raise HTTPException(409, "Another local task is active. Retry shortly.")
    cancel = Event()
    task = None
    key = (book.id, data.job) if data.job else None
    if key:
        active[key] = cancel
    try:
        segments = await run_in_threadpool(prepare, data, book, db)
        fingerprints = [s.fingerprint for s in selected(book, data.draft.ids, db)]
        task = asyncio.create_task(run_in_threadpool(narration.render, segments, data.rate, data.pause,
                                                     data.dictionary, cancel))
        while not task.done():
            if await request.is_disconnected():
                cancel.set()
            await asyncio.wait([task], timeout=.25)
        details, tracks = await task
        if cancel.is_set() or await request.is_disconnected():
            raise HTTPException(409, "Audio cancelled before saving.")
        db.connection().exec_driver_sql("BEGIN IMMEDIATE")
        db.expire_all()
        if fingerprints != [s.fingerprint for s in selected(book, data.draft.ids, db)]:
            raise HTTPException(409, "One of the sources changed. No recording saved.")
        record = Recording(title=data.title, notebook_id=book.id, source_ids=data.draft.ids,
                           duration=details.pop("duration"), size=details.pop("size"), details=details)
        db.add(record)
        db.flush()
        db.add_all(AudioTrack(recording_id=record.id, track=i, mp3=mp3) for i, mp3 in enumerate(tracks))
        db.commit()
        return {**info(record), **details}
    finally:
        if key:
            active.pop(key, None)
        cancel.set()
        if task and not task.done():
            task.add_done_callback(lambda done: heavy_slot.release())
        else:
            heavy_slot.release()


def access(recording_id, user, db):
    row = db.scalar(select(Recording).join(Notebook).where(
        Recording.id == recording_id, Notebook.user_id == user.id))
    if not row:
        raise HTTPException(404, "Recording unavailable.")
    return row


@router.get("/audio")
def library(user: CurrentUser, db: Database):
    rows = db.scalars(select(Recording).join(Notebook).where(Notebook.user_id == user.id)
                      .order_by(Recording.id.desc()))
    return [info(r) for r in rows]


@router.get("/audio/{recording_id}")
def read(recording_id: int, user: CurrentUser, db: Database):
    row = access(recording_id, user, db)
    return {**info(row), **row.details}


@router.put("/audio/{recording_id}", status_code=204)
def change(recording_id: int, data: Change, user: CurrentUser, db: Database):
    row = access(recording_id, user, db)
    if data.title is not None:
        row.title = data.title
    if data.position is not None:
        row.position = min(row.duration, data.position)
    db.commit()


@router.delete("/audio/{recording_id}", status_code=204)
def remove(recording_id: int, user: CurrentUser, db: Database):
    db.delete(access(recording_id, user, db))
    db.commit()


@router.get("/audio/{recording_id}/transcript/{format}")
def transcript(recording_id: int, format: exports.ExportFormat, user: CurrentUser, db: Database):
    row = access(recording_id, user, db)
    lines = []
    for part in row.details["timeline"]:
        minute, second = divmod(int(part["start"]), 60)
        lines.append(f"[{minute:02d}:{second:02d}] {part['voice']} · {part['label']}\n{part['text']}")
    return exports.download(SummaryCreate(title=row.title, content="\n\n".join(lines)), format)


@router.get("/audio/{recording_id}/track/{track}")
def stream(recording_id: int, track: int, user: CurrentUser, db: Database,
           request: Request, download: bool = False):
    row = access(recording_id, user, db)
    where = [AudioTrack.recording_id == row.id, AudioTrack.track == track]
    size = db.scalar(select(func.length(AudioTrack.mp3)).where(*where))
    if not size:
        raise HTTPException(404, "Track unavailable.")
    headers = {"Accept-Ranges":"bytes", "X-Content-Type-Options":"nosniff"}
    if download:
        title = re.sub(r"[^\w .-]", "_", row.title).strip(". ") or "audio"
        name = quote(title + (f"-{track}" if track else "") + ".mp3", safe="")
        headers["Content-Disposition"] = "attachment; filename*=UTF-8''" + name
    start, end = 0, size-1
    partial = request.headers.get("range")
    if partial:
        match = re.fullmatch(r"bytes=(\d{0,12})-(\d{0,12})", partial)
        invalid = Response(status_code=416, headers={"Content-Range":f"bytes */{size}"})
        if not match or not (match[1] or match[2]):
            return invalid
        if not match[1]:
            start = max(0, size-int(match[2]))
        else:
            start = int(match[1])
            if match[2]:
                end = min(end, int(match[2]))
        if start > end:
            return invalid
        headers["Content-Range"] = f"bytes {start}-{end}/{size}"
    content = db.scalar(select(func.substr(AudioTrack.mp3, start+1, end-start+1)).where(*where))
    return Response(content, media_type="audio/mpeg", headers=headers, status_code=206 if partial else 200)
