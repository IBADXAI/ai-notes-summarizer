"""Private notebook quizzes with server-side keys and resumable practice sessions."""

from time import time
from typing import Literal
from uuid import uuid4

from fastapi import APIRouter, HTTPException
from pydantic import Field
from sqlalchemy import delete, select

from .adaptive import readable
from .database import Database
from .repair import coverage
from .models import Attempt, QuizRun
from .notebooks import Book, Selection, combine
from .questions import graded_answer, select_questions
from .schemas import Input

router = APIRouter(prefix="/api/notebooks/{book_id}/learn", tags=["Assessments"])


class Practice(Selection):
    retain: Literal[True]
    limit: int = Field(default=5, ge=1, le=10)


class Step(Input):
    token: str = Field(min_length=32, max_length=32)
    index: int = Field(ge=0, le=39)


class Answer(Step):
    answer: str = Field(min_length=1, max_length=250)
    confidence: int | None = Field(default=None, ge=1, le=5)


def public(run):
    index = len(run.results)
    item = run.questions[index]
    remaining = max(0, run.deadline - time()) if run.deadline else None
    return dict(token=run.token, index=index, total=len(run.questions), remaining=remaining,
                delayed=run.delayed, prompt=item["prompt"], options=item["options"], kind=item["kind"])


def history_row(a):
    return dict(topic=a.topic, correct=a.correct, confidence=a.confidence,
                seconds=a.seconds, submitted=a.submitted, **a.details)


@router.get("")
def learning(book: Book, db: Database):
    run = db.get(QuizRun, book.id)
    recent = db.scalars(select(Attempt).where(Attempt.notebook_id == book.id)
                        .order_by(Attempt.id.desc()).limit(50))
    return dict(active=public(run) if run else None, recent=[history_row(a) for a in recent])


@router.post("/practice")
def practice(data: Practice, book: Book, db: Database):
    db.connection().exec_driver_sql("BEGIN IMMEDIATE")
    if db.get(QuizRun, book.id):
        raise HTTPException(409, "A quiz is already in progress. Resume or cancel it first.")
    raw = combine(data, book, db)
    if len(raw["text"]) > 500_000:
        raise HTTPException(413, "Select fewer documents for a quiz.")
    topics = coverage(readable(raw["text"]), "", [])
    recent = db.scalars(select(Attempt.question_key).filter_by(notebook_id=book.id)
                        .order_by(Attempt.id.desc()).limit(100))
    questions = select_questions(raw, topics, data.limit, set(recent))
    if not questions:
        raise HTTPException(422, "Choose notes that define at least two distinct study concepts.")
    now = time()
    run = QuizRun(notebook_id=book.id, token=uuid4().hex, questions=questions, results=[],
                  source_ids=data.ids, delayed=True, asked_at=now, deadline=None)
    db.add(run)
    db.commit()
    return public(run)


def current(book, db, step):
    db.connection().exec_driver_sql("BEGIN IMMEDIATE")
    run = db.get(QuizRun, book.id)
    if not run or run.token != step.token or len(run.results) != step.index:
        raise HTTPException(409, "This question has changed. Reload the current session.")
    return run


def feedback(question, result):
    options = [
        {"term": d["term"], "quote": d["quote"], "label": d["label"]}
        for d in question["distractors"]
    ]
    return dict(**result, topic=question["topic"], expected=question["expected"],
                quote=question["quote"], label=question["label"], prompt=question["prompt"],
                kind=question["kind"], difficulty=question["difficulty"], alternatives=options)


def complete(db, run, expired):
    rows = []
    completed = int(time())
    for q, result in zip(run.questions, run.results):
        details = {k: q[k] for k in ("prompt", "expected", "kind", "difficulty", "label", "quote")}
        details["related"] = [d["source_id"] for d in q["distractors"]]
        details.update(session=run.token, completed=completed, expired=expired)
        db.add(Attempt(notebook_id=run.notebook_id, source_id=q["source_id"], topic=q["topic"],
                       question_key=q["key"], details=details, **result))
        rows.append(feedback(q, result))
    db.delete(run)
    db.commit()
    return dict(active=None, results=rows, total=len(run.questions), expired=expired)


@router.post("/answer")
def answer(data: Answer, book: Book, db: Database):
    run = current(book, db, data)
    now = time()
    if run.deadline and now >= run.deadline:
        return complete(db, run, True)
    question = run.questions[data.index]
    if not data.answer.strip() or (question["options"] and data.answer not in question["options"]):
        raise HTTPException(422, "Choose a listed answer or enter your response.")
    result = dict(correct=graded_answer(question, data.answer), confidence=data.confidence,
                  seconds=max(0, round(now - run.asked_at)), submitted=int(now))
    run.results = [*run.results, result]
    run.asked_at = now
    if len(run.results) == len(run.questions):
        return complete(db, run, False)
    db.commit()
    return dict(active=public(run), feedback=None if run.delayed else feedback(question, result))


@router.post("/finish")
def finish(data: Step, book: Book, db: Database):
    run = current(book, db, data)
    return complete(db, run, bool(run.deadline and time() >= run.deadline))


@router.post("/cancel", status_code=204)
def cancel(data: Step, book: Book, db: Database):
    db.delete(current(book, db, data))
    db.commit()


@router.delete("", status_code=204)
def reset(book: Book, db: Database):
    db.execute(delete(QuizRun).where(QuizRun.notebook_id == book.id))
    db.execute(delete(Attempt).where(Attempt.notebook_id == book.id))
    db.commit()
