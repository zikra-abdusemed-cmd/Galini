"""Shared account and session authentication.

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
import urllib.error
import urllib.request
import json
from email.message import EmailMessage
from typing import NamedTuple

from fastapi import APIRouter, Depends, Request, Response
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import Boolean, DateTime, ForeignKey, String, select, delete
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.core.config import get_settings
from app.core.database import Base, get_db, iso, utcnow
from app.core.roles import PRO_ROLES, account_verified, can_use_chat
from app.core.security import hash_password, hash_token, new_id, new_token, session_expiry, verify_password
from app.shared import audit
from app.shared.errors import AppError

COOKIE_NAME = "galini_session"
SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(40), primary_key=True, default=lambda: new_id("usr"))
    role: Mapped[str] = mapped_column(String(16), nullable=False, default="survivor")
    alias: Mapped[str] = mapped_column(String(80), nullable=False, default="Galini user")
    verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    verified_professional_role: Mapped[str | None] = mapped_column(String(16), nullable=True)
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
    """Require the session-bound CSRF token, while accepting the demo test marker."""
    _check_csrf(request, allow_demo_marker=True)


def require_session_csrf(request: Request) -> None:
    _check_csrf(request, allow_demo_marker=False)


def _check_csrf(request: Request, *, allow_demo_marker: bool) -> None:
    if request.method in SAFE_METHODS or request.url.path.endswith(("/register", "/login", "/forgot-password", "/reset-password", "/assistant/guidance")):
        return
    header = request.headers.get("x-galini-csrf") or request.headers.get("x-csrf-token")
    token = request.cookies.get("galini_csrf")
    session_token = request.cookies.get(COOKIE_NAME)
    if not session_token:
        return
    valid_session_token = False
    if session_token and token:
        db = request.app.state.session_factory()
        try:
            session = db.get(AuthSession, hash_token(session_token))
            valid_session_token = bool(session and hmac.compare_digest(token, session.csrf_token))
        finally:
            db.close()
    demo_marker = allow_demo_marker and header == "1" and request.app.state.settings.demo_auth
    if not demo_marker and not (header and valid_session_token and hmac.compare_digest(header, token or "")):
        raise AppError(403, "CSRF_REJECTED", "This request could not be verified.")


def _resolve(db: Session, settings, token: str | None, *, touch: bool = True) -> Principal | None:
    if not token:
        return None
    row = db.get(AuthSession, hash_token(token))
    if row is None:
        return None
    now = utcnow()
    expired = (
        (row.expires_at is not None and row.expires_at < now)
        or now - row.last_seen > timedelta(minutes=settings.idle_timeout_minutes)
        or now - row.created_at > timedelta(hours=settings.absolute_session_hours)
    )
    if expired:
        if touch:
            db.delete(row)
            db.commit()
        return None
    user = db.get(User, row.user_id)
    if user is None or (user.is_demo and not settings.demo_auth):
        return None
    if touch:
        row.last_seen = now
        row.last_seen_at = now
        row.expires_at = session_expiry()
        db.commit()
    return Principal(user, row)


def _resolve_session(db: Session, settings, token: str | None) -> User | None:
    p = _resolve(db, settings, token)
    return p.user if p else None


def user_from_cookie(app, token: str | None, *, touch: bool = True) -> tuple[User, bool] | None:
    """Used by the WebSocket endpoint (no Request object). Returns (user, locked) or None."""
    db = app.state.session_factory()
    try:
        p = _resolve(db, app.state.settings, token, touch=touch)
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


def require_chat_user(user: User = Depends(current_user)) -> User:
    if not can_use_chat(user):
        raise AppError(403, "FORBIDDEN", "Chat is available to survivors and verified professionals.")
    return user


AuthContext = Principal
get_auth_context = principal_allow_locked


def require_unlocked(ctx: Principal = Depends(principal_allow_locked)) -> Principal:
    if ctx.session.locked:
        raise AppError(423, "SESSION_LOCKED", "This session is locked.")
    return ctx


def require_admin(ctx: Principal = Depends(require_unlocked)) -> Principal:
    if ctx.user.role != "admin" or ctx.user.is_demo:
        raise AppError(403, "ADMIN_REQUIRED", "Administrator access is required.")
    return ctx


_reauth_at: dict[str, float] = {}
def mark_reauthenticated(session_id: str) -> None:
    _reauth_at[session_id] = utcnow().timestamp()


def require_recent_reauth(ctx: Principal = Depends(require_unlocked)) -> Principal:
    stamp = _reauth_at.get(ctx.session.id)
    if stamp is None or utcnow().timestamp() - stamp > 300:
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


class CallbackBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    access_token: str = Field(min_length=20, max_length=4096)


@router.post("/callback")
def auth_callback(body: CallbackBody, request: Request, response: Response, db: Session = Depends(get_db)):
    settings = request.app.state.settings
    if not settings.supabase_auth_enabled:
        raise AppError(404, "NOT_FOUND", "Not found.")
    req = urllib.request.Request(settings.supabase_auth_url.rstrip("/") + "/auth/v1/user", headers={
        "apikey": settings.supabase_anon_key, "Authorization": "Bearer " + body.access_token,
    })
    try:
        with urllib.request.urlopen(req, timeout=12) as provider_response:
            remote_user = json.loads(provider_response.read())
    except Exception as exc:
        raise AppError(401, "EMAIL_NOT_VERIFIED", "This verification link is invalid or expired. Request a new one.") from exc
    if not remote_user.get("email_confirmed_at"):
        raise AppError(403, "EMAIL_NOT_VERIFIED", "Verify your email before signing in.")
    metadata = remote_user.get("user_metadata") or {}
    user = _upsert_supabase_user(db, remote_user, metadata.get("display_name"))
    raw, session = _start_session(db, user)
    audit.record(db, user.id, "auth.email_verified")
    db.commit()
    _set_session_cookies(response, raw, session.csrf_token, settings)
    return {"data": _account_payload(user, session.csrf_token)}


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
    token: str = Field(default="", max_length=128)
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


def _start_session(db: Session, user: User) -> tuple[str, AuthSession]:
    raw = secrets.token_urlsafe(32)
    session = AuthSession(token_hash=hash_token(raw), user_id=user.id, csrf_token=secrets.token_urlsafe(32),
                          expires_at=session_expiry())
    db.add(session)
    return raw, session


def _account_payload(user: User, csrf_token: str | None = None) -> dict:
    return {"id": user.id, "email": user.email, "display_name": user.display_name or user.alias,
            "alias": user.alias, "role": user.role, "verified": account_verified(user), "is_demo": user.is_demo,
            "csrf_token": csrf_token}


def _supabase_auth(request: Request, operation: str, payload: dict) -> dict:
    """Call Supabase Auth without exposing credentials or provider errors to clients."""
    settings = request.app.state.settings
    if not settings.supabase_auth_enabled or not settings.supabase_auth_url or not settings.supabase_anon_key:
        raise AppError(503, "AUTH_NOT_CONFIGURED", "Account sign-in is temporarily unavailable.")
    url = settings.supabase_auth_url.rstrip("/") + "/auth/v1/" + operation
    data = json.dumps(payload).encode()
    req = urllib.request.Request(url, data=data, method="POST", headers={
        "Content-Type": "application/json", "apikey": settings.supabase_anon_key,
    })
    try:
        with urllib.request.urlopen(req, timeout=12) as response:
            return json.loads(response.read())
    except urllib.error.HTTPError as exc:
        try:
            error = json.loads(exc.read())
        except Exception:
            error = {}
        code = str(error.get("code") or error.get("error_code") or "")
        if operation == "signup" and code in {"user_already_exists", "email_exists"}:
            raise AppError(409, "EMAIL_IN_USE", "An account with that email already exists.") from exc
        if operation == "token?grant_type=password" and code in {"email_not_confirmed"}:
            raise AppError(403, "EMAIL_NOT_VERIFIED", "Verify your email before signing in.") from exc
        if operation == "token?grant_type=password" and exc.code in {400, 401}:
            raise AppError(401, "INVALID_CREDENTIALS", "The email or password is not correct.") from exc
        raise AppError(503, "AUTH_PROVIDER_ERROR", "Account sign-in is temporarily unavailable.") from exc
    except (urllib.error.URLError, TimeoutError, ValueError) as exc:
        raise AppError(503, "AUTH_PROVIDER_ERROR", "Account sign-in is temporarily unavailable.") from exc


def _upsert_supabase_user(
    db: Session,
    auth_user: dict,
    display_name: str | None = None,
    *,
    email_verified: bool | None = None,
) -> User:
    email = str(auth_user.get("email", "")).strip().lower()
    if not email or not auth_user.get("id"):
        raise AppError(503, "AUTH_PROVIDER_ERROR", "Account sign-in is temporarily unavailable.")
    user = db.scalar(select(User).where(User.email == email))
    if user is None:
        user = User(email=email, display_name=display_name, alias=display_name or "Galini user",
                    role="survivor", is_demo=False, verified=bool(auth_user.get("email_confirmed_at")))
        db.add(user)
    elif user.is_demo:
        raise AppError(409, "EMAIL_IN_USE", "An account with that email already exists.")
    # A verified Supabase identity with the same email proves control of the
    # mailbox. Preserve the existing Galini user ID and all owned data, while
    # dropping the legacy password hash so future reauthentication uses Supabase.
    elif user.password_hash:
        raise AppError(409, "ACCOUNT_MIGRATION_REQUIRED", "This account needs to be migrated before Supabase sign-in.")
    if user.role != "survivor" and not auth_user.get("email_confirmed_at"):
        raise AppError(403, "EMAIL_NOT_VERIFIED", "Verify your email before signing in.")
    # A successful password grant proves Supabase permits survivor sign-in when
    # email confirmation is disabled; provider/admin roles still require it.
    user.verified = (bool(auth_user.get("email_confirmed_at"))
                     if email_verified is None else email_verified)
    # User.id is generated by SQLAlchemy on INSERT, so flush before creating the
    # dependent AuthSession (whose user_id is NOT NULL and has a foreign key).
    db.flush()
    return user


@router.post("/register")
def register(body: RegisterBody, request: Request, response: Response, db: Session = Depends(get_db)):
    if request.app.state.settings.supabase_auth_enabled:
        frontend = os.environ.get("GALINI_PUBLIC_URL", "http://localhost:3000").rstrip("/")
        result = _supabase_auth(request, "signup", {
            "email": body.email, "password": body.password,
            "data": {"display_name": body.display_name} if body.display_name else {},
            "options": {"email_redirect_to": frontend + "/auth/callback"},
        })
        remote_user = result.get("user") or {}
        # Supabase returns a session immediately when Confirm Email is disabled;
        # with confirmation enabled it returns no session until the email link is used.
        # GoTrue's REST response may flatten the session fields instead of
        # nesting them as the supabase-js client does.
        signup_session = result.get("session") or (result if result.get("access_token") else None)
        if not remote_user.get("email_confirmed_at") and not signup_session:
            return {"data": {"verification_required": True}}
        user = _upsert_supabase_user(
            db, remote_user, body.display_name,
            email_verified=bool(remote_user.get("email_confirmed_at") or signup_session),
        )
        raw, session = _start_session(db, user)
        audit.record(db, user.id, "auth.register")
        db.commit()
        _set_session_cookies(response, raw, session.csrf_token, request.app.state.settings)
        return {"data": _account_payload(user, session.csrf_token)}
    existing = db.scalar(select(User).where(User.email == body.email))
    if existing:
        raise AppError(409, "EMAIL_IN_USE", "An account with that email already exists.")
    user = User(email=body.email, password_hash=hash_password(body.password), display_name=body.display_name,
                alias=body.display_name or "Galini user", role="survivor", is_demo=False)
    db.add(user)
    db.flush()
    raw, session = _start_session(db, user)
    audit.record(db, user.id, "auth.register")
    db.commit()
    _set_session_cookies(response, raw, session.csrf_token, get_settings())
    return {"data": _account_payload(user, session.csrf_token)}


@router.post("/login")
def login(body: LoginBody, request: Request, response: Response, db: Session = Depends(get_db)):
    if request.app.state.settings.supabase_auth_enabled:
        result = _supabase_auth(request, "token?grant_type=password", {"email": body.email.strip().lower(), "password": body.password})
        remote_user = result.get("user") or {}
        user = _upsert_supabase_user(db, remote_user, email_verified=True)
        raw, session = _start_session(db, user)
        audit.record(db, user.id, "auth.login")
        db.commit()
        _set_session_cookies(response, raw, session.csrf_token, request.app.state.settings)
        return {"data": _account_payload(user, session.csrf_token)}
    user = db.scalar(select(User).where(User.email == body.email.strip().lower()))
    if user is None or not verify_password(body.password, user.password_hash):
        audit.record(db, None, "auth.login_failed", meta={"email_present": bool(user)})
        db.commit()
        raise AppError(401, "INVALID_CREDENTIALS", "The email or password is not correct.")
    raw, session = _start_session(db, user)
    audit.record(db, user.id, "auth.login")
    db.commit()
    _set_session_cookies(response, raw, session.csrf_token, get_settings())
    return {"data": _account_payload(user, session.csrf_token)}


@router.post("/forgot-password")
def forgot_password(body: ForgotPasswordBody, request: Request, db: Session = Depends(get_db)):
    if request.app.state.settings.supabase_auth_enabled:
        frontend = os.environ.get("GALINI_PUBLIC_URL", "http://localhost:3000").rstrip("/")
        _supabase_auth(request, "recover", {
            "email": body.email, "options": {"redirect_to": frontend + "/reset-password"},
        })
        return {"data": {"message": "If an account exists for that email, password reset instructions will be sent."}}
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


@router.post("/resend-verification")
def resend_verification(body: ForgotPasswordBody, request: Request):
    if not request.app.state.settings.supabase_auth_enabled:
        raise AppError(404, "NOT_FOUND", "Not found.")
    frontend = os.environ.get("GALINI_PUBLIC_URL", "http://localhost:3000").rstrip("/")
    _supabase_auth(request, "resend", {
        "type": "signup", "email": body.email,
        "options": {"email_redirect_to": frontend + "/auth/callback"},
    })
    return {"data": {"message": "If verification is available for that email, a message will be sent."}}


@router.post("/reset-password")
def reset_password(body: ResetPasswordBody, request: Request, response: Response, db: Session = Depends(get_db)):
    if request.app.state.settings.supabase_auth_enabled:
        bearer = request.headers.get("authorization", "")
        access_token = bearer.removeprefix("Bearer ").strip()
        if not access_token:
            raise AppError(400, "RESET_LINK_INVALID", "Open the password recovery link again and follow its instructions.")
        settings = request.app.state.settings
        req = urllib.request.Request(settings.supabase_auth_url.rstrip("/") + "/auth/v1/user", data=json.dumps({"password": body.password}).encode(),
                                     method="PUT", headers={"Content-Type": "application/json", "apikey": settings.supabase_anon_key,
                                                            "Authorization": "Bearer " + access_token})
        try:
            with urllib.request.urlopen(req, timeout=12) as response:
                remote_user = json.loads(response.read())
        except Exception as exc:
            raise AppError(400, "RESET_LINK_INVALID", "This password reset link is invalid or expired. Request a new one.") from exc
        user = db.scalar(select(User).where(User.email == str(remote_user.get("email", "")).lower()))
        if user:
            user.password_hash = None
            db.execute(delete(AuthSession).where(AuthSession.user_id == user.id))
            audit.record(db, user.id, "auth.password_reset")
            db.commit()
        response.delete_cookie(COOKIE_NAME, path="/")
        response.delete_cookie("galini_csrf", path="/")
        return {"data": {"password_reset": True}}
    if not request.app.state.settings.supabase_auth_enabled and len(body.token) < 32:
        raise AppError(400, "RESET_LINK_INVALID", "This password reset link is invalid or expired. Request a new one.")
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
def reauthenticate(body: ReauthBody, request: Request, ctx: Principal = Depends(require_unlocked), db: Session = Depends(get_db)):
    if request.app.state.settings.supabase_auth_enabled:
        _supabase_auth(request, "token?grant_type=password", {"email": ctx.user.email, "password": body.password})
        mark_reauthenticated(ctx.session.id)
        audit.record(db, ctx.user.id, "auth.reauthenticated")
        db.commit()
        return {"data": {"reauthenticated": True, "window_minutes": 5}}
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
    return {"id": u.id, "role": u.role, "alias": u.alias, "verified": account_verified(u), "is_demo": u.is_demo}


@router.get("/demo/personas")
def demo_personas(request: Request, db: Session = Depends(get_db)) -> dict:
    _require_demo(request)
    users = db.scalars(select(User).where(User.is_demo.is_(True), User.role != "admin").order_by(User.created_at, User.id)).all()
    return {"data": [_public(u) for u in users]}


@router.post("/demo/login")
def demo_login(body: _LoginBody, request: Request, response: Response, db: Session = Depends(get_db)) -> dict:
    _require_demo(request)
    user = db.get(User, body.persona_id)
    if user is None or not user.is_demo or user.role == "admin":
        raise AppError(404, "NOT_FOUND", "Persona not found.")
    import secrets

    token = secrets.token_urlsafe(32)
    db.add(AuthSession(token_hash=hash_token(token), user_id=user.id))
    audit.record(db, user.id, "auth.login")
    db.commit()
    s = request.app.state.settings
    session = db.get(AuthSession, hash_token(token))
    csrf = session.csrf_token if session else secrets.token_urlsafe(32)
    _set_session_cookies(response, token, csrf, s)
    return {"data": {**_public(user), "csrf_token": csrf}}


@router.post("/logout")
def logout(request: Request, response: Response, db: Session = Depends(get_db)) -> dict:
    token = request.cookies.get(COOKIE_NAME)
    if token:
        row = db.get(AuthSession, hash_token(token))
        if row is not None:
            db.delete(row)
            audit.record(db, row.user_id, "auth.logout")
            db.commit()
    response.delete_cookie(COOKIE_NAME, path="/")
    response.delete_cookie("galini_csrf", path="/")
    return {"data": {"signed_out": True}}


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
            db.add(User(id=uid, role=role, alias=alias, verified=verified, is_demo=True, languages=langs, email=None,
                        verified_professional_role=role if role in PRO_ROLES and verified else None))
    db.commit()
