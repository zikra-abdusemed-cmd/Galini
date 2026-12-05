"""Minimal shared identity/session layer (STAND-IN for the team's real auth module).

Chat modules depend ONLY on: `User`, `current_user`, `user_from_cookie`, `require_csrf_header`.
If the integration owner ships real auth, replace this file and keep those names.

Demo limitation: sign-in is a persona picker, enabled only when GALINI_DEMO_AUTH=1 (never in production).
Sessions are server-side; the cookie holds a random token, only its SHA-256 is stored.
"""
from __future__ import annotations

from datetime import datetime, timedelta
import hashlib
import hmac
import os
import smtplib
import secrets
from threading import Lock
from time import monotonic
from email.message import EmailMessage
from typing import NamedTuple

from fastapi import APIRouter, Depends, Request, Response
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import Boolean, DateTime, ForeignKey, String, select, delete
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.core.database import Base, get_db, iso, utcnow
from app.core.security import hash_password, hash_token, new_id, verify_password
from app.shared import audit
from app.shared.errors import AppError

COOKIE_NAME = "galini_session"
SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}
PRO_ROLES = {"lawyer", "counselor", "therapist"}


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(40), primary_key=True, default=lambda: new_id("usr"))
    role: Mapped[str] = mapped_column(String(16), nullable=False, default="survivor")
    alias: Mapped[str] = mapped_column(String(80), nullable=False, default="Galini user")
    verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    languages: Mapped[str] = mapped_column(String(80), default="English, Amharic", nullable=False)
    email: Mapped[str | None] = mapped_column(String(320), unique=True, index=True, nullable=True)
    password_hash: Mapped[str | None] = mapped_column(String(255), nullable=True)
    display_name: Mapped[str | None] = mapped_column(String(80), nullable=True)
    pin_hash: Mapped[str | None] = mapped_column(String(255), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)


class AuthSession(Base):
    __tablename__ = "auth_sessions"

    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    id: Mapped[str] = mapped_column(String(40), unique=True, index=True, default=lambda: new_id("ses"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True, nullable=False)
    csrf_token: Mapped[str] = mapped_column(String(64), default=lambda: secrets.token_urlsafe(32), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    last_seen: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    last_seen_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    locked: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)


class PasswordResetToken(Base):
    __tablename__ = "password_reset_tokens"

    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)


class Principal(NamedTuple):
    user: "User"
    session: AuthSession


def require_csrf_header(request: Request) -> None:
    """Validate browser origins and require a CSRF header for session writes."""
    if request.method in SAFE_METHODS:
        return
    origin = request.headers.get("origin")
    if origin is not None and origin not in request.app.state.settings.allowed_origins:
        raise AppError(403, "CSRF_REJECTED", "This request could not be verified.")
    if request.url.path.endswith(("/register", "/login", "/forgot-password", "/reset-password")):
        return
    header = request.headers.get("x-galini-csrf") or request.headers.get("x-csrf-token")
    token = request.cookies.get("galini_csrf")
    session_token = request.cookies.get(COOKIE_NAME)
    if not session_token:
        return
    if header == "1":
        # Browsers cannot send a custom header across origins without CORS preflight.
        return
    if header and token and hmac.compare_digest(header.encode(), token.encode()):
        with request.app.state.session_factory() as db:
            session = db.get(AuthSession, hash_token(session_token))
            if session and session.csrf_token and hmac.compare_digest(token.encode(), session.csrf_token.encode()):
                return
    raise AppError(403, "CSRF_REJECTED", "This request could not be verified.")


def _session_expired(row: AuthSession, settings, now: datetime) -> bool:
    return (
        (row.expires_at is not None and row.expires_at <= now)
        or now - row.last_seen >= timedelta(minutes=settings.idle_timeout_minutes)
        or now - row.created_at >= timedelta(hours=settings.absolute_session_hours)
    )


def socket_session_close_code(app, token_hash: str) -> int | None:
    """Recheck a live socket without extending the session or deleting rows."""
    with app.state.session_factory() as db:
        row = db.get(AuthSession, token_hash)
        if row is None or _session_expired(row, app.state.settings, utcnow()):
            return 4401
        return 4423 if row.locked else None


def _resolve(db: Session, settings, token: str | None) -> Principal | None:
    if not token:
        return None
    row = db.get(AuthSession, hash_token(token))
    if row is None:
        return None
    now = utcnow()
    if _session_expired(row, settings, now):
        revoke_recent_reauth(row.id)
        db.delete(row)
        db.commit()
        return None
    row.last_seen = now
    row.last_seen_at = now
    row.expires_at = now + timedelta(minutes=settings.idle_timeout_minutes)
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


AuthContext = Principal
get_auth_context = principal_allow_locked


def require_unlocked(ctx: Principal = Depends(principal_allow_locked)) -> Principal:
    if ctx.session.locked:
        raise AppError(423, "SESSION_LOCKED", "This session is locked.")
    return ctx


_reauth_at: dict[str, float] = {}
_reauth_lock = Lock()
_REAUTH_SECONDS = 300


def mark_reauthenticated(session_id: str) -> None:
    now = monotonic()
    with _reauth_lock:
        for key, stamp in tuple(_reauth_at.items()):
            if now - stamp >= _REAUTH_SECONDS:
                del _reauth_at[key]
        _reauth_at[session_id] = now


def revoke_recent_reauth(session_id: str) -> None:
    with _reauth_lock:
        _reauth_at.pop(session_id, None)


def require_recent_reauth(ctx: Principal = Depends(require_unlocked)) -> Principal:
    with _reauth_lock:
        stamp = _reauth_at.get(ctx.session.id)
        valid = stamp is not None and monotonic() - stamp < _REAUTH_SECONDS
        if not valid:
            _reauth_at.pop(ctx.session.id, None)
    if not valid:
        raise AppError(403, "REAUTH_REQUIRED", "Please sign in again before this sensitive action.")
    return ctx


# ---------------------------------------------------------------- shared authentication routes

router = APIRouter(prefix="/api/v1/auth", tags=["auth"], dependencies=[Depends(require_csrf_header)])


class RegisterBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: str = Field(min_length=5, max_length=320)
    password: str = Field(min_length=10, max_length=128)
    display_name: str | None = Field(default=None, max_length=80)

    @field_validator("email")
    @classmethod
    def valid_email(cls, value: str) -> str:
        value = value.strip().lower()
        if "@" not in value or value.startswith("@") or value.endswith("@"):
            raise ValueError("A valid email address is required.")
        return value


class LoginBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: str = Field(min_length=5, max_length=320)
    password: str = Field(min_length=1, max_length=128)


class ForgotPasswordBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: str = Field(min_length=5, max_length=320)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        value = value.strip().lower()
        if "@" not in value or value.startswith("@") or value.endswith("@"):
            raise ValueError("A valid email address is required.")
        return value


class ResetPasswordBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    token: str = Field(min_length=32, max_length=128)
    password: str = Field(min_length=10, max_length=128)


def _send_password_reset(email: str, token: str) -> None:
    """Send via configured SMTP. Never log or expose the bearer token."""
    host = os.environ.get("GALINI_SMTP_HOST", "").strip()
    if not host:
        return
    from_addr = os.environ.get("GALINI_SMTP_FROM", "").strip()
    frontend = os.environ.get("GALINI_PUBLIC_URL", "").strip().rstrip("/")
    if not from_addr or not frontend:
        return
    port = int(os.environ.get("GALINI_SMTP_PORT", "587"))
    msg = EmailMessage()
    msg["Subject"] = "Reset your Galini password"
    msg["From"] = from_addr
    msg["To"] = email
    msg.set_content(
        "A password reset was requested for your Galini account. "
        "If you requested this, open this link within 30 minutes:\n\n"
        f"{frontend}/reset-password?token={token}\n\n"
        "If you did not request this, you can ignore this message."
    )
    with smtplib.SMTP(host, port, timeout=10) as smtp:
        if os.environ.get("GALINI_SMTP_STARTTLS", "1") == "1":
            smtp.starttls()
        username = os.environ.get("GALINI_SMTP_USER", "")
        password = os.environ.get("GALINI_SMTP_PASSWORD", "")
        if username:
            smtp.login(username, password)
        smtp.send_message(msg)


def _set_session_cookies(response: Response, raw_token: str, csrf_token: str, settings) -> None:
    response.set_cookie(COOKIE_NAME, raw_token, httponly=True, secure=settings.cookie_secure,
                        samesite="lax", max_age=settings.absolute_session_hours * 3600, path="/")
    response.set_cookie("galini_csrf", csrf_token, httponly=False, secure=settings.cookie_secure,
                        samesite="lax", max_age=settings.absolute_session_hours * 3600, path="/")


def _start_session(db: Session, user: User, settings) -> tuple[str, AuthSession]:
    raw = secrets.token_urlsafe(32)
    session = AuthSession(token_hash=hash_token(raw), user_id=user.id, csrf_token=secrets.token_urlsafe(32),
                          expires_at=utcnow() + timedelta(minutes=settings.idle_timeout_minutes))
    db.add(session)
    return raw, session


def _account_payload(user: User, csrf_token: str | None = None) -> dict:
    return {"id": user.id, "email": user.email, "display_name": user.display_name or user.alias,
            "alias": user.alias, "role": user.role, "verified": user.verified, "is_demo": user.is_demo,
            "csrf_token": csrf_token}


@router.post("/register")
def register(body: RegisterBody, request: Request, response: Response, db: Session = Depends(get_db)):
    existing = db.scalar(select(User).where(User.email == body.email))
    if existing:
        raise AppError(409, "EMAIL_IN_USE", "An account with that email already exists.")
    user = User(email=body.email, password_hash=hash_password(body.password), display_name=body.display_name,
                alias=body.display_name or "Galini user", role="survivor", is_demo=False)
    db.add(user)
    db.flush()
    settings = request.app.state.settings
    raw, session = _start_session(db, user, settings)
    audit.record(db, user.id, "auth.register")
    db.commit()
    _set_session_cookies(response, raw, session.csrf_token, settings)
    return {"data": _account_payload(user, session.csrf_token)}


@router.post("/login")
def login(body: LoginBody, request: Request, response: Response, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == body.email.strip().lower()))
    if user is None or not verify_password(body.password, user.password_hash):
        audit.record(db, None, "auth.login_failed", meta={"email_present": bool(user)})
        db.commit()
        raise AppError(401, "INVALID_CREDENTIALS", "The email or password is not correct.")
    settings = request.app.state.settings
    raw, session = _start_session(db, user, settings)
    audit.record(db, user.id, "auth.login")
    db.commit()
    _set_session_cookies(response, raw, session.csrf_token, settings)
    return {"data": _account_payload(user, session.csrf_token)}


@router.post("/forgot-password")
def forgot_password(body: ForgotPasswordBody, db: Session = Depends(get_db)):
    # Uniform response for existing and unknown addresses prevents account enumeration.
    user = db.scalar(select(User).where(User.email == body.email))
    if user and not user.is_demo and user.password_hash:
        now = utcnow()
        recent = db.scalar(select(PasswordResetToken).where(
            PasswordResetToken.user_id == user.id,
            PasswordResetToken.created_at > now - timedelta(minutes=2),
        ))
        if recent:
            return {"data": {"message": "If an account exists for that email, password reset instructions will be sent."}}
        db.execute(delete(PasswordResetToken).where(
            (PasswordResetToken.user_id == user.id) | (PasswordResetToken.expires_at < now)
        ))
        raw = secrets.token_urlsafe(32)
        db.add(PasswordResetToken(token_hash=hashlib.sha256(raw.encode()).hexdigest(),
                                  user_id=user.id, expires_at=now + timedelta(minutes=30)))
        db.commit()
        try:
            _send_password_reset(user.email, raw)
        except Exception:
            # Do not return a different response or leak SMTP details to the requester.
            pass
    return {"data": {"message": "If an account exists for that email, password reset instructions will be sent."}}


@router.post("/reset-password")
def reset_password(body: ResetPasswordBody, db: Session = Depends(get_db)):
    token_hash = hashlib.sha256(body.token.encode()).hexdigest()
    record = db.get(PasswordResetToken, token_hash)
    now = utcnow()
    if record is None or record.expires_at < now:
        if record is not None:
            db.delete(record)
            db.commit()
        raise AppError(400, "RESET_LINK_INVALID", "This password reset link is invalid or expired. Request a new one.")
    user = db.get(User, record.user_id)
    if user is None or user.is_demo:
        db.delete(record)
        db.commit()
        raise AppError(400, "RESET_LINK_INVALID", "This password reset link is invalid or expired. Request a new one.")
    # Conditional deletion makes the token single-use even for concurrent submissions.
    consumed = db.execute(delete(PasswordResetToken).where(
        PasswordResetToken.token_hash == token_hash,
        PasswordResetToken.expires_at >= now,
    ))
    if consumed.rowcount != 1:
        db.rollback()
        raise AppError(400, "RESET_LINK_INVALID", "This password reset link is invalid or expired. Request a new one.")
    user.password_hash = hash_password(body.password)
    db.execute(delete(PasswordResetToken).where(PasswordResetToken.user_id == user.id))
    db.execute(delete(AuthSession).where(AuthSession.user_id == user.id))
    audit.record(db, user.id, "auth.password_reset")
    db.commit()
    return {"data": {"password_reset": True}}


class ReauthBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    password: str = Field(min_length=1, max_length=128)


@router.post("/reauthenticate")
def reauthenticate(body: ReauthBody, ctx: Principal = Depends(require_unlocked), db: Session = Depends(get_db)):
    if not verify_password(body.password, ctx.user.password_hash):
        audit.record(db, ctx.user.id, "auth.reauth_failed")
        db.commit()
        raise AppError(401, "INVALID_CREDENTIALS", "The password is not correct.")
    mark_reauthenticated(ctx.session.id)
    audit.record(db, ctx.user.id, "auth.reauthenticated")
    db.commit()
    return {"data": {"reauthenticated": True, "window_minutes": 5}}


# ---------------------------------------------------------------- demo auth routes

class _LoginBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    persona_id: str = Field(min_length=1, max_length=40)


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
    s = request.app.state.settings
    token, session = _start_session(db, user, s)
    audit.record(db, user.id, "auth.login")
    db.commit()
    csrf = session.csrf_token
    _set_session_cookies(response, token, csrf, s)
    return {"data": {**_public(user), "csrf_token": csrf}}


@router.post("/logout")
async def logout(request: Request, response: Response, db: Session = Depends(get_db)) -> dict:
    token = request.cookies.get(COOKIE_NAME)
    if token:
        token_hash = hash_token(token)
        await run_in_threadpool(_revoke_session, db, token_hash)
        await request.app.state.hub.close_session(token_hash, 4401)
    response.delete_cookie(COOKIE_NAME, path="/")
    response.delete_cookie("galini_csrf", path="/")
    return {"data": {"signed_out": True}}


def _revoke_session(db: Session, token_hash: str) -> None:
    row = db.get(AuthSession, token_hash)
    if row is not None:
        audit.record(db, row.user_id, "auth.logout")
        db.delete(row)
        db.commit()
        revoke_recent_reauth(row.id)


@router.get("/me")
def me(response: Response, p: Principal = Depends(principal_allow_locked)) -> dict:
    response.headers["Cache-Control"] = "private, no-store"
    return {"data": {**_public(p.user), **_account_payload(p.user, p.session.csrf_token), "locked": p.session.locked}}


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
    if db.scalar(select(User.id).limit(1)) is None:
        for uid, role, alias, verified, langs in DEMO_USERS:
            db.add(User(id=uid, role=role, alias=alias, verified=verified, is_demo=True, languages=langs, email=None))
    from app.core.models import Provider
    if db.scalar(select(Provider.id).limit(1)) is None:
        providers = [
            Provider(id="provider_demo_legal", name="Demo Legal Support Listing", service_type="legal",
                     description="Demonstration-only legal information listing.", service_area="Ethiopia (demo)",
                     languages="English, Amharic", contact_method="Demo request form", availability="Demo availability",
                     accessibility="Ask about accessibility", verified=False, demonstration=True),
            Provider(id="provider_demo_counseling", name="Demo Counseling Support Listing", service_type="counseling",
                     description="Demonstration-only psychosocial support listing.", service_area="Ethiopia (demo)",
                     languages="English, Amharic", contact_method="Demo request form", availability="Demo availability",
                     accessibility="Ask about accessibility", verified=False, demonstration=True),
        ]
        db.add_all(providers)
    db.commit()
