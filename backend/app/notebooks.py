"""Private notebook operations. Resolve the owner before parsing or loading passages."""

from hashlib import sha256
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Form, HTTPException, Request, UploadFile
from pydantic import BaseModel, ConfigDict, Field, StringConstraints
from sqlalchemy import delete, func, insert, select
from sqlalchemy.exc import IntegrityError

from .auth import CurrentUser
from .database import Database
from .documents import clean_text
from .ingestion import MAX_CHARS, extract
from .models import Notebook, Passage, Source, utc_now
from .retrieval import vectorize
from .schemas import Input

router = APIRouter(prefix="/api/notebooks", tags=["Private notebooks"])


class BookInput(Input):
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
    subject: str = Field(default="", max_length=100)
    color: Literal["navy", "clay", "green", "ink"] = "navy"
    cover: str = Field(default="", max_length=8)
    pinned: bool = False
    archived: bool = False


class BookOut(BookInput):
    model_config = ConfigDict(from_attributes=True)
    id: int


class FileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    filename: str
    folder: str
    tags: list[str]
    byte_count: int
    word_count: int
    character_count: int
    ocr: bool
    corrected: bool


class Organization(Input):
    ids: list[int] = Field(min_length=1, max_length=100)
    destination: int
    folder: str = Field(max_length=80)
    tags: list[Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=32)]] = Field(max_length=16)


class Correction(Input):
    text: str = Field(min_length=1, max_length=MAX_CHARS)


def owned_book(book_id: int, user: CurrentUser, db: Database) -> Notebook:
    book = db.scalar(select(Notebook).filter_by(id=book_id, user_id=user.id))
    if not book:
        raise HTTPException(404, "Notebook not found.")
    return book


Book = Annotated[Notebook, Depends(owned_book)]


def owned_source(source_id: int, book: Book, db: Database) -> Source:
    source = db.scalar(select(Source).filter_by(id=source_id, notebook_id=book.id))
    if not source:
        raise HTTPException(404, "Source not found.")
    return source


Document = Annotated[Source, Depends(owned_source)]


@router.get("")
def library(user: CurrentUser, db: Database):
    rows = db.execute(
        select(Notebook, func.count(Source.id)).outerjoin(Source)
        .where(Notebook.user_id == user.id).group_by(Notebook.id)
        .order_by(Notebook.pinned.desc(), Notebook.opened_at.desc(), Notebook.id.desc())
    )
    return [{**BookOut.model_validate(book).model_dump(), "count": count,
             "opened_at": book.opened_at} for book, count in rows]


@router.post("", status_code=201, response_model=BookOut)
def create(data: BookInput, user: CurrentUser, db: Database):
    book = Notebook(user_id=user.id, **data.model_dump())
    db.add(book)
    db.commit()
    return book


@router.put("/{book_id}", response_model=BookOut)
def edit(data: BookInput, book: Book, db: Database):
    for key, value in data.model_dump().items():
        setattr(book, key, value)
    db.commit()
    return book


@router.delete("/{book_id}", status_code=204)
def remove(book: Book, db: Database):
    db.delete(book)
    db.commit()


@router.post("/{book_id}/open", status_code=204)
def mark_open(book: Book, db: Database):
    book.opened_at = utc_now()
    db.commit()


@router.get("/{book_id}/sources", response_model=list[FileOut])
def files(book: Book, db: Database):
    return db.scalars(select(Source).filter_by(notebook_id=book.id).order_by(Source.id.desc())).all()


def store_parts(db: Database, source: Source, parts: list[tuple[str, str]]):
    text = "\n".join(value for _, value in parts)
    source.word_count = len(text.split())
    source.character_count = len(text)
    source.fingerprint = sha256(text.encode()).hexdigest()
    try:
        db.flush()
        db.execute(insert(Passage), [
            dict(source_id=source.id, position=i, locator=locator, text=value, vector=vectorize(value))
            for i, (locator, value) in enumerate(parts)
        ])
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "This text is already in the notebook.") from None


@router.post("/{book_id}/sources", status_code=201, response_model=FileOut)
def add_source(
    book: Book, db: Database, request: Request, file: UploadFile, retain: Annotated[bool, Form()],
):
    if not retain:
        raise HTTPException(422, "Consent is required to keep a source.")
    name, size, parts = extract(file, request.app.state.settings)
    source = Source(
        notebook_id=book.id, filename=name, byte_count=size,
        ocr=parts[0][0] == "Image · OCR",
    )
    db.add(source)
    store_parts(db, source, parts)
    return source


@router.get("/{book_id}/sources/{source_id}")
def preview(source: Document, db: Database):
    parts = db.execute(select(Passage.id, Passage.locator, Passage.text)
                       .filter_by(source_id=source.id).order_by(Passage.position))
    return {"source": FileOut.model_validate(source), "parts": parts.mappings().all()}


@router.put("/{book_id}/sources/{source_id}/ocr", response_model=FileOut)
def correct(data: Correction, source: Document, db: Database):
    if not source.ocr:
        raise HTTPException(422, "Only image text can be corrected here.")
    text = clean_text(data.text)
    if not any(c.isalnum() for c in text):
        raise HTTPException(422, "Enter readable text.")
    db.execute(delete(Passage).filter_by(source_id=source.id))
    source.corrected = True
    store_parts(db, source, [("Image · corrected", text[i:i+3000]) for i in range(0, len(text), 3000)])
    return source


def selected(book: Notebook, ids: list[int], db: Database) -> list[Source]:
    rows = db.scalars(select(Source).where(
        Source.notebook_id == book.id, Source.id.in_(ids)
    ).order_by(Source.id)).all()
    if len(rows) != len(ids):
        raise HTTPException(404, "One or more sources are unavailable.")
    return list(rows)


@router.post("/{book_id}/organize", status_code=204)
def organize(data: Organization, user: CurrentUser, book: Book, db: Database):
    target = owned_book(data.destination, user, db)
    for source in selected(book, data.ids, db):
        source.folder = data.folder.strip()
        source.tags = list(dict.fromkeys(data.tags))
        source.notebook_id = target.id
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Destination already contains this text. No files moved.") from None


class Selection(Input):
    ids: list[int] = Field(min_length=1, max_length=100)


@router.post("/{book_id}/remove", status_code=204)
def remove_sources(data: Selection, book: Book, db: Database):
    for source in selected(book, data.ids, db):
        db.delete(source)
    db.commit()


@router.post("/{book_id}/selection")
def combine(data: Selection, book: Book, db: Database):
    sources = selected(book, data.ids, db)
    if sum(s.character_count for s in sources) > MAX_CHARS:
        raise HTTPException(413, "Choose fewer sources to summarize together.")
    parts = db.execute(select(Passage.text, Passage.locator, Source.filename, Source.ocr, Source.corrected,
                             Passage.source_id).join(Source)
                       .where(Source.notebook_id == book.id, Passage.source_id.in_(data.ids))
                       .order_by(Passage.source_id, Passage.position)).all()
    text = "\n".join(p.text for p in parts)
    references = []
    unverified = []
    line = 1
    for part in parts:
        references.append(dict(line=line, label=part.filename + " · " + part.locator, source_id=part.source_id))
        following = line + 1 + part.text.count("\n")
        if part.ocr and not part.corrected:
            unverified.extend(range(line, following))
        line = following
    return {"filename": book.title, "text": text,
            "references": references,
            "unverified_ocr_lines": unverified,
            "word_count": len(text.split()), "character_count": len(text)}
