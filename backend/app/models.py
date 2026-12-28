from datetime import UTC, date, datetime

from sqlalchemy import JSON, CheckConstraint, ForeignKey, Index, String, Text, UniqueConstraint
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


def utc_now() -> datetime:
    return datetime.now(UTC)


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(320), unique=True)
    name: Mapped[str | None] = mapped_column(String(80))
    password_hash: Mapped[str] = mapped_column(String(60))
    created_at: Mapped[datetime] = mapped_column(default=utc_now)
    summaries: Mapped[list["Summary"]] = relationship(
        back_populates="user", cascade="all, delete-orphan", passive_deletes=True
    )


class Summary(Base):
    __tablename__ = "summaries"
    __table_args__ = {"sqlite_autoincrement": True}

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    user: Mapped[User] = relationship(back_populates="summaries")
    notebook_id: Mapped[int | None] = mapped_column(ForeignKey("notebooks.id", ondelete="SET NULL"))
    title: Mapped[str] = mapped_column(String(200))
    content: Mapped[str] = mapped_column(Text)
    original_content: Mapped[str | None] = mapped_column(Text)
    personal_notes: Mapped[str] = mapped_column(Text, server_default="")
    duration_ms: Mapped[int | None]
    source_type: Mapped[str] = mapped_column(String(12), server_default="unknown")
    filename: Mapped[str | None] = mapped_column(String(255))
    file_size: Mapped[int | None]
    source_word_count: Mapped[int | None]
    source_character_count: Mapped[int | None]
    source_snippet: Mapped[str] = mapped_column(Text, server_default="")
    key_terms: Mapped[list[dict[str, str]]] = mapped_column(JSON, server_default="[]")
    key_takeaways: Mapped[list[str]] = mapped_column(JSON, server_default="[]")
    engine_used: Mapped[str | None] = mapped_column(String(32))
    chunk_count: Mapped[int | None]
    compression_ratio: Mapped[float | None]
    length: Mapped[str | None] = mapped_column(String(12))
    style: Mapped[str | None] = mapped_column(String(32))
    created_at: Mapped[datetime] = mapped_column(default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(default=utc_now, onupdate=utc_now)


class RecoveryCode(Base):
    """At most one offline key per account. Only administrator keys have a time limit."""
    __tablename__ = "recovery_codes"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    digest: Mapped[str] = mapped_column(String(64))
    expires_at: Mapped[int | None]


class LoginSession(Base):
    """An active JWT ID. Deleting this row revokes only that device's login."""

    __tablename__ = "login_sessions"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    expires_at: Mapped[int] = mapped_column(index=True)


class Notebook(Base):
    __tablename__ = "notebooks"
    __table_args__ = {"sqlite_autoincrement": True}

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    title: Mapped[str] = mapped_column(String(120))
    subject: Mapped[str] = mapped_column(String(100), default="")
    color: Mapped[str] = mapped_column(String(12), default="navy")
    cover: Mapped[str] = mapped_column(String(8), default="")
    archived: Mapped[bool] = mapped_column(default=False)
    pinned: Mapped[bool] = mapped_column(default=False)
    opened_at: Mapped[datetime] = mapped_column(default=utc_now)


class Source(Base):
    __tablename__ = "sources"
    __table_args__ = (
        UniqueConstraint("notebook_id", "fingerprint"),
        {"sqlite_autoincrement": True},
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    notebook_id: Mapped[int] = mapped_column(ForeignKey("notebooks.id", ondelete="CASCADE"))
    filename: Mapped[str] = mapped_column(String(255))
    fingerprint: Mapped[str] = mapped_column(String(64))
    byte_count: Mapped[int]
    word_count: Mapped[int]
    character_count: Mapped[int]
    folder: Mapped[str] = mapped_column(String(80), default="")
    tags: Mapped[list[str]] = mapped_column(JSON, default=list)
    ocr: Mapped[bool] = mapped_column(default=False)
    corrected: Mapped[bool] = mapped_column(default=False)
    created_at: Mapped[datetime] = mapped_column(default=utc_now)


class Passage(Base):
    __tablename__ = "passages"
    __table_args__ = (UniqueConstraint("source_id", "position"), {"sqlite_autoincrement": True})

    id: Mapped[int] = mapped_column(primary_key=True)
    source_id: Mapped[int] = mapped_column(ForeignKey("sources.id", ondelete="CASCADE"))
    position: Mapped[int]
    locator: Mapped[str] = mapped_column(String(120))
    text: Mapped[str] = mapped_column(Text)
    vector: Mapped[dict[str, int]] = mapped_column(JSON, deferred=True)


class Conversation(Base):
    __tablename__ = "conversations"
    __table_args__ = {"sqlite_autoincrement": True}

    id: Mapped[int] = mapped_column(primary_key=True)
    notebook_id: Mapped[int] = mapped_column(ForeignKey("notebooks.id", ondelete="CASCADE"), index=True)
    title: Mapped[str] = mapped_column(String(200))
    updated_at: Mapped[datetime] = mapped_column(default=utc_now)


class ConversationSource(Base):
    __tablename__ = "conversation_sources"

    conversation_id: Mapped[int] = mapped_column(
        ForeignKey("conversations.id", ondelete="CASCADE"), primary_key=True
    )
    source_id: Mapped[int] = mapped_column(
        ForeignKey("sources.id", ondelete="CASCADE"), primary_key=True, index=True
    )


class Turn(Base):
    __tablename__ = "turns"
    __table_args__ = {"sqlite_autoincrement": True}

    id: Mapped[int] = mapped_column(primary_key=True)
    conversation_id: Mapped[int] = mapped_column(
        ForeignKey("conversations.id", ondelete="CASCADE"), index=True
    )
    question: Mapped[str] = mapped_column(String(500))
    engine: Mapped[str] = mapped_column(String(16))
    citations: Mapped[list[dict]] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(default=utc_now)


class ExamPlan(Base):
    __tablename__ = "exam_plans"

    notebook_id: Mapped[int] = mapped_column(ForeignKey("notebooks.id", ondelete="CASCADE"), primary_key=True)
    summary_id: Mapped[int | None] = mapped_column(ForeignKey("summaries.id", ondelete="SET NULL"))
    settings: Mapped[dict] = mapped_column(JSON)


class QuizRun(Base):
    __tablename__ = "quiz_runs"

    notebook_id: Mapped[int] = mapped_column(ForeignKey("notebooks.id", ondelete="CASCADE"), primary_key=True)
    token: Mapped[str] = mapped_column(String(32))
    questions: Mapped[list[dict]] = mapped_column(JSON)
    results: Mapped[list[dict]] = mapped_column(JSON)
    source_ids: Mapped[list[int]] = mapped_column(JSON)
    delayed: Mapped[bool]
    deadline: Mapped[int | None]
    asked_at: Mapped[float]


class Attempt(Base):
    __tablename__ = "attempts"
    __table_args__ = (Index("ix_attempts_book", "notebook_id", "id"), {"sqlite_autoincrement": True})

    id: Mapped[int] = mapped_column(primary_key=True)
    notebook_id: Mapped[int] = mapped_column(ForeignKey("notebooks.id", ondelete="CASCADE"))
    source_id: Mapped[int] = mapped_column(ForeignKey("sources.id", ondelete="CASCADE"), index=True)
    topic: Mapped[str] = mapped_column(String(100))
    question_key: Mapped[str] = mapped_column(String(64))
    details: Mapped[dict] = mapped_column(JSON)
    correct: Mapped[bool]
    confidence: Mapped[int | None]
    seconds: Mapped[int]
    submitted: Mapped[int]


class Flashcard(Base):
    __tablename__ = "flashcards"
    __table_args__ = (UniqueConstraint("notebook_id", "digest"), {"sqlite_autoincrement": True})

    id: Mapped[int] = mapped_column(primary_key=True)
    notebook_id: Mapped[int] = mapped_column(ForeignKey("notebooks.id", ondelete="CASCADE"))
    source_id: Mapped[int | None] = mapped_column(ForeignKey("sources.id", ondelete="CASCADE"), index=True)
    summary_id: Mapped[int | None] = mapped_column(ForeignKey("summaries.id", ondelete="CASCADE"), index=True)
    attempt_id: Mapped[int | None] = mapped_column(ForeignKey("attempts.id", ondelete="CASCADE"), index=True)
    front: Mapped[str] = mapped_column(String(200))
    back: Mapped[str] = mapped_column(Text)
    label: Mapped[str] = mapped_column(String(450))
    edited: Mapped[bool] = mapped_column(default=False)
    digest: Mapped[str] = mapped_column(String(64))
    revision: Mapped[int] = mapped_column(default=1)
    due: Mapped[date]
    interval: Mapped[int] = mapped_column(default=0)
    repetitions: Mapped[int] = mapped_column(default=0)
    ease: Mapped[int] = mapped_column(default=250)


class CardReview(Base):
    __tablename__ = "card_reviews"
    __table_args__ = {"sqlite_autoincrement": True}

    id: Mapped[int] = mapped_column(primary_key=True)
    card_id: Mapped[int] = mapped_column(ForeignKey("flashcards.id", ondelete="CASCADE"), index=True)
    rating: Mapped[str] = mapped_column(String(8))
    reviewed_at: Mapped[datetime] = mapped_column(default=utc_now)
    due: Mapped[date]
    interval: Mapped[int]
    ease: Mapped[int]


class Viva(Base):
    __tablename__ = "vivas"
    __table_args__ = {"sqlite_autoincrement": True}

    id: Mapped[int] = mapped_column(primary_key=True)
    notebook_id: Mapped[int] = mapped_column(ForeignKey("notebooks.id", ondelete="CASCADE"), index=True)
    source_ids: Mapped[list[int]] = mapped_column(JSON)
    settings: Mapped[dict] = mapped_column(JSON)
    queue: Mapped[list[dict]] = mapped_column(JSON)
    turns: Mapped[list[dict]] = mapped_column(JSON)
    level: Mapped[int]
    asked_at: Mapped[float]
    closed: Mapped[bool] = mapped_column(default=False)


class Recording(Base):
    __tablename__ = "recordings"
    __table_args__ = {"sqlite_autoincrement": True}

    id: Mapped[int] = mapped_column(primary_key=True)
    notebook_id: Mapped[int] = mapped_column(ForeignKey("notebooks.id", ondelete="CASCADE"), index=True)
    source_ids: Mapped[list[int]] = mapped_column(JSON)
    title: Mapped[str] = mapped_column(String(200))
    position: Mapped[float] = mapped_column(default=0)
    duration: Mapped[float]
    size: Mapped[int]
    details: Mapped[dict] = mapped_column(JSON, deferred=True)


class Listening(Base):
    __tablename__ = "listening"
    __table_args__ = (Index("ix_listening_time", "recording_id", "played_at"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    recording_id: Mapped[int] = mapped_column(ForeignKey("recordings.id", ondelete="CASCADE"))
    played_at: Mapped[datetime] = mapped_column(default=utc_now)
    milliseconds: Mapped[int]


class AudioTrack(Base):
    __tablename__ = "audio_tracks"

    recording_id: Mapped[int] = mapped_column(ForeignKey("recordings.id", ondelete="CASCADE"), primary_key=True)
    track: Mapped[int] = mapped_column(primary_key=True)
    mp3: Mapped[bytes] = mapped_column(deferred=True)


class Artifact(Base):
    __tablename__ = "artifacts"
    __table_args__ = (UniqueConstraint("series", "version"), {"sqlite_autoincrement": True})

    id: Mapped[int] = mapped_column(primary_key=True)
    notebook_id: Mapped[int] = mapped_column(ForeignKey("notebooks.id", ondelete="CASCADE"), index=True)
    series: Mapped[str] = mapped_column(String(32))
    version: Mapped[int]
    source_ids: Mapped[list[int]] = mapped_column(JSON)
    title: Mapped[str] = mapped_column(String(120))
    kind: Mapped[str] = mapped_column(String(20))
    content: Mapped[dict] = mapped_column(JSON, deferred=True)


class MapDecision(Base):
    __tablename__ = "map_decisions"
    __table_args__ = (UniqueConstraint("user_id", "edge_key"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    edge_key: Mapped[str] = mapped_column(String(64))
    left_id: Mapped[int] = mapped_column(ForeignKey("passages.id", ondelete="CASCADE"), index=True)
    right_id: Mapped[int] = mapped_column(ForeignKey("passages.id", ondelete="CASCADE"), index=True)
    evidence_id: Mapped[int | None] = mapped_column(ForeignKey("passages.id", ondelete="CASCADE"), index=True)
    basis: Mapped[str] = mapped_column(String(20))
    decision: Mapped[str] = mapped_column(String(20))
    correction: Mapped[str] = mapped_column(String(180), default="")


class ExchangeRole(Base):
    __tablename__ = "exchange_roles"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)


class KnowledgePack(Base):
    __tablename__ = "knowledge_packs"
    __table_args__ = (UniqueConstraint("user_id", "digest"), {"sqlite_autoincrement": True})

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    notebook_id: Mapped[int | None] = mapped_column(ForeignKey("notebooks.id", ondelete="CASCADE"))
    digest: Mapped[str] = mapped_column(String(64), index=True)
    state: Mapped[str] = mapped_column(String(12))
    consent_version: Mapped[int] = mapped_column(default=1)
    payload: Mapped[dict] = mapped_column(JSON, deferred=True)
    feedback: Mapped[str] = mapped_column(String(16), default="")
    verdict: Mapped[str] = mapped_column(String(16), default="")
    created_at: Mapped[datetime] = mapped_column(default=utc_now)


class WithdrawnPack(Base):
    __tablename__ = "withdrawn_packs"

    digest: Mapped[str] = mapped_column(String(64), primary_key=True)


class SummaryJob(Base):
    __tablename__ = "summary_jobs"
    __table_args__ = (
        CheckConstraint("state IN ('queued','processing','completed','cancelled','failed','interrupted')"),
        Index("ix_jobs_pending", "state", "created_at"),
        Index("ix_jobs_owner", "user_id", "created_at"),
    )

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    state: Mapped[str] = mapped_column(String(16), default="queued")
    title: Mapped[str] = mapped_column(String(200))
    payload: Mapped[dict] = mapped_column(JSON, deferred=True)
    result: Mapped[dict | None] = mapped_column(JSON, deferred=True)
    error: Mapped[str | None] = mapped_column(String(200))
    attempt: Mapped[int] = mapped_column(default=1)
    created_at: Mapped[datetime] = mapped_column(default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(default=utc_now, onupdate=utc_now)
