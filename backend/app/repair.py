"""Sentence segmentation and evidence for adaptive summarization and quizzes."""
import re
from dataclasses import dataclass
from typing import Annotated

from fastapi import HTTPException
from pydantic import StringConstraints

from .extractive import SUBJECT, WORD, keywords

Topic = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
FORMULA = re.compile(r"[A-Za-z]\w*(?:\([^)]{1,40}\))?\s*=\s*[-+\w(√∑]")
SPLIT = re.compile(r"(?<=[.!?。！？])\s+")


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
