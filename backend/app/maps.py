"""Private concept maps. Only explicit decisions persist. Rebuild evidence before writing."""

import re
from collections import Counter
from hashlib import sha256
from itertools import combinations
from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import Field
from sqlalchemy import select

from .auth import CurrentUser
from .database import Database
from .extractive import SUBJECT, keywords
from .learning import profile
from .models import MapDecision, Notebook, Passage, Source
from .repair import SPLIT, normalize
from .schemas import Input
from .summarizer import heavy_slot

router = APIRouter(prefix="/api/maps", tags=["Knowledge maps"])


class Selection(Input):
    books: list[int] = Field(min_length=1, max_length=4)


class Review(Selection):
    key: str = Field(pattern="^[0-9a-f]{64}$")
    decision: Literal["confirmed", "rejected", "corrected", "reset"]
    correction: str = Field(default="", max_length=180)


def fingerprint(*values):
    return sha256(repr(values).encode()).hexdigest()


def extract(db, book):
    rows = db.execute(
        select(Passage.id, Passage.locator, Passage.text, Source.filename)
        .join(Source).where(Source.notebook_id == book.id, ~Source.ocr | Source.corrected)
        .order_by(Source.id, Passage.position).limit(301)
    ).all()
    passages, counts, definitions = [], Counter(), {}
    limited = len(rows) > 300
    for anchor, locator, text, filename in rows[:300]:
        for sentence in SPLIT.split(text):
            if len(passages) == 200:
                limited = True
                break
            sentence = sentence.strip().lstrip("- ")
            if not 8 <= len(sentence) <= 500 or len(sentence.split()) < 3:
                continue
            source = dict(anchor=anchor, ref=f"{book.title} · {filename} · {locator}", quote=sentence)
            passages.append((normalize(sentence), source))
            counts.update(keywords(sentence))
            subject = SUBJECT.match(sentence)
            if subject and 1 < len(subject[1]) <= 60 and keywords(subject[1]):
                definitions.setdefault(normalize(subject[1]), (subject[1], source))
        if len(passages) == 200:
            limited = True
            break

    # Prefer explicitly defined phrases. Fall back to repeated topic words in prose.
    concepts = dict(list(definitions.items())[:8])
    if len(concepts) < 3:
        for word, frequency in counts.most_common(40):
            if len(concepts) >= 6 or frequency < 2:
                break
            if len(word) < 4 or len(word) > 45 or any(normalize(word) in k for k in concepts):
                continue
            for clean, evidence in passages:
                if normalize(word) in clean:
                    concepts[normalize(word)] = (word, evidence)
                    break
    mastery = profile(db, book.id)
    nodes = []
    for key, (term, source) in concepts.items():
        result = mastery.get(key, {})
        nodes.append(dict(id=fingerprint(book.id, key, source["anchor"]), book=book.id,
                          title=book.title, term=term, definition=key in definitions,
                          score=result.get("score"), attempts=result.get("total", 0), **source))
    return nodes, passages, limited or len(definitions) > 8


def relationship(a, b, passages):
    first, second = normalize(a["term"]), normalize(b["term"])
    if first == second:
        return "inferred", "Same term in both notebooks", None
    mention = None
    for clean, source in passages:
        if first not in clean or second not in clean:
            continue
        if first in second and first not in clean.replace(second, " "):
            continue
        if second in first and second not in clean.replace(first, " "):
            continue
        if not mention:
            mention = source
        # Exact positive patterns only. Do not infer direction from co-occurrence.
        for left, right in ((a,b), (b,a)):
            x, y = normalize(left["term"]).strip(), normalize(right["term"]).strip()
            if re.fullmatch(re.escape(x) + r" (requires|depends on|builds on) " + re.escape(y),
                            clean.strip()):
                return "prerequisite", right["term"] + " before " + left["term"], source
            if clean.strip() == x + " is a prerequisite for " + y:
                return "prerequisite", left["term"] + " before " + right["term"], source
    if mention:
        return "source", "Mentioned together", mention
    if a["book"] != b["book"]:
        shared = set(keywords(a["quote"])) & set(keywords(b["quote"]))
        terms = sorted(t for t in shared if len(t) > 3)
        if len(terms) >= 2:
            return "inferred", "Shared words · " + ", ".join(terms[:4]), None
    return None


def build(selection, user, db):
    if not heavy_slot.acquire(timeout=1):
        raise HTTPException(409, "Another local task is running.")
    try:
        books = db.scalars(select(Notebook).where(
            Notebook.user_id == user.id, Notebook.id.in_(selection.books)
        ).order_by(Notebook.id)).all()
        if len(books) != len(selection.books):
            raise HTTPException(404, "Choose distinct notebooks from your library.")
        entries, passages, limited, empty = [], {}, [], []
        for book in books:
            nodes, passages[book.id], truncated = extract(db, book)
            entries.extend(nodes)
            if truncated:
                limited.append(book.title)
            if not nodes:
                empty.append(book.title)
        saved = {row.edge_key:row for row in db.scalars(select(MapDecision).where(
            MapDecision.user_id == user.id, MapDecision.left_id.in_([n["anchor"] for n in entries])
        ))}
        edges = []
        for a, b in combinations(entries, 2):
            relevant = passages[a["book"]]
            if a["book"] != b["book"]:
                relevant = relevant + passages[b["book"]]
            info = relationship(a, b, relevant)
            if not info:
                continue
            basis, label, evidence = info
            key = fingerprint(a["id"], b["id"], basis, label,
                              (evidence["anchor"], evidence["quote"]) if evidence else None)
            decision = saved.get(key)
            edges.append(dict(key=key, left=a["id"], right=b["id"], basis=basis,
                              evidence=evidence, label=label,
                              decision=decision.decision if decision else "pending",
                              correction=decision.correction if decision else ""))
        return dict(nodes=entries, edges=edges, limited=limited, empty=empty)
    finally:
        heavy_slot.release()


@router.post("")
def graph(selection: Selection, user: CurrentUser, db: Database):
    return build(selection, user, db)


@router.post("/review")
def review(data: Review, user: CurrentUser, db: Database):
    db.connection().exec_driver_sql("BEGIN IMMEDIATE")
    result = build(data, user, db)
    edge = next((r for r in result["edges"] if r["key"] == data.key), None)
    if not edge:
        raise HTTPException(409, "This connection has changed. Rebuild the map.")
    saved = db.scalar(select(MapDecision).filter_by(user_id=user.id, edge_key=data.key))
    correction = data.correction.strip() if data.decision == "corrected" else ""
    if data.decision == "corrected" and (not correction or re.search(r"[\x00-\x1f]", correction)):
        raise HTTPException(422, "Enter a single-line description of the connection.")
    if data.decision == "reset":
        if saved:
            db.delete(saved)
    else:
        anchors = {node["id"]: node["anchor"] for node in result["nodes"]}
        if not saved:
            saved = MapDecision(user_id=user.id, edge_key=data.key, basis=edge["basis"],
                                left_id=anchors[edge["left"]], right_id=anchors[edge["right"]],
                                evidence_id=edge["evidence"] and edge["evidence"]["anchor"])
            db.add(saved)
        saved.decision = data.decision
        saved.correction = correction
    db.commit()
    edge.update(decision="pending" if data.decision == "reset" else data.decision, correction=correction)
    return result
