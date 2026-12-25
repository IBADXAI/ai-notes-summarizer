"""Local SQLite snapshots. A restore always creates a separate database."""

import argparse
import os
import sqlite3
from contextlib import closing
from pathlib import Path
from uuid import uuid4

SCHEMA_VERSION = 12


def validate(db: sqlite3.Connection) -> int:
    version = db.execute("PRAGMA user_version").fetchone()[0]
    if not 0 <= version <= SCHEMA_VERSION:
        raise ValueError("Unsupported database version. Open it with the matching application.")
    if db.execute("PRAGMA quick_check").fetchall() != [("ok",)]:
        raise ValueError("Database integrity check failed.")
    if db.execute("PRAGMA foreign_key_check").fetchone():
        raise ValueError("Database contains broken references.")
    return version


def snapshot(source: Path, destination: Path) -> None:
    """Use SQLite's backup API so committed data in a WAL is included."""
    source = source.resolve(strict=True)
    if destination.exists():
        raise FileExistsError("Choose a new path. Existing files are never overwritten.")
    with closing(sqlite3.connect(source.as_uri() + "?mode=ro", uri=True)) as original:
        validate(original)
        tables = {row[0] for row in original.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        if not tables.intersection({"users", "summaries"}):
            raise ValueError("This does not look like a Nukta database.")
        destination.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        stage = destination.with_name(f".{uuid4().hex}.db")
        with os.fdopen(os.open(stage, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600), "wb"):
            pass
        try:
            with closing(sqlite3.connect(stage)) as copy:
                original.backup(copy)
                validate(copy)
                if copy.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
                    raise ValueError("Backup verification failed.")
            # Atomic publication without replacing an existing destination.
            os.link(stage, destination)
        finally:
            stage.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("backup", "restore"))
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path)
    args = parser.parse_args()
    snapshot(args.source, args.destination)
    print(f"Verified {args.action} complete. The original is unchanged.")


if __name__ == "__main__":
    main()
