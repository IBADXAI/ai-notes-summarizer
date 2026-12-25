"""Password-confirmed control of local account data and portable owner-only exports."""
import json
from tempfile import TemporaryFile
from typing import Literal
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile

import bcrypt
from fastapi import APIRouter, HTTPException, Request, Response
from fastapi.responses import StreamingResponse
from pydantic import Field, SecretStr
from sqlalchemy import delete, select
from starlette.background import BackgroundTask

from .auth import CurrentUser, logout, read_claims
from .database import Database
from .exchange import status
from .models import (
    Artifact, Attempt, AudioTrack, CardReview, Conversation, ConversationSource,
    ExamPlan, ExchangeRole, Flashcard, KnowledgePack, Listening, LoginSession,
    MapDecision, Notebook, Passage, QuizRun, Recording, Source, Summary, SummaryJob,
    Turn, User, Viva, WithdrawnPack,
)
from .schemas import Input

router = APIRouter(prefix="/api/privacy", tags=["Privacy"])


class Confirmation(Input):
    password: SecretStr = Field(min_length=1, max_length=72)
    action: Literal["export", "revoke", "sessions", "delete"]
    confirm: Literal[True]


def selections(owner: int):
    books = select(Notebook.id).where(Notebook.user_id == owner)
    sources = select(Source.id).where(Source.notebook_id.in_(books))
    chats = select(Conversation.id).where(Conversation.notebook_id.in_(books))
    cards = select(Flashcard.id).where(Flashcard.notebook_id.in_(books))
    audio = select(Recording.id).where(Recording.notebook_id.in_(books))
    for model in (Summary, Notebook, MapDecision, SummaryJob, KnowledgePack, ExchangeRole):
        yield model, model.user_id == owner
    for model in (Source, Conversation, ExamPlan, QuizRun, Attempt, Flashcard, Viva, Recording, Artifact):
        yield model, model.notebook_id.in_(books)
    yield Passage, Passage.source_id.in_(sources)
    yield ConversationSource, ConversationSource.conversation_id.in_(chats)
    yield Turn, Turn.conversation_id.in_(chats)
    yield CardReview, CardReview.card_id.in_(cards)
    yield Listening, Listening.recording_id.in_(audio)
    yield AudioTrack, AudioTrack.recording_id.in_(audio)


def export_data(user, db):
    # Stream rows into a private temporary archive, holding at most one audio track at a time.
    file = TemporaryFile()
    try:
        with ZipFile(file, "w", compression=ZIP_DEFLATED, compresslevel=2) as archive:
            account = {name: getattr(user, name) for name in ("id", "name", "email", "created_at")}
            archive.writestr("account.json", json.dumps(account, default=str))
            for model, condition in selections(user.id):
                table = model.__table__
                rows = db.execute(select(table).where(condition)).mappings()
                if model is AudioTrack:
                    for row in rows:
                        path = f"audio/{row['recording_id']}-{row['track']}.mp3"
                        archive.writestr(path, row["mp3"], compress_type=ZIP_STORED)
                    continue
                with archive.open(table.name + ".jsonl", "w") as target:
                    for row in rows:
                        record = dict(row)
                        if model is KnowledgePack:
                            flags = status(db, row["digest"])
                            if flags["withdrawn"] or flags["blocked"]:
                                record["payload"] = {}
                        target.write((json.dumps(record, default=str, ensure_ascii=False) + "\n").encode())
        db.rollback()
        file.seek(0)
        return StreamingResponse(
            iter(lambda: file.read(256 * 1024), b""), media_type="application/zip",
            headers={"Content-Disposition": 'attachment; filename="nukta-personal.zip"'},
            background=BackgroundTask(file.close),
        )
    except BaseException:
        file.close()
        raise


@router.post("")
def privacy(data: Confirmation, user: CurrentUser, db: Database, request: Request, response: Response):
    password = data.password.get_secret_value().encode()
    if len(password) > 72 or not bcrypt.checkpw(password, user.password_hash.encode()):
        raise HTTPException(401, "The current password did not match.")
    owner = user.id
    db.connection().exec_driver_sql("BEGIN" if data.action == "export" else "BEGIN IMMEDIATE")
    claims = read_claims(request)
    if not claims or not db.scalar(select(LoginSession.id).filter_by(user_id=owner, id=claims["jti"])):
        raise HTTPException(401, "Please sign in again.")
    if data.action == "export":
        return export_data(user, db)
    if data.action == "sessions":
        db.execute(delete(LoginSession).where(LoginSession.user_id == owner,
                                              LoginSession.id != claims["jti"]))
    else:
        items = db.scalars(select(KnowledgePack).filter_by(user_id=owner, state="approved"))
        for item in items:
            if not db.get(WithdrawnPack, item.digest):
                db.add(WithdrawnPack(digest=item.digest))
            item.state, item.payload = "revoked", {}
        if data.action == "delete":
            # Explicitly clear legacy rows too, including databases predating the CASCADE rules.
            for model in (LoginSession, SummaryJob, KnowledgePack, MapDecision, ExchangeRole, Summary, Notebook):
                db.execute(delete(model).where(model.user_id == owner))
            db.execute(delete(User).where(User.id == owner))
            logout(request, response, db)
            response.status_code = 204
            return response
    db.commit()
    return Response(status_code=204)
