"""Construct extractive audio scripts with a reproducible mapping to notebook passages."""

from collections import defaultdict
from typing import Literal

from fastapi import HTTPException
from pydantic import Field
from sqlalchemy import select

from .extractive import SUBJECT, keywords, rank
from .learning import profile
from .models import Passage
from .notebooks import selected
from .repair import SPLIT, normalize
from .schemas import Input


class Draft(Input):
    ids: list[int] = Field(min_length=1, max_length=12)
    mode: Literal["original", "lecture", "quick", "detailed", "podcast", "viva", "weak", "chapters"]
    minutes: int | None = Field(default=None, ge=1, le=60)


def excerpts(data, sources, db, book):
    weak = []
    if data.mode == "weak":
        stats = profile(db, book.id, data.ids)
        weak = [key for key, item in stats.items()
                if not item["last_correct"] or (item["score"] is not None and item["score"] < .6)]
        if not weak:
            raise HTTPException(422, "No recent errors or weak topics in these lectures.")
    rows = []
    for source in sources:
        if source.ocr and not source.corrected:
            raise HTTPException(422, "Check the image transcription before narrating it.")
        passages = db.scalars(select(Passage).filter_by(source_id=source.id).order_by(Passage.position))
        for part in passages:
            if part.locator.startswith("Code line"):
                raise HTTPException(422, "Choose prose or lecture slides for speech.")
            title = source.filename
            if data.mode == "chapters":
                if " · " in part.locator:
                    title += " · " + part.locator.split(" · ", 1)[1]
                elif part.locator.startswith(("Page ", "Slide ")):
                    title += " · " + part.locator
            for sentence in SPLIT.split(part.text):
                sentence = sentence.strip()
                if not sentence or not any(c.isalnum() for c in sentence):
                    continue
                normalized = normalize(sentence) if weak else ""
                if weak and not any(term in normalized for term in weak):
                    continue
                if data.mode not in ("original", "chapters") and len(sentence.split()) < 3:
                    continue
                rows.append(dict(chapter=title, quote=sentence, passage_id=part.id,
                                 label=source.filename + " · " + part.locator))
                if len(rows) > 3000:
                    raise HTTPException(413, "Choose fewer passages for this audio script.")
    if not rows:
        raise HTTPException(422, "No eligible sentences. Try different material or original narration.")
    return rows


def dialogue(item, mode, index):
    sentence = item["quote"]
    subject = SUBJECT.match(sentence)
    terms = keywords(sentence)
    topic = subject[1] if subject else next(iter(terms), "")
    if mode == "podcast":
        if not topic:
            return []
        if subject:
            question = f"How do the notes define {topic}?"
        else:
            question = [f"What do we learn about {topic}?", f"How does the source describe {topic}?",
                        f"Could you clarify the point about {topic}?"][index % 3]
        return [(2, question), (1, sentence)]
    if mode == "viva":
        if not topic:
            return []
        return [(1, f"Question {index+1}. What does the material say about {topic}?"),
                (1, "Reference answer. " + sentence)]
    if mode == "lecture" and subject:
        return [(1, f"Consider the definition of {topic}. " + sentence)]
    return [(1, sentence)]


def build(data, book, db):
    sources = selected(book, data.ids, db)
    if sum(s.character_count for s in sources) > 250_000:
        raise HTTPException(413, "Limit selected material to 250,000 characters.")
    rows = excerpts(data, sources, db, book)
    full = data.mode in ("original", "chapters") and data.minutes is None
    budget = (data.minutes or 60) * 145
    if data.mode in ("quick", "detailed", "lecture"):
        fraction = {"quick": .25, "detailed": .65, "lecture": .85}[data.mode]
        order = rank([r["quote"] for r in rows])
        chosen = set(order[:max(1, round(len(rows) * fraction))])
        rows = [r for i, r in enumerate(rows) if i in chosen]
    segments = []
    chapters = defaultdict(int)
    truncated = False
    turns = 0
    for row in rows:
        pair = dialogue(row, data.mode, turns)
        cost = sum(len(line.split()) for _, line in pair)
        if not pair:
            continue
        if len(segments) + len(pair) > 500 or cost > budget:
            truncated = True
            break
        if any(len(line) > 3200 for _, line in pair):
            raise HTTPException(422, "Split very long passages before narration.")
        for speaker, line in pair:
            segments.append({**row, "speaker":speaker, "text":line, "index":len(segments)})
            chapters[row["chapter"]] += 1
        budget -= cost
        turns += 1
    if full and truncated:
        raise HTTPException(413, "For full narration, split into shorter files of up to 500 segments and 8,700 words.")
    if not segments:
        raise HTTPException(422, "No sentences fit. Increase the duration or select another source.")
    if len(chapters) > 12:
        raise HTTPException(413, "Select up to 12 chapters or use original narration to group by file.")
    return segments, truncated
