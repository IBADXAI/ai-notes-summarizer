"""Topic evidence, based only on graded responses from the selected material."""

from collections import defaultdict
from time import time

from sqlalchemy import select

from .models import Attempt
from .repair import normalize


def summarize(rows, now):
    """Newest first. Require at least two question variants and recent evidence."""
    grouped = defaultdict(list)
    for row in rows:
        grouped[normalize(row.topic)].append(row)
    result = {}
    for key, group in grouped.items():
        weights = [2 ** (-max(0, now - a.submitted) / (30 * 86400)) for a in group]
        mass = sum(weights)
        distinct = len({a.question_key for a in group})
        score = None
        if len(group) >= 3 and distinct >= 2 and mass >= 1.5:
            hits = sum(w for w, a in zip(weights, group) if a.correct)
            score = round((1 + hits) / (2 + mass), 3)
        if not group[0].correct or (score is not None and score < 0.6):
            advice = "Revisit the cited passage and retry without hints."
        elif score is None:
            advice = "Try a different question or revisit this topic later."
        else:
            advice = "Try unaided recall and review again after a delay."
        result[key] = {
            "topic": group[0].topic, "total": len(group), "correct": sum(a.correct for a in group),
            "variants": distinct, "score": score, "last_correct": group[0].correct,
            "seconds": sum(a.seconds for a in group), "advice": advice,
        }
    return result


def profile(db, book_id, sources=None):
    query = select(Attempt.topic, Attempt.question_key, Attempt.correct,
                   Attempt.submitted, Attempt.seconds).where(Attempt.notebook_id == book_id)
    if sources is not None:
        query = query.where(Attempt.source_id.in_(sources))
    return summarize(db.execute(query.order_by(Attempt.id.desc()).limit(5000)), time())
