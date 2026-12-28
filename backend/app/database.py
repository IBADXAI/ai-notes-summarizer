from collections.abc import Iterator
from pathlib import Path
from typing import Annotated
from uuid import uuid4

from fastapi import Depends, Request
from sqlalchemy import URL, Engine, create_engine, event, inspect
from sqlalchemy.orm import Session
from sqlalchemy.schema import CreateColumn

from .backup import SCHEMA_VERSION, snapshot, validate
from .config import Settings
from .models import Base, Passage, Summary
from .retrieval import vectorize


def make_engine(settings: Settings) -> Engine:
    path = settings.database_file
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    engine = create_engine(
        URL.create("sqlite", database=str(path)),
        connect_args={"check_same_thread": False, "timeout": 15},
        hide_parameters=True,
    )

    @event.listens_for(engine, "connect")
    def enable_foreign_keys(connection, _record):
        connection.execute("PRAGMA foreign_keys=ON")
        connection.execute("PRAGMA secure_delete=ON")

    return engine


def initialize_database(engine: Engine) -> None:
    """Snapshot before DDL and apply the revision in one SQLite transaction."""
    with engine.begin() as connection:
        connection.exec_driver_sql("BEGIN IMMEDIATE")
        raw = connection.connection.driver_connection
        version = validate(raw)
        tables = set(inspect(connection).get_table_names())
        if version < SCHEMA_VERSION and tables:
            path = Path(engine.url.database)
            backup = path.parent / "backups" / f"{path.stem}-v{version}-{uuid4().hex}.db"
            snapshot(path, backup)
        if version == 0:
            _upgrade_legacy(connection)
        if version < 2:
            for name in ("notebooks", "sources", "passages"):
                Base.metadata.tables[name].create(connection, checkfirst=True)
        if version < 3:
            if "vector" not in {c["name"] for c in inspect(connection).get_columns("passages")}:
                connection.exec_driver_sql("ALTER TABLE passages ADD COLUMN vector JSON NOT NULL DEFAULT '{}'")
                rows = connection.exec_driver_sql("SELECT id,text FROM passages")
                for pid, text in rows:
                    connection.execute(Passage.__table__.update().where(Passage.id == pid)
                                       .values(vector=vectorize(text)))
            for name in ("conversations", "conversation_sources", "turns"):
                Base.metadata.tables[name].create(connection, checkfirst=True)
            for action, event_name in (("DELETE", "delete"), ("UPDATE OF notebook_id, fingerprint", "change")):
                connection.exec_driver_sql(f"""
                    CREATE TRIGGER IF NOT EXISTS forget_source_{event_name} BEFORE {action} ON sources
                    BEGIN
                        DELETE FROM conversations WHERE id IN (
                            SELECT conversation_id FROM conversation_sources WHERE source_id=OLD.id
                        );
                    END
                """)
        if version < 4:
            _add_summary_columns(connection, ("original_content", "personal_notes", "duration_ms"))
        if version < 5:
            Base.metadata.tables["exam_plans"].create(connection, checkfirst=True)
            for action, event_name in (("DELETE", "delete"), ("UPDATE OF notebook_id, fingerprint", "change")):
                connection.exec_driver_sql(f"""
                    CREATE TRIGGER IF NOT EXISTS forget_plan_{event_name} BEFORE {action} ON sources
                    BEGIN
                        DELETE FROM exam_plans WHERE notebook_id=OLD.notebook_id AND
                            EXISTS (SELECT 1 FROM json_tree(settings)
                                    WHERE type='integer' AND atom=OLD.id
                                    AND path IN ('$.lectures','$.papers','$.outlines'));
                    END
                """)
        if version < 6:
            for name in ("attempts", "quiz_runs"):
                Base.metadata.tables[name].create(connection, checkfirst=True)
            for action, event_name in (("DELETE", "delete"), ("UPDATE OF notebook_id, fingerprint", "change")):
                connection.exec_driver_sql(f"""
                    CREATE TRIGGER IF NOT EXISTS forget_quiz_{event_name} BEFORE {action} ON sources
                    BEGIN
                        DELETE FROM quiz_runs WHERE notebook_id=OLD.notebook_id
                            AND OLD.id IN (SELECT value FROM json_each(source_ids));
                        DELETE FROM attempts WHERE notebook_id=OLD.notebook_id
                            AND (source_id=OLD.id OR OLD.id IN (SELECT value FROM json_each(details,'$.related')));
                    END
                """)
        if version < 7:
            for name in ("flashcards", "card_reviews"):
                Base.metadata.tables[name].create(connection, checkfirst=True)
            connection.exec_driver_sql("""
                CREATE TRIGGER IF NOT EXISTS forget_cards_change
                BEFORE UPDATE OF notebook_id, fingerprint ON sources
                BEGIN
                    DELETE FROM flashcards WHERE source_id=OLD.id;
                END
            """)
        if version < 8:
            Base.metadata.tables["vivas"].create(connection, checkfirst=True)
            for action, event_name in (("DELETE", "delete"), ("UPDATE OF notebook_id, fingerprint", "change")):
                connection.exec_driver_sql(f"""
                    CREATE TRIGGER IF NOT EXISTS forget_viva_{event_name} BEFORE {action} ON sources
                    BEGIN
                        DELETE FROM vivas WHERE notebook_id=OLD.notebook_id
                            AND OLD.id IN (SELECT value FROM json_each(source_ids));
                    END
                """)
        if version < 9:
            for name in ("recordings", "audio_tracks"):
                Base.metadata.tables[name].create(connection, checkfirst=True)
            for action, event_name in (("DELETE", "delete"), ("UPDATE OF notebook_id, fingerprint", "change")):
                connection.exec_driver_sql(f"""
                    CREATE TRIGGER IF NOT EXISTS forget_audio_{event_name} BEFORE {action} ON sources
                    BEGIN
                        DELETE FROM recordings WHERE notebook_id=OLD.notebook_id
                            AND OLD.id IN (SELECT value FROM json_each(source_ids));
                    END
                """)
        if version < 10:
            Base.metadata.tables["artifacts"].create(connection, checkfirst=True)
            for action, event_name in (("DELETE", "delete"), ("UPDATE OF notebook_id, fingerprint", "change")):
                connection.exec_driver_sql(f"""
                    CREATE TRIGGER IF NOT EXISTS forget_artifacts_{event_name} BEFORE {action} ON sources
                    BEGIN
                        DELETE FROM artifacts WHERE notebook_id=OLD.notebook_id
                            AND OLD.id IN (SELECT value FROM json_each(source_ids));
                    END
                """)
        if version < 11:
            Base.metadata.tables["map_decisions"].create(connection, checkfirst=True)
            connection.exec_driver_sql("""
                CREATE TRIGGER IF NOT EXISTS forget_links_change
                BEFORE UPDATE OF notebook_id, fingerprint ON sources
                BEGIN
                    DELETE FROM map_decisions WHERE EXISTS (
                        SELECT 1 FROM passages WHERE source_id=OLD.id
                        AND id IN (left_id, right_id, evidence_id)
                    );
                END
            """)
        if version < 12:
            for name in ("exchange_roles", "knowledge_packs", "withdrawn_packs"):
                Base.metadata.tables[name].create(connection, checkfirst=True)
        if version < 13:
            Base.metadata.tables["listening"].create(connection, checkfirst=True)
            if "notebook_id" not in {c["name"] for c in inspect(connection).get_columns("summaries")}:
                connection.exec_driver_sql(
                    "ALTER TABLE summaries ADD COLUMN notebook_id INTEGER REFERENCES notebooks(id) ON DELETE SET NULL"
                )
            for table, keys in (
                ("notebooks", "user_id, subject"), ("summaries", "user_id, created_at"),
                ("sources", "notebook_id, created_at"), ("attempts", "notebook_id, submitted"),
                ("card_reviews", "card_id, reviewed_at"),
            ):
                connection.exec_driver_sql(f"CREATE INDEX IF NOT EXISTS ix_insights_{table} ON {table}({keys})")
        if version < 14:
            # Keep the high-water mark after erasure, including on legacy SQLite tables.
            connection.exec_driver_sql(
                "CREATE TABLE IF NOT EXISTS account_counter (singleton INTEGER PRIMARY KEY "
                "CHECK (singleton=1), last_id INTEGER NOT NULL)"
            )
            connection.exec_driver_sql(
                "INSERT OR IGNORE INTO account_counter SELECT 1, COALESCE(MAX(id), 0) FROM users"
            )
        if version < 15:
            Base.metadata.tables["recovery_codes"].create(connection, checkfirst=True)
        for table in Base.metadata.sorted_tables:
            actual = {c["name"] for c in inspect(connection).get_columns(table.name)}
            if set(table.c.keys()) - actual:
                raise ValueError(f"Incomplete schema for {table.name}. Restore a verified backup.")
        if version < SCHEMA_VERSION:
            validate(raw)
            connection.exec_driver_sql(f"PRAGMA user_version={SCHEMA_VERSION}")


def _upgrade_legacy(connection) -> None:
    """Preserve original title/content rows and their timestamps and owners."""
    for name in ("users", "summaries", "login_sessions", "summary_jobs"):
        Base.metadata.tables[name].create(connection, checkfirst=True)
    _add_summary_columns(connection, (
        "source_type", "filename", "file_size", "source_word_count",
        "source_character_count", "source_snippet", "key_terms", "key_takeaways",
        "engine_used", "chunk_count", "compression_ratio", "length", "style",
    ))
    connection.exec_driver_sql(
        "CREATE INDEX IF NOT EXISTS ix_summary_history "
        "ON summaries(user_id, updated_at DESC, id DESC)"
    )


def _add_summary_columns(connection, names):
    existing = {c["name"] for c in inspect(connection).get_columns("summaries")}
    for name in names:
        if name not in existing:
            column = CreateColumn(Summary.__table__.c[name]).compile(dialect=connection.dialect)
            connection.exec_driver_sql(f"ALTER TABLE summaries ADD COLUMN {column}")


def get_db(request: Request) -> Iterator[Session]:
    with Session(request.app.state.engine, expire_on_commit=False) as db:
        yield db


Database = Annotated[Session, Depends(get_db)]
