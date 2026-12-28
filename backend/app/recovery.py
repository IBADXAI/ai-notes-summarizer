"""Offline recovery shared by the authenticated app and a local Windows administrator."""
import argparse
import ctypes
import os
import secrets
import sys
from hashlib import sha256
from pathlib import Path
from time import time

from pydantic import EmailStr, TypeAdapter
from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import Settings
from .academic_start import select_database
from .database import initialize_database, make_engine
from .models import RecoveryCode, User

ADMIN_SECONDS = 15 * 60


def digest(code: str) -> str:
    compact = code.strip().replace("-", "").replace(" ", "").upper()
    return sha256(compact.encode("utf-8")).hexdigest()


def issue(db: Session, user_id: int, *, temporary: bool = False) -> str:
    raw = secrets.token_hex(16).upper()
    code = "-".join(raw[i:i + 4] for i in range(0, len(raw), 4))
    expires = int(time()) + ADMIN_SECONDS if temporary else None
    db.merge(RecoveryCode(user_id=user_id, digest=digest(code), expires_at=expires))
    return code


def elevated() -> bool:
    return os.name == "nt" and bool(ctypes.windll.shell32.IsUserAnAdmin())


def admin_recovery(settings: Settings) -> None:
    if not elevated() or not sys.stdin.isatty() or not sys.stdout.isatty():
        raise PermissionError("Use an interactive PowerShell window running as Administrator.")
    select_database(settings, settings.database_file)
    print("Verify the owner in person against an independent record before issuing a code.")
    email = TypeAdapter(EmailStr).validate_python(input("Account email: ").strip()).lower()
    if input("Type VERIFIED to replace their code for 15 minutes: ") != "VERIFIED":
        print("Cancelled. No changes made.")
        return
    engine = make_engine(settings)
    try:
        initialize_database(engine)
        with Session(engine) as db:
            db.connection().exec_driver_sql("BEGIN IMMEDIATE")
            user_id = db.scalar(select(User.id).where(User.email == email))
            if user_id is None:
                raise ValueError("That account is not in this workspace.")
            code = issue(db, user_id, temporary=True)
            db.commit()
        print("Give the owner this one-use code privately. Close this console afterwards.")
        print(code)
    finally:
        engine.dispose()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--database", type=Path, required=True)
    args = parser.parse_args()
    try:
        admin_recovery(Settings(database_path=args.database.resolve()))
    except PermissionError as exc:
        parser.exit(1, f"{exc}\n")
    except (ValueError, OSError, EOFError):
        parser.exit(1, "Check the workspace, settings, email and account. No code issued.\n")


if __name__ == "__main__":
    main()
