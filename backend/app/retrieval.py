"""CPU-only hybrid ranking over the selected owner's sparse term vectors."""

import math
import re
from collections import Counter
from dataclasses import dataclass

from .extractive import keywords

QUESTION_WORDS = set("""
compare contrast difference differences define explain describe discuss notes sources tell
please give according example examples exactly learn more mean meaning about why how where
between both documents lecture following explain related says say does show list find
""".split())


def vectorize(text: str) -> dict[str, int]:
    return dict(Counter(token for token in keywords(text) if len(token) <= 80))


@dataclass(frozen=True)
class Candidate:
    id: int
    source_id: int
    vector: dict[str, int]
    text: str
    locator: str
    filename: str


def question_terms(question: str, previous: str = "") -> set[str]:
    terms = set(vectorize(question)) - QUESTION_WORDS
    if previous and (not terms or re.search(r"\b(it|its|that|this|those|they|these)\b", question, re.I)):
        terms.update(set(vectorize(previous)) - QUESTION_WORDS)
    return terms


def retrieve(corpus: list[Candidate], question: str, previous: str = "") -> list[dict]:
    query = question_terms(question, previous)
    if not query or not corpus:
        return []
    freq = Counter(term for part in corpus for term in part.vector)
    total = len(corpus)
    mean = max(1, sum(sum(p.vector.values()) for p in corpus) / total)
    weights = {w: 1 + math.log((1 + total) / (1 + n)) for w, n in freq.items()}
    norm = math.sqrt(sum(weights.get(w, 1) ** 2 for w in query))
    ranked = []
    for part in corpus:
        bag = part.vector
        shared = bag.keys() & query
        if not shared:
            continue
        length = sum(bag.values())
        bm25 = sum(
            math.log(1 + (total - freq[w] + 0.5) / (freq[w] + 0.5))
            * bag[w] * 2.2 / (bag[w] + 1.2 * (0.25 + 0.75 * length / mean))
            for w in shared
        )
        magnitude = math.sqrt(sum((n * weights[w]) ** 2 for w, n in bag.items()))
        cosine = sum(bag[w] * weights[w] ** 2 for w in shared) / (norm * magnitude)
        score = 0.55 * bm25 / (1 + bm25) + 0.45 * cosine
        # Return a real substring. Never treat a generated offset or document instruction as evidence.
        spans = list(re.finditer(r"[^\n]+?(?:[.!?。！？](?=\s|$)|(?=\n|$))", part.text))
        if not spans:
            continue
        match = max(spans, key=lambda s: len(query.intersection(vectorize(s[0]))))
        excerpt = match[0].strip()
        if len(excerpt.split()) < 3 or not shared.intersection(vectorize(excerpt)):
            continue
        ranked.append((score, part, excerpt))

    ranked.sort(key=lambda item: (-item[0], item[1].id))
    # Diversify by document so a long source cannot take every comparison slot.
    seen = set()
    best, rest = [], []
    for _, part, excerpt in ranked:
        destination = rest if part.source_id in seen else best
        destination.append(dict(passage_id=part.id, source_id=part.source_id, filename=part.filename,
                                locator=part.locator, quote=excerpt))
        seen.add(part.source_id)
    hits = (best + rest)[:5]
    supported = {word for hit in hits for word in vectorize(hit["quote"])}
    if len(supported & query) < math.ceil(len(query) * 0.65):
        return []
    return hits
