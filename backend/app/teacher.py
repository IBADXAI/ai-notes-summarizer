"""Local administrator tool. Never expose teacher assignment as a web endpoint."""

import argparse
from getpass import getpass

from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import ROOT, Settings
from .database import make_engine
from .models import ExchangeRole, User


def assign(db, email, grant):
    user = db.scalar(select(User).filter_by(email=email.strip().lower()))
    if not user:
        raise ValueError("Unknown local account.")
    role = db.get(ExchangeRole, user.id)
    if grant and not role:
        db.add(ExchangeRole(user_id=user.id))
    elif not grant and role:
        db.delete(role)
    db.commit()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["grant", "remove"])
    args = parser.parse_args()
    settings = Settings()
    if not (ROOT/settings.database_path).is_file():
        parser.error("Initialize the local database first.")
    email = getpass("Existing teacher account email (hidden): ")
    engine = make_engine(settings)
    try:
        with Session(engine) as db:
            assign(db, email, args.action == "grant")
        print("Local teacher permission updated.")
    except ValueError as exc:
        parser.error(str(exc))
    finally:
        engine.dispose()


if __name__ == "__main__":
    main()
