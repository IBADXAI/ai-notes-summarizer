"""Offline edition matrix. Only Development is activated in this build."""
from enum import StrEnum


class Edition(StrEnum):
    FREE = "Free"
    PRO = "Pro"
    CAMPUS = "Campus"
    DEVELOPMENT = "Development"


BASIC = frozenset({"documents", "summaries", "flashcards", "offline"})
ADVANCED = frozenset({"chat", "exams", "adaptive", "audio", "viva", "studio", "exports"})
INSTITUTION = frozenset({"teacher", "distribution", "groups", "assessment", "sharing", "configuration"})
FEATURES = {
    Edition.FREE: BASIC,
    Edition.PRO: BASIC | ADVANCED,
    Edition.CAMPUS: BASIC | ADVANCED | INSTITUTION,
    Edition.DEVELOPMENT: BASIC | ADVANCED | INSTITUTION,
}


def entitled(feature: str, edition: Edition = Edition.DEVELOPMENT) -> bool:
    return feature in FEATURES[edition]
