"""Bounded retrieval practice. Grade wording against one verifiable passage."""

import re
from decimal import Decimal
from hashlib import sha256
from secrets import SystemRandom

from .exam import cloze
from .extractive import SUBJECT
from .repair import normalize

RANDOM = SystemRandom()
NUMBER = r"[+-]?\d{1,12}(?:\.\d{1,8})?"
SCENARIO = re.compile(r"\b(?:if|when|consider|suppose|example|scenario|imagine)\b", re.I)


def graded_answer(question, answer):
    expected = question["expected"]
    if question["kind"] == "number":
        return bool(re.fullmatch(NUMBER, answer.strip())) and Decimal(answer.strip()) == Decimal(expected)
    return " ".join(answer.casefold().split()) == " ".join(expected.casefold().split())


def materials(report):
    raw = report["preview"]
    unverified = set(raw["unverified_ocr_lines"])
    for item in report["topics"]:
        source = item["source"]
        if not source or source["line"] in unverified:
            continue
        ref = next(r for r in reversed(raw["references"]) if r["line"] <= source["line"])
        yield {**item, "label": ref["label"], "source_id": ref["source_id"], "quote": source["quote"]}


def variants(item, others):
    term, quote = item["topic"], item["quote"]
    blank = cloze(term, quote)
    description = SUBJECT.match(quote)
    choices = [o for o in others if normalize(o["topic"]) not in normalize(quote)
               and o["quote"] != quote and o["question"] != blank]

    def question(kind, level, prompt, expected, options=None, distractors=None):
        key = sha256((kind + "\n" + normalize(term) + "\n" + quote).encode()).hexdigest()
        return dict(key=key, topic=term, kind=kind, difficulty=level, prompt=prompt,
                    expected=expected, options=options or [], quote=quote, label=item["label"],
                    source_id=item["source_id"], distractors=distractors or [])

    if blank:
        yield question("short", 3, "Complete the source sentence.\n" + blank, term)
        if description and normalize(description[1]) == normalize(term):
            tail = quote[description.end():]
            if len(tail.split()) >= 2 and normalize(term) not in normalize(tail):
                yield question("concept", 3, "Which exact term does the source define this way?\n" + tail, term)
        if SCENARIO.search(quote):
            yield question("scenario", 3, "Supply the missing term in this example.\n" + blank, term)
        if choices:
            RANDOM.shuffle(choices)
            alternatives = choices[:3]
            options = [term, *(o["topic"] for o in alternatives)]
            RANDOM.shuffle(options)
            info = [dict(term=o["topic"], quote=o["quote"], label=o["label"], source_id=o["source_id"])
                    for o in alternatives]
            yield question("choice", 2, "Which term restores the exact wording?\n" + blank,
                           term, options, info)
            true = RANDOM.choice([True, False])
            candidate = term if true else alternatives[0]["topic"]
            prompt = f"Does “{candidate}” restore the original wording?\n{blank}"
            yield question("boolean", 1, prompt, "True" if true else "False",
                           ["True", "False"], [] if true else info[:1])

    # Literal, complete scalar statements only. Do not infer units or solve arbitrary expressions.
    pattern = re.escape(term) + r"\s*(?:=|is\s+)\s*(" + NUMBER + r")\.?"
    value = re.fullmatch(pattern, quote, re.I)
    if value:
        yield question("number", 3, f"What number is explicitly assigned to {term}?", value[1])


def select_questions(report, config, recent_keys):
    candidates = list(materials(report))
    questions = []
    for item in candidates:
        stats = item["assessment"]
        if config.topic and item["topic"] != config.topic:
            continue
        if config.chapter and item["chapter"] != config.chapter:
            continue
        if config.retry and (not stats or (stats["last_correct"] and
                                          (stats["score"] is None or stats["score"] >= 0.6))):
            continue
        pool = [q for q in variants(item, candidates) if config.kind in ("mixed", q["kind"])]
        if not pool:
            continue
        desired = 2 if not stats else 3 if stats["last_correct"] else 1
        RANDOM.shuffle(pool)
        q = min(pool, key=lambda v: (v["key"] in recent_keys,
                                     abs(v["difficulty"] - desired),
                                     -recent_keys.get(v["key"], 0)))
        questions.append(q)
    questions.sort(key=lambda q: q["key"] in recent_keys)
    return questions[:config.limit]
