from collections.abc import Iterator
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy import URL, Engine, create_engine, event, inspect
from sqlalchemy.orm import Session
from sqlalchemy.schema import CreateColumn

from .config import ROOT, Settings
from .models import Base, Summary


def make_engine(settings: Settings) -> Engine:
    path = ROOT / settings.database_path
    engine = create_engine(
        URL.create("sqlite", database=str(path)),
        connect_args={"check_same_thread": False},
    )

    @event.listens_for(engine, "connect")
    def enable_foreign_keys(connection, _record):
        connection.execute("PRAGMA foreign_keys=ON")

    return engine


def initialize_database(engine: Engine) -> None:
    """Upgrade the original title/content table in place, preserving IDs and ownership."""
    with engine.begin() as connection:
        Base.metadata.create_all(connection)
        existing = {c["name"] for c in inspect(connection).get_columns("summaries")}
        for name in (
            "source_type", "filename", "file_size", "source_word_count",
            "source_character_count", "source_snippet", "key_terms", "key_takeaways",
            "engine_used", "chunk_count", "compression_ratio", "length", "style",
        ):
            if name not in existing:
                column = CreateColumn(Summary.__table__.c[name]).compile(dialect=engine.dialect)
                connection.exec_driver_sql(f"ALTER TABLE summaries ADD COLUMN {column}")


def get_db(request: Request) -> Iterator[Session]:
    with Session(request.app.state.engine, expire_on_commit=False) as db:
        yield db


Database = Annotated[Session, Depends(get_db)]
