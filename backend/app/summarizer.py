"""Grounded local summarization with hierarchical, sentence-aware reduction."""

import math
import re
from collections.abc import Callable, Iterator
from threading import Lock

from fastapi import APIRouter, HTTPException, Request

from . import ollama
from .auth import CurrentUser
from .config import Settings
from .documents import clean_text
from .extractive import distinct, key_terms, rank
from .schemas import GeneratedSummary, SummarizeRequest

router = APIRouter(tags=["Summarization"])
heavy_slot = Lock()


def _continue() -> None:
    pass


CHUNK_WORDS = 1200
OVERLAP = 150
LENGTHS = {"short": (3, 0.22), "medium": (6, 0.42), "long": (10, 0.68)}
OUTCOME = re.compile(
    r"\b(results?|effects?|therefore|because|consequently|requires?|must|should|can|"
    r"reduc\w+|increas\w+|prevent\w+|limit\w+|leads? to|depends? on)\b", re.I
)


def _sentences(text: str) -> Iterator[str]:
    for line in re.split(r"(?<=[.!?。！？])\s+|\n+", text):
        line = re.sub(r"^[-*•]\s+", "", line.strip())
        # Also bound punctuation-free transcripts, OCR and unbroken strings.
        words = line.split()
        for i in range(0, len(words), 55):
            part = " ".join(words[i:i + 55])
            for start in range(0, len(part), 500):
                unit = part[start:start + 500].strip()
                if any(c.isalnum() for c in unit):
                    yield unit


def _size(sentence: str) -> int:
    # A byte guard also bounds non-space-delimited languages and long URLs.
    return max(len(sentence.split()), math.ceil(len(sentence.encode()) / 9))


def chunk_text(sentences: list[str], overlap: int = OVERLAP) -> list[list[str]]:
    chunks = []
    sizes = [_size(s) for s in sentences]
    start = 0
    while start < len(sentences):
        end, total = start, 0
        while end < len(sentences) and total + sizes[end] <= CHUNK_WORDS:
            total += sizes[end]
            end += 1
        chunks.append(sentences[start:end])
        if end == len(sentences):
            break
        start, shared = end, 0
        while start and shared + sizes[start - 1] <= overlap:
            start -= 1
            shared += sizes[start]
    return chunks


def _unique(sentences: list[str]) -> list[str]:
    return list(dict.fromkeys(sentences))


def _local_candidates(sentences: list[str], title: str) -> list[str]:
    # Prefilter each chunk with TF-IDF to keep CPU-only inference practical.
    if len(sentences) <= 40 and sum(map(_size, sentences)) <= 440:
        return sentences
    selected, budget = [], 440
    for i in rank(sentences, title):
        size = _size(sentences[i])
        if size <= budget:
            selected.append(i)
            budget -= size
        if len(selected) == 40 or budget == 0:
            break
    return [sentences[i] for i in sorted(selected)]


def _reduce(
    chunks: list[list[str]], title: str, model: Settings | None, checkpoint: Callable
) -> list[str]:
    """Summarize each chunk, then recursively merge bounded, non-overlapping digests."""
    while len(chunks) > 1:
        merged = []
        for chunk in chunks:
            checkpoint()
            lines = _unique(chunk)
            if model:
                lines = _local_candidates(lines, title)
                ids = ollama.digest(model, lines, title)
                order = [n - 1 for n in ids if 1 <= n <= len(lines)]
                if not order:
                    raise ollama.OllamaUnavailable
                if len(set(order)) < 6:
                    order += rank(lines, title)
            else:
                order = rank(lines, title)
            budget = 300
            keep = []
            for i in distinct(lines, order, 10):
                size = _size(lines[i])
                if size <= budget:
                    keep.append(i)
                    budget -= size
            merged.extend(lines[i] for i in sorted(keep))
        chunks = chunk_text(_unique(merged), overlap=0)
    return _unique(chunks[0])


def _format(points: list[str], style: str) -> str:
    if style == "bullet_points":
        return "\n".join("- " + point for point in points)
    sections = ["## Overview\n" + points[0]]
    if len(points) > 1:
        sections.append("## Key details\n" + " ".join(points[1:4]))
    if len(points) > 4:
        sections.append("## Further context\n" + " ".join(points[4:]))
    return "\n\n".join(sections)


def _summarize(
    data: SummarizeRequest, chunks: list[list[str]], word_count: int, model: Settings | None,
    checkpoint: Callable,
) -> GeneratedSummary:
    lines = _reduce(chunks, data.title, model, checkpoint)
    checkpoint()
    if model:
        lines = _local_candidates(lines, data.title)
    cap, fraction = LENGTHS[data.length]
    target = min(cap, math.ceil(len(lines) * fraction))
    ranked = rank(lines, data.title)
    # Only source sentences can become summary prose, even if the model is misled.
    selected, terms, takeaways = [], [], []
    if model:
        result = ollama.synthesize(model, lines, data.title, data.length, data.style, target)
        selected = [n - 1 for n in result.points if 1 <= n <= len(lines)]
        if not selected:
            raise ollama.OllamaUnavailable
        terms = result.terms
        takeaways = [n - 1 for n in result.takeaways if 1 <= n <= len(lines)]

    chosen = distinct(lines, selected + ranked, target)
    if not model:
        chosen.sort()
    points = [lines[i] for i in chosen]
    # Keep the main idea, then favor consequences and new facts over repeating
    # the summary verbatim. Model-selected takeaways still have first priority.
    extra = sorted(ranked, key=lambda i: (i in chosen, not OUTCOME.search(lines[i])))
    important = distinct(lines, takeaways + [chosen[0]] + extra, min(5, max(3, target)))
    return GeneratedSummary(
        summary=_format(points, data.style),
        key_terms=key_terms(lines, terms),
        key_takeaways=[lines[i] for i in important],
        engine_used="ollama" if model else "extractive",
        chunk_count=len(chunks),
        compression_ratio=min(1.0, round(sum(len(p.split()) for p in points) / word_count, 4)),
    )


def summarize(
    data: SummarizeRequest, settings: Settings, checkpoint: Callable = _continue
) -> GeneratedSummary:
    checkpoint()
    text = clean_text(data.text)
    chunks = chunk_text(list(_sentences(text)))
    if not chunks:
        raise HTTPException(422, "Add some readable text to generate a summary.")
    words = len(text.split())
    checkpoint()
    try:
        ollama.check_local_model(settings)
        return _summarize(data, chunks, words, settings, checkpoint)
    except ollama.OllamaUnavailable:
        # Restart from the full input if even a single intermediate call failed.
        return _summarize(data, chunks, words, None, checkpoint)


@router.post("/api/summarize")
def generate_summary(
    data: SummarizeRequest, request: Request, _user: CurrentUser
) -> GeneratedSummary:
    if not heavy_slot.acquire(timeout=2):
        raise HTTPException(409, "Another summary is running. Try again or use the queue.")
    try:
        return summarize(data, request.app.state.settings)
    except MemoryError:
        raise HTTPException(503, "Low memory. Try a smaller selection.") from None
    finally:
        heavy_slot.release()
