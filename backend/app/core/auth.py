"""Minimal shared identity/session layer (STAND-IN for the team's real auth module).

Chat modules depend ONLY on: `User`, `current_user`, `user_from_cookie`, `require_csrf_header`.
If the integration owner ships real auth, replace this file and keep those names.

Demo limitation: sign-in is a persona picker, enabled only when GALINI_DEMO_AUTH=1 (never in production).
Sessions are server-side; the cookie holds a random token, only its SHA-256 is stored.
"""
from __future__ import annotations

from datetime import datetime, timedelta
from typing import NamedTuple

from fastapi import APIRouter, Depends, Request, Response
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import Boolean, DateTime, ForeignKey, String, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.core.database import Base, get_db, iso, utcnow
from app.core.security import hash_token, new_id
from app.shared import audit
from app.shared.errors import AppError

COOKIE_NAME = "galini_session"
SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}
PRO_ROLES = {"lawyer", "counselor", "therapist"}


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    role: Mapped[str] = mapped_column(String(16), nullable=False)  # survivor | lawyer | counselor | therapist
    alias: Mapped[str] = mapped_column(String(80), nullable=False)  # display alias; NOT a legal name
    verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    languages: Mapped[str] = mapped_column(String(80), default="", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)


class AuthSession(Base):
    __tablename__ = "auth_sessions"

    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    last_seen: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    # Module D (Privacy Mode): a locked session is still signed in but every private API returns 423
    # until the PIN is entered. Enforced here, in the shared layer, not just hidden in the UI.
    locked: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)


class Principal(NamedTuple):
    user: "User"
    session: AuthSession


def require_csrf_header(request: Request) -> None:
    """State-changing requests must carry a custom header. Cross-site pages cannot set it without
    a CORS preflight, which our narrow CORS policy refuses. Complements SameSite=Lax cookies."""
    if request.method not in SAFE_METHODS and request.headers.get("x-galini-csrf") != "1":
        raise AppError(403, "CSRF_CHECK_FAILED", "This request could not be verified.")


def _resolve(db: Session, settings, token: str | None) -> Principal | None:
    if not token:
        return None
    row = db.get(AuthSession, hash_token(token))
    if row is None:
        return None
    now = utcnow()
    expired = (
        now - row.last_seen > timedelta(minutes=settings.idle_timeout_minutes)
        or now - row.created_at > timedelta(hours=settings.absolute_session_hours)
    )
    if expired:
        db.delete(row)
        db.commit()
        return None
    row.last_seen = now
    db.commit()
    user = db.get(User, row.user_id)
    return Principal(user, row) if user else None


def _resolve_session(db: Session, settings, token: str | None) -> User | None:
    p = _resolve(db, settings, token)
    return p.user if p else None


def user_from_cookie(app, token: str | None) -> tuple[User, bool] | None:
    """Used by the WebSocket endpoint (no Request object). Returns (user, locked) or None."""
    db = app.state.session_factory()
    try:
        p = _resolve(db, app.state.settings, token)
        return (p.user, p.session.locked) if p else None
    finally:
        db.close()


def principal_allow_locked(request: Request, db: Session = Depends(get_db)) -> Principal:
    """Signed in, locked or not. Only for lock/unlock/me endpoints."""
    p = _resolve(db, request.app.state.settings, request.cookies.get(COOKIE_NAME))
    if p is None:
        raise AppError(401, "UNAUTHENTICATED", "Please sign in to continue.")
    return p


def current_user(p: Principal = Depends(principal_allow_locked)) -> User:
    if p.session.locked:
        raise AppError(423, "SESSION_LOCKED", "Galini is locked. Enter your PIN to continue.")
    return p.user


# ---------------------------------------------------------------- demo auth routes

class _LoginBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    persona_id: str = Field(min_length=1, max_length=40)


router = APIRouter(prefix="/api/v1/auth", tags=["auth (demo stand-in)"], dependencies=[Depends(require_csrf_header)])


def _require_demo(request: Request) -> None:
    if not request.app.state.settings.demo_auth:
        raise AppError(404, "NOT_FOUND", "Not found.")


def _public(u: User) -> dict:
    return {"id": u.id, "role": u.role, "alias": u.alias, "verified": u.verified, "is_demo": u.is_demo}


@router.get("/demo/personas")
def demo_personas(request: Request, db: Session = Depends(get_db)) -> dict:
    _require_demo(request)
    users = db.scalars(select(User).where(User.is_demo.is_(True)).order_by(User.created_at, User.id)).all()
    return {"data": [_public(u) for u in users]}


@router.post("/demo/login")
def demo_login(body: _LoginBody, request: Request, response: Response, db: Session = Depends(get_db)) -> dict:
    _require_demo(request)
    user = db.get(User, body.persona_id)
    if user is None or not user.is_demo:
        raise AppError(404, "NOT_FOUND", "Persona not found.")
    import secrets

    token = secrets.token_urlsafe(32)
    db.add(AuthSession(token_hash=hash_token(token), user_id=user.id))
    audit.record(db, user.id, "auth.login")
    db.commit()
    s = request.app.state.settings
    response.set_cookie(
        COOKIE_NAME, token, httponly=True, secure=s.cookie_secure, samesite="lax",
        max_age=s.absolute_session_hours * 3600, path="/",
    )
    return {"data": _public(user)}


@router.post("/logout")
def logout(request: Request, response: Response, db: Session = Depends(get_db)) -> dict:
    token = request.cookies.get(COOKIE_NAME)
    if token:
        row = db.get(AuthSession, hash_token(token))
        if row is not None:
            audit.record(db, row.user_id, "auth.logout")
            db.delete(row)
            db.commit()
    response.delete_cookie(COOKIE_NAME, path="/")
    return {"data": {"signed_out": True}}


@router.get("/me")
def me(p: Principal = Depends(principal_allow_locked)) -> dict:
    return {"data": {**_public(p.user), "locked": p.session.locked}}


# ---------------------------------------------------------------- demo seed (visibly labelled)

DEMO_USERS = [
    ("usr_demo_survivor", "survivor", "Demo Survivor (demo)", True, "Amharic, English"),
    ("usr_demo_survivor2", "survivor", "Second Demo Survivor (demo)", True, "English"),
    ("usr_demo_lawyer", "lawyer", "Demo Lawyer (demo data)", True, "Amharic, English"),
    ("usr_demo_counselor", "counselor", "Demo Counselor (demo data)", True, "Amharic, Afaan Oromoo"),
    ("usr_demo_therapist", "therapist", "Demo Therapist (demo data)", True, "English"),
    ("usr_demo_unverified", "lawyer", "Demo Unverified Lawyer (demo data)", False, "English"),
]


def seed_demo(db: Session) -> None:
    if db.scalar(select(User.id).limit(1)) is not None:
        return
    for uid, role, alias, verified, langs in DEMO_USERS:
        db.add(User(id=uid, role=role, alias=alias, verified=verified, is_demo=True, languages=langs))
    db.commit()
