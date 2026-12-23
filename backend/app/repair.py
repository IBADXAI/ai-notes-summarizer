"""Explainable, extractive coverage analysis and budgeted repairs."""

import re
from dataclasses import dataclass
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException
from pydantic import Field, StringConstraints

from .auth import CurrentUser
from .extractive import SUBJECT, WORD, keywords, rank
from .schemas import Content, Input
from .summarizer import OUTCOME, heavy_slot

router = APIRouter(prefix="/api/summarize", tags=["Source coverage"])
Topic = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
FORMULA = re.compile(r"[A-Za-z]\w*(?:\([^)]{1,40}\))?\s*=\s*[-+\w(√∑]")
SPLIT = re.compile(r"(?<=[.!?。！？])\s+")


class Review(Input):
    text: str = Field(min_length=1, max_length=2_000_000)
    original: Content
    topics: list[Topic] = Field(default_factory=list, max_length=40)
    restore: list[Topic] | None = Field(default=None, max_length=80)
    budget: int = Field(ge=1, le=10000)
    mode: Literal["repair", "definitions", "formulas", "topic", "chapters", "executive", "exam"] = "repair"


@dataclass(frozen=True)
class Sentence:
    text: str
    line: int
    section: str
    subject: str


def segment(text: str) -> list[Sentence]:
    sentences = []
    section = "Opening"
    for line, raw in enumerate(text.split("\n"), 1):
        raw = raw.strip()
        if not raw:
            continue
        if raw.startswith("#") or (len(raw.split()) < 7 and raw[-1] not in ".!?:?" and not FORMULA.search(raw)):
            section = raw.lstrip("# ")[:100]
        for part in SPLIT.split(raw):
            if len(part) > 1800:
                raise HTTPException(422, "Split passages longer than 1800 characters before review.")
            if not part:
                continue
            match = SUBJECT.match(part)
            sentences.append(Sentence(part, line, section, match[1] if match else ""))
            if len(sentences) > 15000:
                raise HTTPException(413, "Choose fewer sources to review.")
    return sentences


def normalize(text: str) -> str:
    return " " + " ".join(WORD.findall(text.casefold())) + " "


def evidence(sentence: Sentence) -> dict:
    return {"quote": sentence.text, "line": sentence.line, "section": sentence.section}


def coverage(sentences: list[Sentence], original: str, topics: list[str]) -> list[dict]:
    outline = list(dict.fromkeys(topics))
    seen = {t.casefold() for t in outline}
    for sentence in sentences:
        term = sentence.subject
        if term and len(term) <= 100 and keywords(term) and term.casefold() not in seen:
            seen.add(term.casefold())
            outline.append(term)
            if len(outline) >= len(topics) + 15:
                break
    prose = normalize(original)
    source = [(s, normalize(s.text)) for s in sentences]
    report = []
    for topic in outline:
        term = normalize(topic)
        tokens = set(keywords(topic))
        matches = [s for s, line in source if term in line and len(line) > len(term)]
        definition = next((s for s in matches if s.subject.casefold() == topic.casefold()), None)
        supporting = definition or next(iter(matches), None)
        if not tokens:
            state, reason = "Uncertain", "The label has no distinctive search terms."
        elif not supporting:
            if any(term in line or all(" " + w + " " in line for w in tokens) for _, line in source):
                state, reason = "Uncertain", "A heading or scattered words do not establish this concept."
            else:
                state, reason = "Missing from supplied material", "No matching phrase in the selected text."
        elif normalize(supporting.text) in prose:
            state, reason = "Adequately covered", "The summary contains the supporting sentence."
        elif term in prose or (len(tokens) > 1 and any(" " + w + " " in prose for w in tokens)):
            state, reason = "Partially covered", "Related wording appears, but the supporting sentence is absent."
        else:
            state, reason = "Omitted from summary", "Source evidence exists and the summary omits this term."
        report.append({"topic": topic, "state": state, "reason": reason,
                       "evidence": evidence(supporting) if supporting and state != "Uncertain" else None})
    return report


def prose_words(original):
    return len(re.sub(r"^(?:## [^\n]*|- )", "", original, flags=re.M).split())


def review(data: Review):
    sentences = segment(data.text)
    if not sentences:
        raise HTTPException(422, "No bounded, readable sentences to review.")
    report = coverage(sentences, data.original, data.topics)
    original_count = prose_words(data.original)
    remaining = data.budget - (original_count if data.mode == "repair" else 0)
    if remaining < 0:
        raise HTTPException(422, f"Allow at least {original_count} words to keep the original.")
    if data.mode == "repair":
        eligible = {r["topic"]: r["evidence"] for r in report if r["state"] in (
            "Partially covered", "Omitted from summary"
        )}
        order = list(eligible) if data.restore is None else data.restore
        candidates = [eligible[topic] for topic in order if topic in eligible]
    else:
        order = rank([s.text for s in sentences], " ".join(data.topics))
        ranked = [sentences[i] for i in order]
        if data.mode == "definitions":
            ranked = [s for s in ranked if s.subject]
        elif data.mode == "formulas":
            ranked = [s for s in ranked if FORMULA.search(s.text)]
        elif data.mode == "topic":
            ranked = [s for s in ranked if any(normalize(t) in normalize(s.text) for t in data.topics)]
        elif data.mode == "chapters":
            ranked = list({s.section: s for s in reversed(ranked)}.values())
            ranked.sort(key=lambda s: s.line)
        elif data.mode == "executive":
            ranked.sort(key=lambda s: not OUTCOME.search(s.text))
            ranked = ranked[:5]
        elif data.mode == "exam":
            ranked.sort(key=lambda s: (not any(normalize(t) in normalize(s.text) for t in data.topics),
                                       not (s.subject or FORMULA.search(s.text))))
        candidates = [evidence(s) for s in ranked if len(s.text.split()) >= 3 or FORMULA.search(s.text)]
    chosen, seen = [], set()
    for item in candidates:
        quote = item["quote"]
        size = len(quote.split())
        if quote in seen or size > remaining:
            continue
        chosen.append(item)
        seen.add(quote)
        remaining -= size
        if remaining == 0 or len(chosen) >= 100:
            break
    return {"concepts": report, "items": chosen, "original_words": original_count,
            "words": data.budget - remaining}


@router.post("/review")
def analyze(data: Review, _user: CurrentUser):
    if not heavy_slot.acquire(timeout=2):
        raise HTTPException(409, "Another local task is active. Retry shortly.")
    try:
        return review(data)
    finally:
        heavy_slot.release()
