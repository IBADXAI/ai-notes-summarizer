from secrets import compare_digest
from time import time
from typing import Annotated
from uuid import uuid4

import bcrypt
import jwt
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .config import Settings
from .database import Database
from .models import LoginSession, RecoveryCode, User
from .recovery import digest, issue
from .schemas import ConfirmPassword, Login, Register, RegistrationOut, ResetPassword, UserOut

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

LEGACY_COOKIE = "notes_session"
SESSION_SECONDS = 12 * 60 * 60
REMEMBER_SECONDS = 30 * 24 * 60 * 60
ALGORITHM = "HS256"
# Do the same bcrypt work for an unknown email as for a wrong password.
DUMMY_HASH = bcrypt.hashpw(b"unused", bcrypt.gensalt())


def start_session(
    db: Session, user: User, response: Response, settings: Settings, remember: bool = False
) -> None:
    now = int(time())
    ttl = REMEMBER_SECONDS if remember else SESSION_SECONDS
    session_id = uuid4().hex
    db.execute(delete(LoginSession).where(LoginSession.expires_at <= now))
    db.add(LoginSession(id=session_id, user_id=user.id, expires_at=now + ttl))
    token = jwt.encode(
        {"sub": str(user.id), "jti": session_id, "iat": now, "exp": now + ttl},
        settings.jwt_secret.get_secret_value(),
        algorithm=ALGORITHM,
    )
    db.commit()
    response.set_cookie(
        settings.session_cookie, token, httponly=True, secure=settings.cookie_secure, samesite="strict",
        path="/api", max_age=ttl if remember else None,
    )


def read_claims(request: Request, name: str) -> dict | None:
    token = request.cookies.get(name)
    if not token:
        return None
    try:
        return jwt.decode(
            token,
            request.app.state.settings.jwt_secret.get_secret_value(),
            algorithms=[ALGORITHM],
            options={"require": ["sub", "jti", "iat", "exp"]},
        )
    except jwt.InvalidTokenError:
        return None


@router.get("/session", response_model=UserOut | None)
def session_user(request: Request, response: Response, db: Database) -> User | None:
    settings = request.app.state.settings
    response.headers["X-Nukta-Workspace"] = settings.workspace
    name = settings.session_cookie
    claims = read_claims(request, name if name in request.cookies else LEGACY_COOKIE)
    if not claims:
        return None
    return db.scalar(
        select(User).join(LoginSession).where(
            User.id == claims["sub"],
            LoginSession.id == claims["jti"],
            LoginSession.expires_at > int(time()),
        )
    )


def current_user(user: Annotated[User | None, Depends(session_user)]) -> User:
    if user is None:
        raise HTTPException(401, "Please log in to continue.")
    return user


CurrentUser = Annotated[User, Depends(current_user)]


@router.post("/register", status_code=201, response_model=RegistrationOut)
def register(data: Register, request: Request, response: Response, db: Database):
    password_hash = bcrypt.hashpw(
        data.password.get_secret_value().encode(), bcrypt.gensalt()
    ).decode()
    connection = db.connection()
    connection.exec_driver_sql("BEGIN IMMEDIATE")
    account_id = connection.exec_driver_sql(
        "UPDATE account_counter SET last_id=max(last_id, (SELECT COALESCE(MAX(id),0) FROM users))+1 "
        "WHERE singleton=1 RETURNING last_id"
    ).scalar_one()
    user = User(id=account_id, name=data.name, email=data.email, password_hash=password_hash)
    db.add(user)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "An account with this email already exists.") from None
    code = issue(db, user.id)
    start_session(db, user, response, request.app.state.settings)
    return RegistrationOut(**UserOut.model_validate(user).model_dump(), recovery_code=code)


@router.post("/login", response_model=UserOut)
def login(data: Login, request: Request, response: Response, db: Database):
    # Serialize verification and session creation against a concurrent password reset.
    db.connection().exec_driver_sql("BEGIN IMMEDIATE")
    user = db.scalar(select(User).where(User.email == data.email))
    expected = user.password_hash.encode() if user else DUMMY_HASH
    matches = bcrypt.checkpw(data.password.get_secret_value().encode(), expected)
    if not user or not matches:
        raise HTTPException(401, "Incorrect email or password.")
    start_session(db, user, response, request.app.state.settings, data.remember_me)
    return user


@router.post("/recovery-code")
def rotate_code(data: ConfirmPassword, user: CurrentUser, db: Database):
    db.connection().exec_driver_sql("BEGIN IMMEDIATE")
    db.refresh(user)
    if not bcrypt.checkpw(data.password.get_secret_value().encode(), user.password_hash.encode()):
        raise HTTPException(403, "Check your current password.")
    code = issue(db, user.id)
    db.commit()
    return {"recovery_code": code}


@router.post("/reset-password")
def reset_password(data: ResetPassword, db: Database):
    # Match and replace in one write transaction so two requests cannot redeem the same code.
    db.connection().exec_driver_sql("BEGIN IMMEDIATE")
    row = db.execute(select(User, RecoveryCode).join(RecoveryCode)
                     .where(User.email == data.email)).first()
    expected = row[1].digest if row else "0" * 64
    matches = compare_digest(digest(data.code.get_secret_value()), expected)
    if (not row or not matches or
            (row[1].expires_at is not None and row[1].expires_at <= int(time()))):
        raise HTTPException(400, "Check the email and recovery code. The code may have expired or been used.")
    user = row[0]
    password = data.password.get_secret_value().encode()
    if bcrypt.checkpw(password, user.password_hash.encode()):
        raise HTTPException(422, "Choose a different password.")
    user.password_hash = bcrypt.hashpw(password, bcrypt.gensalt()).decode()
    replacement = issue(db, user.id)
    db.execute(delete(LoginSession).where(LoginSession.user_id == user.id))
    db.commit()
    return {"recovery_code": replacement}


@router.get("/me", response_model=UserOut)
def me(user: CurrentUser):
    return user


@router.post("/logout", status_code=204)
def logout(request: Request, response: Response, db: Database):
    settings = request.app.state.settings
    for name in (settings.session_cookie, LEGACY_COOKIE):
        claims = read_claims(request, name)
        if claims:
            db.execute(delete(LoginSession).where(LoginSession.id == claims["jti"]))
        if claims or name == settings.session_cookie:
            response.delete_cookie(name, path="/api", httponly=True,
                                   secure=settings.cookie_secure, samesite="strict")
    db.commit()
