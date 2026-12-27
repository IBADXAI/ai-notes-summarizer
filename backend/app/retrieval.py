"""Term counts used when storing document passages and upgrading existing databases."""
from collections import Counter

from .extractive import keywords


def vectorize(text: str) -> dict[str, int]:
    return dict(Counter(token for token in keywords(text) if len(token) <= 80))
