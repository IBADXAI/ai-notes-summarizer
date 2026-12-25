"""Experimental priority-weighted sentence selection. All output is extractive."""

import re
from decimal import Decimal
from hashlib import sha256
from time import perf_counter
from typing import Annotated

from fastapi import APIRouter, HTTPException
from pydantic import Field

from .auth import CurrentUser
from .extractive import keywords, rank
from .repair import FORMULA, Topic, coverage, evidence, normalize, segment
from .schemas import Input
from .summarizer import heavy_slot

router = APIRouter(prefix="/api/summarize", tags=["Adaptive study"])
Score = Annotated[float, Field(ge=0, le=1, allow_inf_nan=False)]


class Weights(Input):
    syllabus: Score = 0.30
    gap: Score = 0.25
    weakness: Score = 0.30
    exam: Score = 0.15


class Signal(Input):
    topic: Topic
    syllabus: Score | None = None
    weakness: Score | None = None
    exam: Score | None = None


class Experiment(Input):
    text: str = Field(min_length=1, max_length=500_000)
    signals: list[Signal] = Field(default_factory=list, max_length=40)
    minutes: float = Field(gt=0, le=240, allow_inf_nan=False)
    practice: float = Field(default=0, ge=0, le=240, allow_inf_nan=False)
    speed: int = Field(default=200, ge=50, le=500)
    weights: Weights = Field(default_factory=Weights)
    unverified_ocr_lines: list[int] = Field(default_factory=list, max_length=5000)


def priority(signal: Signal, gap: Score | None, weights: Weights) -> dict:
    values = signal.model_dump(exclude={"topic"})
    values["gap"] = gap
    usable = {k: v for k, v in weights.model_dump().items() if values[k] is not None and v > 0}
    denominator = sum(usable.values())
    factors = {k: round(v / denominator, 8) for k, v in usable.items()}
    contributions = {k: round(values[k] * w, 8) for k, w in factors.items()}
    return {
        "topic": signal.topic, "values": values, "weights": factors, "contributions": contributions,
        "score": round(sum(contributions.values()), 6) if factors else None,
    }


def readable(text: str):
    return [s for s in segment(text) if FORMULA.search(s.text)
            or (len(s.text.split()) >= 3 and s.text.lstrip("# ") != s.section)]


def select_baseline(order, costs, normalized, budget):
    chosen, used, left = [], set(), budget
    for i in order:
        if costs[i] <= left and normalized[i] not in used:
            chosen.append(i)
            used.add(normalized[i])
            left -= costs[i]
        if not left or len(chosen) == 100:
            break
    return chosen


def compare(data: Experiment):
    started = perf_counter()
    budget = max(0, int((Decimal(str(data.minutes)) - Decimal(str(data.practice))) * data.speed))
    if budget > 10000:
        raise HTTPException(422, "Use a shorter reading session, up to 10,000 words.")
    lines = readable(data.text)
    if not lines:
        raise HTTPException(422, "No complete passages available for revision.")
    if len(lines) > 5000:
        raise HTTPException(413, "Choose fewer sources for this experiment.")
    order = rank([s.text for s in lines])
    costs = [len(s.text.split()) for s in lines]
    normalized = [normalize(s.text) for s in lines]
    baseline = select_baseline(order, costs, normalized, budget)

    supplied = {s.topic.casefold(): s for s in data.signals}
    report = coverage(lines, "\n".join(lines[i].text for i in baseline), [s.topic for s in supplied.values()])
    gaps = {"Omitted from summary": 1.0, "Partially covered": 0.5, "Adequately covered": 0.0}
    priorities = []
    for row in report:
        topic = row["topic"]
        signal = supplied.get(topic.casefold()) or Signal(topic=topic)
        value = priority(signal, gaps.get(row["state"]), data.weights)
        priorities.append({**value, "coverage":row["state"], "evidence":row["evidence"]})

    eligible = [p for p in priorities if p["score"] is not None and p["evidence"]]
    if not eligible:
        adaptive = baseline
    else:
        # Keep candidates bounded, including each available concept's own evidence.
        index = {(s.line, s.text): i for i, s in enumerate(lines)}
        pool = set(order[:300])
        for p in eligible:
            item = p["evidence"]
            pool.add(index[item["line"], item["quote"]])
        terms = [normalize(p["topic"]) for p in eligible]
        # A sentence that explicitly depends on a defined concept must wait for
        # that definition to be chosen. Do not invent prerequisites from proximity.
        definitions = {normalize(s.subject): i for i, s in enumerate(lines) if s.subject}
        required = {}
        for i in tuple(pool):
            tail = re.split(r"\b(?:requires?|depends? on|relies? on)\b", lines[i].text,
                            maxsplit=1, flags=re.I)
            if len(tail) == 2:
                statement = normalize(tail[1])
                required[i] = {j for term, j in definitions.items() if term in statement and j != i}
                pool.update(required[i])
        memberships = {i: {j for j,term in enumerate(terms) if term in normalized[i]} for i in pool}
        relevance = {i: 1 - j / len(order) for j, i in enumerate(order)}
        bags = {i:set(keywords(lines[i].text)) for i in pool}
        redundancy = dict.fromkeys(pool, 0.0)
        covered = set()
        selected_text = set()
        uncertain = set(data.unverified_ocr_lines)
        adaptive, left = [], budget
        while pool and left and len(adaptive) < 100:
            best, best_score = None, -1.0
            for i in pool:
                if required.get(i, set()) & pool:
                    continue
                if costs[i] > left or redundancy[i] > 0.8 or normalized[i] in selected_text:
                    continue
                fresh = memberships[i] - covered
                value = max((eligible[j]["score"] for j in fresh), default=0)
                definition = bool(lines[i].subject or FORMULA.search(lines[i].text))
                reliability = 0.65 if lines[i].line in uncertain else 1.0
                gain = (0.50 * value + 0.25 * relevance[i] + 0.15 * definition
                        + 0.10 * min(1, len(fresh)) - 0.30 * redundancy[i])
                score = gain * reliability / costs[i] ** 0.3
                if best is None or score > best_score or (score == best_score and i < best):
                    best, best_score = i, score
            if best is None or best_score <= 0:
                break
            pool.remove(best)
            adaptive.append(best)
            left -= costs[best]
            covered.update(memberships[best])
            selected_text.add(normalized[best])
            for i in pool:
                similarity = len(bags[i] & bags[best]) / max(1, len(bags[i] | bags[best]))
                redundancy[i] = max(redundancy[i], similarity)

    def result(chosen):
        return {"items": [evidence(lines[i]) for i in sorted(chosen)],
                "words": sum(costs[i] for i in chosen)}

    return {"algorithm": "nukta-selection-v1", "source_sha256": sha256(data.text.encode()).hexdigest(), "priorities": priorities,
            "budget": budget, "baseline": result(baseline), "adaptive": result(adaptive),
            "elapsed_ms": round((perf_counter() - started) * 1000, 3)}


@router.post("/adaptive")
def adaptive(data: Experiment, _user: CurrentUser):
    if not heavy_slot.acquire(timeout=2):
        raise HTTPException(409, "Another local task is active. Retry shortly.")
    try:
        return compare(data)
    finally:
        heavy_slot.release()
