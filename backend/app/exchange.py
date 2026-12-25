"""Explicit, manual knowledge packs. No directory of users or documents is exposed."""

import json
import re
import unicodedata
from hashlib import sha256
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Response
from pydantic import Field, StrictBool, StringConstraints, ValidationError
from sqlalchemy import select

from .auth import CurrentUser
from .database import Database
from .extractive import keywords
from .models import ExchangeRole, KnowledgePack, Passage, Source, WithdrawnPack
from .notebooks import owned_book
from .repair import normalize
from .schemas import Input

router = APIRouter(prefix="/api/exchange", tags=["Offline Knowledge Exchange"])
Label = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=90)]
LIMIT = 65536


class Pack(Input):
    format: Literal["nukta-1"]
    token: str = Field(pattern="^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$")
    kind: Literal["concept", "notes"]
    title: Label
    subject: Label
    community: Label
    alias: str = Field(pattern="^[a-zA-Z][a-zA-Z_-]{1,31}$")
    reference: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=250)]
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=12, max_length=32000)]


class Approval(Input):
    pack: Pack
    digest: str = Field(min_length=64, max_length=64)
    rights: StrictBool
    consent: StrictBool


class File(Input):
    raw: str = Field(min_length=1, max_length=LIMIT)
    notebook_id: int


class Decision(File):
    digest: str = Field(min_length=64, max_length=64)
    action: Literal["accepted", "rejected"]
    acknowledge: StrictBool


class Review(Input):
    action: Literal["helpful", "report", "clear", "verified", "blocked", "unverified"]


FLAGS = {
    "Email address": r"@",
    "Phone or long identifier": r"(?<!\w)\+?\d(?:[ ().-]*\d){7,}",
    "Student or account ID": r"\b(?:roll|registration|matric|student|employee|user|account|cnic)[ _-]*(?:no|id|number)\b|\b(?:fa|sp|su)\d{2}[-/]\w+[-/]\d+",
    "Possible personal details": r"\b(?:full name|name\s*[:=]|submitted by|prepared by|my name is|date of birth|home address|postcode|passport|student name|author\s*:|address\s*:|emergency contact)",
    "Confidential or sensitive information": r"\b(?:confidential|restricted|do not share|private key|password|api[ _-]?key|patient|medical record|secret token|internal only)\b",
    "Private metadata or path": r"(?:[a-z]:[\\/]|/users/|/home/|file:|\\\\|exif|gps coordinates|created by|last modified by|\.docx?\b|\.pdf\b|\.pptx?\b|\.txt\b)",
    "Active content or network link": r"(?:(?:https?|javascript|data):|www\.|<\s*/?\s*[a-z][^<>]*>|!\[[^\[\]]*\]\()",
}


def encode(pack):
    raw = json.dumps(pack.model_dump(), ensure_ascii=False, sort_keys=True, indent=2)
    try:
        encoded = raw.encode()
    except UnicodeError:
        raise HTTPException(422, "Use valid Unicode text.") from None
    if len(encoded) > LIMIT:
        raise HTTPException(413, "Reduce the pack to 64 KiB.")
    return raw, sha256(encoded).hexdigest()


def scan(pack, user):
    fields = pack.model_dump(exclude={"format", "kind", "token"})
    value = unicodedata.normalize("NFKC", "\n".join(fields.values()))
    flags = [label for label, pattern in FLAGS.items() if re.search(pattern, value, re.I)]
    if any(unicodedata.category(ch) in {"Cc","Cf","Cs"} and ch != "\n" for ch in value):
        flags.append("Hidden characters")
    if any("\n" in v for k,v in fields.items() if k != "text"):
        flags.append("Multiline label")
    if user.name and len(user.name.strip()) > 2 and user.name.casefold() in value.casefold():
        flags.append("Account name")
    if pack.kind == "concept" and len(pack.text) > 3000:
        flags.append("Select a shorter concept or explicitly approve complete notes")
    possible_name = bool(re.search(r"\b[A-Z][a-z]{1,} [A-Z][a-z]{1,}\b", value))
    return flags, possible_name


def distinct(pairs):
    result = dict(pairs)
    if len(pairs) != len(result):
        raise ValueError("Duplicate property")
    return result


def decode(raw):
    try:
        if len(raw.encode()) > LIMIT:
            raise HTTPException(413, "The maximum pack size is 64 KiB.")
        return Pack.model_validate(json.loads(raw, object_pairs_hook=distinct), strict=True)
    except (ValueError, ValidationError, RecursionError, UnicodeError):
        raise HTTPException(422, "Invalid Nukta pack. Choose an unmodified version 1 JSON file.") from None


def owned(item_id, user, db):
    item = db.scalar(select(KnowledgePack).filter_by(id=item_id, user_id=user.id))
    if not item:
        raise HTTPException(404, "Pack unavailable.")
    return item


def status(db, digest):
    teacher = select(ExchangeRole.user_id)
    votes = db.execute(select(KnowledgePack.feedback, KnowledgePack.verdict,
                              KnowledgePack.user_id.in_(teacher)).where(
        KnowledgePack.digest == digest, KnowledgePack.state == "accepted"
    )).all()
    verdicts = {v for _, v, trusted in votes if trusted}
    return dict(helpful=sum(f == "helpful" for f, _, _ in votes),
                reports=sum(f == "report" for f, _, _ in votes),
                verified="verified" in verdicts and "blocked" not in verdicts,
                blocked="blocked" in verdicts, withdrawn=db.get(WithdrawnPack, digest) is not None)


def check_active(db, digest):
    stats = status(db, digest)
    if stats["blocked"] or stats["withdrawn"]:
        raise HTTPException(410, "This exact pack was withdrawn or blocked on this installation.")
    return stats


def quality(pack):
    words = len(pack.text.split())
    sentences = re.split(r"(?<=[.!?])\s+", pack.text)
    return dict(words=words, sentences=len(sentences), longest=max(len(s.split()) for s in sentences),
                example=bool(re.search(r"\b(example|for instance|such as|e\.g\.)", pack.text, re.I)),
                mentions=normalize(pack.title) in normalize(pack.text))


@router.post("/preview")
def preview(pack: Pack, user: CurrentUser):
    raw, digest = encode(pack)
    flags, possible_name = scan(pack, user)
    return dict(raw=raw, digest=digest, flags=flags, possible_name=possible_name, quality=quality(pack))


@router.post("/approve", status_code=201)
def approve(data: Approval, user: CurrentUser, db: Database):
    result = preview(data.pack, user)
    if not data.rights or not data.consent:
        raise HTTPException(422, "Confirm permission and consent to this exact material.")
    if result["flags"] or result["digest"] != data.digest:
        raise HTTPException(409, "Remove flagged material and review the current preview.")
    db.connection().exec_driver_sql("BEGIN IMMEDIATE")
    check_active(db, data.digest)
    if db.scalar(select(KnowledgePack.id).filter_by(digest=data.digest)):
        raise HTTPException(409, "This pack already has a local record.")
    item = KnowledgePack(user_id=user.id, state="approved", digest=data.digest,
                         payload=data.pack.model_dump())
    db.add(item)
    db.commit()
    return dict(id=item.id)


@router.get("/{item_id}/download")
def download(item_id: int, user: CurrentUser, db: Database):
    item = owned(item_id, user, db)
    if item.state != "approved":
        raise HTTPException(403, "Only your active approved contributions can be exported.")
    check_active(db, item.digest)
    pack = Pack.model_validate(item.payload)
    raw, digest = encode(pack)
    if digest != item.digest or scan(pack, user)[0]:
        raise HTTPException(409, "Prepare and approve a fresh preview.")
    return Response(raw, media_type="application/json", headers={
        "Content-Disposition":'attachment; filename="nukta-pack.json"',
        "X-Content-Type-Options":"nosniff", "Content-Security-Policy":"default-src 'none'; sandbox",
    })


def compare(db, book, pack):
    topics = set(keywords(pack.title + " " + pack.subject + " " + pack.text))
    local, exact, mentions, local_match = set(), False, False, ""
    rows = db.scalars(select(Passage.text).join(Source).where(
        Source.notebook_id == book.id, ~Source.ocr | Source.corrected
    ).order_by(Passage.id).limit(301)).all()
    target = normalize(pack.title)
    normalized = normalize(pack.text)
    for passage in rows[:300]:
        text = normalize(passage)
        local.update(keywords(passage))
        exact |= normalized in text
        mentions |= target in text
        if not local_match and target in text:
            local_match = passage
    existing = db.scalars(select(KnowledgePack).filter_by(notebook_id=book.id, state="accepted")).all()
    for item in existing:
        stats = status(db, item.digest)
        if stats["withdrawn"] or stats["blocked"]:
            continue
        other = item.payload
        exact |= normalize(other["text"]) == normalized
        mentions |= normalize(other["title"]) == target
        if not local_match and normalize(other["title"]) == target:
            local_match = other["text"]
    return dict(overlap=sorted(local & topics)[:10], duplicate=exact,
                conflict=mentions and not exact, limited=len(rows)>300, local_match=local_match)


@router.post("/inspect")
def inspect_pack(data: File, user: CurrentUser, db: Database):
    book = owned_book(data.notebook_id, user, db)
    pack = decode(data.raw)
    raw, digest = encode(pack)
    flags, possible = scan(pack, user)
    if flags:
        raise HTTPException(422, "Unsafe pack. " + ", ".join(flags))
    if raw != data.raw:
        raise HTTPException(422, "The format changed. Use the original exported file.")
    stats = check_active(db, digest)
    if db.scalar(select(KnowledgePack.id).filter_by(user_id=user.id, digest=digest)):
        raise HTTPException(409, "Already in your history. Remove the previous record to review it again.")
    return dict(pack=pack, digest=digest, possible_name=possible, quality=quality(pack),
                **stats, **compare(db, book, pack))


@router.post("/decide", status_code=201)
def decide(data: Decision, user: CurrentUser, db: Database):
    db.connection().exec_driver_sql("BEGIN IMMEDIATE")
    result = inspect_pack(data, user, db)
    if data.digest != result["digest"] or not data.acknowledge:
        raise HTTPException(409, "Review the exact file before deciding.")
    accepted = data.action == "accepted"
    if accepted and result["duplicate"]:
        raise HTTPException(409, "This material already appears in your notebook.")
    item = KnowledgePack(user_id=user.id, notebook_id=data.notebook_id,
                         state=data.action, digest=data.digest,
                         payload=result["pack"].model_dump() if accepted else {})
    db.add(item)
    db.commit()
    return dict(id=item.id)


@router.get("")
def history(user: CurrentUser, db: Database):
    records, points = [], 0
    items = db.scalars(select(KnowledgePack).filter_by(user_id=user.id)
                       .order_by(KnowledgePack.id.desc())).all()
    for item in items:
        stats = status(db, item.digest)
        hidden = stats["withdrawn"] or stats["blocked"]
        if item.state == "approved" and not hidden:
            points += stats["helpful"]
        records.append(dict(id=item.id, notebook_id=item.notebook_id, state=item.state,
                            feedback=item.feedback, verdict=item.verdict, created=item.created_at,
                            pack=item.payload if not hidden and item.state!="rejected" else None, **stats))
    return dict(items=records, points=points, teacher=db.get(ExchangeRole, user.id) is not None)


@router.post("/{item_id}/review", status_code=204)
def review(item_id: int, data: Review, user: CurrentUser, db: Database):
    db.connection().exec_driver_sql("BEGIN IMMEDIATE")
    item = owned(item_id, user, db)
    if item.state != "accepted":
        raise HTTPException(403, "Only imported supplements can be reviewed.")
    if data.action in {"verified", "blocked", "unverified"}:
        if not db.get(ExchangeRole, user.id):
            raise HTTPException(403, "Local teacher permission required.")
        item.verdict = "" if data.action == "unverified" else data.action
    else:
        if data.action != "clear":
            check_active(db, item.digest)
        item.feedback = "" if data.action == "clear" else data.action
    db.commit()


@router.post("/{item_id}/revoke", status_code=204)
def revoke(item_id: int, user: CurrentUser, db: Database):
    db.connection().exec_driver_sql("BEGIN IMMEDIATE")
    item = owned(item_id, user, db)
    if item.state != "approved":
        raise HTTPException(403, "Only active contributions can be revoked.")
    db.add(WithdrawnPack(digest=item.digest))
    item.state = "revoked"
    item.payload = {}
    db.commit()


@router.delete("/{item_id}", status_code=204)
def remove(item_id: int, user: CurrentUser, db: Database):
    db.connection().exec_driver_sql("BEGIN IMMEDIATE")
    item = owned(item_id, user, db)
    if item.state == "approved":
        db.add(WithdrawnPack(digest=item.digest))
    db.delete(item)
    db.commit()
