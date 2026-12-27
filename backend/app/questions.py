"""Bounded retrieval practice. Grade wording against one verifiable passage."""

import re
from hashlib import sha256
from secrets import SystemRandom

from .repair import normalize

RANDOM = SystemRandom()


def cloze(topic, sentence):
    pattern = re.compile(r"(?<!\w)" + re.escape(topic) + r"(?!\w)", re.I)
    match = pattern.search(sentence)
    if not match or len(sentence.split()) <= len(topic.split())+1:
        return None
    return pattern.sub("____", sentence)


def graded_answer(question, answer):
    expected = question["expected"]
    return " ".join(answer.casefold().split()) == " ".join(expected.casefold().split())


def materials(raw, topics):
    """Keep the filename and passage locator for each supported term."""
    unverified = set(raw["unverified_ocr_lines"])
    for item in topics:
        source = item["evidence"]
        if not source or source["line"] in unverified:
            continue
        ref = next(r for r in reversed(raw["references"]) if r["line"] <= source["line"])
        blank = cloze(item["topic"], source["quote"])
        if blank:
            yield dict(topic=item["topic"], label=ref["label"], source_id=ref["source_id"],
                       quote=source["quote"], question=blank)


def select_questions(raw, topics, limit, recent_keys):
    candidates = list(materials(raw, topics))
    questions = []
    for item in candidates:
        term, quote, blank = item["topic"], item["quote"], item["question"]
        choices = [o for o in candidates if normalize(o["topic"]) not in normalize(quote)
                   and o["quote"] != quote and o["question"] != blank]
        if not choices:
            continue
        RANDOM.shuffle(choices)
        alternatives = choices[:3]
        options = [term, *(o["topic"] for o in alternatives)]
        RANDOM.shuffle(options)
        info = [dict(term=o["topic"], quote=o["quote"], label=o["label"], source_id=o["source_id"])
                for o in alternatives]
        key = sha256(("choice\n" + normalize(term) + "\n" + quote).encode()).hexdigest()
        questions.append(dict(key=key, topic=term, kind="choice", difficulty=2,
                              prompt="Which term restores the exact wording?\n" + blank,
                              expected=term, options=options, quote=quote, label=item["label"],
                              source_id=item["source_id"], distractors=info))
    questions.sort(key=lambda q: q["key"] in recent_keys)
    return questions[:limit]
