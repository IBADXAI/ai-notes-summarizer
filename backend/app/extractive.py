"""Local, deterministic sentence scoring and source-based term definitions."""

import math
import re
from collections import Counter

from .schemas import KeyTerm

WORD = re.compile(r"[^\W_]+(?:[-’'][^\W_]+)*")
STOP = set("""
a an and are as at be been being but by can could did do does each for from had has have
he her here his how if in into is it its may more most must no not of on one or other
our out over same she should so some such than that the their them then these they
this those through to two under up us was we were what when where which while who will
with within would you your also about after all any before between both during first
last many often only part use used using uses very well called known means refers
""".split())
SUBJECT = re.compile(
    r"^(?:(?:The|A|An)\s+)?([\w'-]+(?:\s+[\w'-]+){0,3}?)"
    r"(?:\s+(?:is|are|means|refers to|describes|denotes|involves|stands for)\s+|:\s+|\s+[-–—]\s+)",
    re.IGNORECASE,
)


def keywords(text: str) -> list[str]:
    return [w.casefold() for w in WORD.findall(text)
            if w.casefold() not in STOP and len(w) > 1 and not w.isdecimal()]


def sentence_scores(sentences: list[str], title: str = "") -> list[float]:
    """Score TF-IDF across sentences, rewarding recurring topics and title matches."""
    bags = [Counter(keywords(s)) for s in sentences]
    frequency = Counter(word for bag in bags for word in bag)
    title_words = set(keywords(title))
    scores = []
    for index, bag in enumerate(bags):
        score = 0.0
        for word, count in bag.items():
            df = frequency[word]
            idf = 1 + math.log((1 + len(bags)) / (1 + df))
            score += (1 + math.log(count)) * idf * math.sqrt(df) * (2 if word in title_words else 1)
        score /= math.sqrt(max(1, bag.total()))
        if len(sentences[index].split()) < 4:
            score *= 0.45
        scores.append(score * (1.15 if index == 0 else 1))
    return scores


def rank(sentences: list[str], title: str = "") -> list[int]:
    scores = sentence_scores(sentences, title)
    return sorted(range(len(scores)), key=scores.__getitem__, reverse=True)


def distinct(sentences: list[str], order: list[int], count: int) -> list[int]:
    """Prefer different ideas over near-duplicates from repeated passages."""
    selected, seen = [], []
    for index in order:
        words = set(WORD.findall(sentences[index].casefold()))
        if not words or any(len(words & past) / len(words | past) > 0.8 for past in seen):
            continue
        selected.append(index)
        seen.append(words)
        if len(selected) == count:
            break
    return selected


def _definition(sentence: str, start: int, end: int) -> str:
    # Quote one short passage around the term, including any qualifying language.
    if len(sentence) <= 180:
        return sentence
    left = max(0, min(start - 36, len(sentence) - 174))
    if left:
        left = sentence.rfind(" ", 0, left) + 1
    right = min(len(sentence), left + 174)
    if right < len(sentence):
        right = max(end, sentence.rfind(" ", left, right))
    return ("…" if left else "") + sentence[left:right] + ("…" if right < len(sentence) else "")


def key_terms(sentences: list[str], suggested: list[str]) -> list[KeyTerm]:
    """Only accept labels that occur in the source. Definitions are never model prose."""
    counts = Counter(w for sentence in sentences for w in keywords(sentence))
    subjects = [SUBJECT.match(sentence) for sentence in sentences]
    phrases = [match[1] for match in subjects if match]
    # Avoid padding a complete glossary with incidental high-frequency words.
    candidates = [*phrases, *suggested]
    candidates += [word for word, _ in counts.most_common(50)]
    chosen: dict[str, KeyTerm] = {}
    used_lines: set[int] = set()
    for reuse in (False, True):
        for index, phrase in enumerate(candidates):
            if index >= len(phrases) + len(suggested) and len(chosen) >= 6:
                break
            name = phrase.strip()
            if not 1 < len(name) <= 70 or not keywords(name) or name.casefold() in chosen:
                continue
            pattern = re.compile(r"(?<!\w)" + re.escape(name) + r"(?!\w)", re.IGNORECASE)
            matches = []
            for i, sentence in enumerate(sentences):
                if i in used_lines and not reuse:
                    continue
                match = pattern.search(sentence)
                if not match or len(sentence.split()) <= len(name.split()):
                    continue
                defined = subjects[i] and subjects[i][1].casefold() == name.casefold()
                matches.append((not defined, match.start(), i, match))
            if not matches:
                continue
            _, start, i, match = min(matches)
            chosen[name.casefold()] = KeyTerm(
                term=match[0], definition=_definition(sentences[i], start, match.end())
            )
            used_lines.add(i)
            if len(chosen) == 8 or (reuse and len(chosen) >= 6):
                return list(chosen.values())
        if len(chosen) >= 6:
            break
    return list(chosen.values())
