"""Consented summary jobs, with one worker per local database."""

import os
from contextlib import contextmanager
from datetime import datetime, timedelta
from pathlib import Path
from threading import Event, Thread
from typing import Annotated, Literal
from uuid import uuid4

from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import Engine, delete, func, select, update
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from . import summarizer
from .auth import CurrentUser
from .config import Settings
from .database import Database
from .models import SummaryJob as Job, utc_now
from .schemas import GeneratedSummary, Input, SummarizeRequest

router = APIRouter(prefix="/api/jobs", tags=["Summary queue"])
ACTIVE = ("queued", "processing")
RETRYABLE = ("cancelled", "interrupted", "failed")


class Submission(Input):
    retain_source: Literal[True]
    source: SummarizeRequest
    filename: str | None = Field(default=None, min_length=1, max_length=255)
    file_size: int | None = Field(default=None, ge=0, le=10 * 1024 * 1024)


class Status(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    title: str
    state: str
    attempt: int
    error: str | None
    created_at: datetime


class Detail(Status):
    submission: Submission
    result: GeneratedSummary | None


def owned(db: Session, owner: int, job_id: str) -> Job:
    job = db.scalar(select(Job).filter_by(user_id=owner, id=job_id))
    if not job:
        raise HTTPException(404, "Job not found.")
    return job


@router.get("")
def listing(
    user: CurrentUser, db: Database, request: Request,
    offset: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=50)] = 10,
):
    rows = db.scalars(
        select(Job).filter_by(user_id=user.id)
        .order_by(Job.created_at.desc(), Job.id.desc()).offset(offset).limit(limit + 1)
    ).all()
    return {
        "items": [Status.model_validate(row) for row in rows[:limit]],
        "more": len(rows) > limit,
        "retention_hours": request.app.state.settings.job_retention_hours,
    }


@router.post("", status_code=202, response_model=Status)
def submit(data: Submission, request: Request, user: CurrentUser, db: Database):
    if not data.source.text.strip():
        raise HTTPException(422, "Select a readable source.")
    db.connection().exec_driver_sql("BEGIN IMMEDIATE")
    count = db.scalar(select(func.count()).select_from(Job).filter_by(user_id=user.id))
    if count >= 30:
        raise HTTPException(409, "Remove an old job before adding more. The limit is 30.")
    job = Job(
        id=uuid4().hex, user_id=user.id, title=data.source.title.strip() or "Pasted notes",
        payload=data.model_dump(),
    )
    db.add(job)
    db.commit()
    request.app.state.queue.wake.set()
    return job


@router.get("/{job_id}")
def detail(job_id: str, user: CurrentUser, db: Database) -> Detail:
    job = owned(db, user.id, job_id)
    return Detail(**Status.model_validate(job).model_dump(), submission=job.payload, result=job.result)


@router.post("/{job_id}/{action}", response_model=Status)
def transition(
    job_id: str, action: Literal["cancel", "retry"], request: Request, user: CurrentUser,
    db: Database,
):
    job = owned(db, user.id, job_id)
    cancel = action == "cancel"
    changed = db.execute(
        update(Job).filter_by(id=job_id, user_id=user.id, attempt=job.attempt)
        .where(Job.state.in_(ACTIVE if cancel else RETRYABLE))
        .values(state="cancelled" if cancel else "queued", error=None,
                attempt=job.attempt if cancel else job.attempt + 1)
    )
    if not changed.rowcount:
        raise HTTPException(409, "Job state changed. Refresh the queue.")
    db.commit()
    db.refresh(job)
    request.app.state.queue.wake.set()
    return job


@router.delete("/{job_id}", status_code=204)
def remove(job_id: str, user: CurrentUser, db: Database):
    owned(db, user.id, job_id)
    changed = db.execute(delete(Job).filter_by(user_id=user.id, id=job_id)
                         .where(Job.state.not_in(ACTIVE)))
    if not changed.rowcount:
        raise HTTPException(409, "Cancel this job before removing it.")
    db.commit()


class Worker:
    def __init__(self, engine: Engine, settings: Settings):
        self.engine = engine
        self.settings = settings
        self.wake = Event()
        self.stop = Event()
        self.thread = Thread(target=self.run, name="nukta-summaries", daemon=True)

    def cleanup(self, startup=False):
        cutoff = utc_now() - timedelta(hours=self.settings.job_retention_hours)
        with Session(self.engine) as db, db.begin():
            if startup:
                db.execute(update(Job).where(Job.state.in_(ACTIVE)).values(
                    state="interrupted", updated_at=Job.updated_at))
            db.execute(delete(Job).where(Job.updated_at < cutoff, Job.state.not_in(ACTIVE)))

    def run(self):
        while not self.stop.is_set():
            self.wake.clear()
            try:
                self.cleanup()
                while not self.stop.is_set() and self.process_one():
                    continue
            except SQLAlchemyError:
                # Retry database maintenance without logging a job or query parameters.
                if self.stop.wait(2):
                    break
                continue
            self.wake.wait(60)

    def process_one(self) -> bool:
        with Session(self.engine) as db:
            row = db.execute(select(Job.id, Job.attempt).filter_by(state="queued")
                             .order_by(Job.created_at, Job.id).limit(1)).first()
        if not row:
            return False
        job_id, attempt = row
        running = (Job.id == job_id, Job.attempt == attempt, Job.state == "processing")

        def checkpoint():
            if self.stop.is_set():
                raise InterruptedError
            with Session(self.engine) as db:
                if not db.scalar(select(Job.id).where(*running)):
                    raise InterruptedError

        with summarizer.heavy_slot:
            if self.stop.is_set():
                return False
            with Session(self.engine) as db, db.begin():
                claim = db.execute(update(Job).filter_by(id=job_id, state="queued", attempt=attempt)
                                   .values(state="processing"))
                if not claim.rowcount:
                    return True
                payload = db.scalar(select(Job.payload).where(*running))
            try:
                source = Submission.model_validate(payload).source
                result = summarizer.summarize(source, self.settings, checkpoint)
                checkpoint()
                changes = dict(state="completed", result=result.model_dump())
            except InterruptedError:
                changes = dict(state="interrupted")
            except Exception:
                changes = dict(state="failed", error="Could not process this source. Check the text or retry.")
            with Session(self.engine) as db, db.begin():
                # A late result must never overwrite cancellation or a newer retry.
                db.execute(update(Job).where(*running).values(**changes))
        return True


@contextmanager
def running_queue(engine: Engine, settings: Settings):
    # Hold an OS lock for the process lifetime. Never interrupt another live worker's jobs.
    with Path(str(engine.url.database) + ".worker.lock").open("a+b") as lock:
        try:
            if os.name == "nt":
                import msvcrt
                lock.seek(0)
                msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                import fcntl
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError:
            raise RuntimeError("Another Nukta server is using this database.") from None
        worker = Worker(engine, settings)
        worker.cleanup(startup=True)
        worker.thread.start()
        try:
            yield worker
        finally:
            worker.stop.set()
            worker.wake.set()
            worker.thread.join()
