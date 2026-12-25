"""Transient teaching example. No queries over a learner's material or profile."""

from types import SimpleNamespace
from typing import Literal

from fastapi import APIRouter, HTTPException, Request

from .adaptive import Experiment, Signal, compare
from .auth import CurrentUser
from .documents import _plain_text, clean_text
from .extractive import rank, sentence_scores
from .learning import summarize as estimate
from .questions import graded_answer
from .repair import Review, normalize, review
from .retrieval import Candidate, retrieve, vectorize
from .schemas import Input, SummarizeRequest
from .summarizer import _sentences, _size, chunk_text, heavy_slot, summarize

router = APIRouter(prefix="/api/demo", tags=["How Nukta Works"])
LESSON = (
    "Regression   predicts numerical outcomes from measured features.\r\n"
    "Classification predicts discrete labels from measured features.\r\n"
    "Training data is used to fit model parameters.\r\n"
    "Validation data guides model selection before final evaluation.\r\n"
    "Test data estimates performance on previously unseen examples.\r\n"
    "Data leakage occurs when training uses information unavailable at prediction time.\r\n"
    "Repeatedly choosing parameters with test data can bias the final estimate."
)
TOPIC = "Validation data"


class Scenario(Input):
    profile: Literal["review", "secure"] = "review"
    budget: Literal[15, 30, 45] = 30


def trace(data, settings):
    raw = LESSON.encode("utf-8")
    decoded = _plain_text(raw)
    cleaned = clean_text(decoded)
    lines = list(_sentences(cleaned))
    chunks = chunk_text(lines)
    scores = sentence_scores(lines)
    order = rank(lines)
    vectors = [vectorize(s) for s in lines]
    corpus = [Candidate(i, 1, vectors[i-1], s, f"Line {i}", "example.txt")
              for i,s in enumerate(lines,1)]
    query = "Which data guides model selection?"
    hits = retrieve(corpus, query)
    summary = summarize(SummarizeRequest(text=cleaned, length="short"),
                        settings.model_copy(update={"ollama_enabled":False}))
    reviewed = review(Review(text=cleaned, original=summary.summary, budget=65,
                             topics=["Regression", TOPIC, "Data leakage", "Gradient clipping"]))
    answers = [TOPIC]*3 if data.profile=="secure" else ["Test data","Training data","Test data"]
    simulated = [SimpleNamespace(topic=TOPIC, submitted=0, seconds=0, question_key=str(i%2),
                                 correct=graded_answer(dict(kind="short",expected=TOPIC), answer))
                 for i,answer in enumerate(answers)]
    result = estimate(simulated,0)[normalize(TOPIC)]
    profile = Experiment(text=cleaned, minutes=data.budget/60, speed=60, signals=[
        Signal(topic=TOPIC, syllabus=1, weakness=round(1-result["score"],3)),
        Signal(topic="Data leakage", syllabus=0.8, weakness=0.4),
        Signal(topic="Test data", syllabus=0.5, weakness=0.3),
    ])
    comparison = compare(profile)
    priority = next(p for p in comparison["priorities"] if p["topic"] == TOPIC)
    return dict(filename="example.txt", bytes=len(raw), decoded=decoded, cleaned=cleaned,
                lines=lines, units=[_size(s) for s in lines], chunks=[len(c) for c in chunks],
                scores=[round(s,4) for s in scores], order=[i+1 for i in order], vectors=vectors,
                query=query, hits=hits, summary=summary, coverage=reviewed["concepts"][:4],
                additions=reviewed["items"], answers=answers, expected=TOPIC, assessment=result,
                priority=priority, algorithm=comparison["algorithm"], budget=comparison["budget"],
                baseline=comparison["baseline"], adaptive=comparison["adaptive"])


@router.post("")
def demonstration(data: Scenario, request: Request, _user: CurrentUser):
    if not heavy_slot.acquire(timeout=1):
        raise HTTPException(409, "Another local task is running. Try the example again shortly.")
    try:
        return trace(data, request.app.state.settings)
    finally:
        heavy_slot.release()
