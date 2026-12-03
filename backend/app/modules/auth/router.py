from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.auth import AuthContext, get_auth_context, mark_reauthenticated, require_unlocked
from app.core.config import get_settings
from app.core.database import get_db
from app.core.models import AuthSession, User
from app.core.security import hash_password, hash_token, new_token, session_expiry, verify_password, utcnow
from app.shared.audit.logger import append_audit

router = APIRouter(prefix="/auth", tags=["auth"])

_rate: dict[str, list[float]] = {}


def rate_limit(key: str, limit: int = 8, window_seconds: float = 60) -> None:
    if get_settings().environment == "test":
        return
    now = utcnow().timestamp()
    bucket = [stamp for stamp in _rate.get(key, []) if now - stamp < window_seconds]
    if len(bucket) >= limit:
        raise HTTPException(status_code=429, detail="RATE_LIMITED")
    bucket.append(now)
    _rate[key] = bucket


class RegisterBody(BaseModel):
    email: EmailStr
    password: str = Field(min_length=10, max_length=128)
    display_name: str | None = Field(default=None, max_length=80)


class LoginBody(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


def _set_session_cookies(response: Response, raw_token: str, csrf_token: str) -> None:
    settings = get_settings()
    response.set_cookie(
        settings.session_cookie_name,
        raw_token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        max_age=settings.session_idle_minutes * 60,
        path="/",
    )
    response.set_cookie(
        settings.csrf_cookie_name,
        csrf_token,
        httponly=False,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        max_age=settings.session_idle_minutes * 60,
        path="/",
    )


def _clear_cookies(response: Response) -> None:
    settings = get_settings()
    response.delete_cookie(settings.session_cookie_name, path="/")
    response.delete_cookie(settings.csrf_cookie_name, path="/")


def _user_payload(user: User, csrf_token: str | None = None) -> dict:
    return {
        "id": user.id,
        "email": user.email,
        "display_name": user.display_name,
        "has_pin": bool(user.pin_hash),
        "csrf_token": csrf_token,
    }


@router.post("/register")
def register(body: RegisterBody, request: Request, response: Response, db: Session = Depends(get_db)):
    rate_limit(f"register:{request.client.host if request.client else 'unknown'}")
    existing = db.scalar(select(User).where(User.email == str(body.email).lower()))
    if existing:
        raise HTTPException(status_code=409, detail="EMAIL_IN_USE")
    user = User(
        email=str(body.email).lower(),
        password_hash=hash_password(body.password),
        display_name=body.display_name,
    )
    db.add(user)
    db.flush()
    raw = new_token()
    csrf = new_token()
    session = AuthSession(
        user_id=user.id,
        token_hash=hash_token(raw),
        csrf_token=csrf,
        expires_at=session_expiry(),
        last_seen_at=utcnow(),
    )
    db.add(session)
    append_audit(db, event_type="auth.registered", user_id=user.id, details={})
    db.commit()
    _set_session_cookies(response, raw, csrf)
    return {"data": _user_payload(user, csrf)}


@router.post("/login")
def login(body: LoginBody, request: Request, response: Response, db: Session = Depends(get_db)):
    rate_limit(f"login:{request.client.host if request.client else 'unknown'}")
    user = db.scalar(select(User).where(User.email == str(body.email).lower()))
    if not user or not verify_password(body.password, user.password_hash):
        append_audit(db, event_type="auth.login_failed", details={"email_present": bool(user)})
        db.commit()
        raise HTTPException(status_code=401, detail="INVALID_CREDENTIALS")
    raw = new_token()
    csrf = new_token()
    session = AuthSession(
        user_id=user.id,
        token_hash=hash_token(raw),
        csrf_token=csrf,
        expires_at=session_expiry(),
        last_seen_at=utcnow(),
    )
    db.add(session)
    append_audit(db, event_type="auth.login", user_id=user.id, details={})
    db.commit()
    _set_session_cookies(response, raw, csrf)
    return {"data": _user_payload(user, csrf)}


@router.post("/logout")
def logout(
    response: Response, ctx: AuthContext = Depends(get_auth_context), db: Session = Depends(get_db)
):
    db.delete(ctx.session)
    append_audit(db, event_type="auth.logout", user_id=ctx.user.id, details={})
    db.commit()
    _clear_cookies(response)
    return {"data": {"signed_out": True}}


class ReauthBody(BaseModel):
    password: str = Field(min_length=1, max_length=128)


@router.post("/reauthenticate")
def reauthenticate(
    body: ReauthBody,
    ctx: AuthContext = Depends(require_unlocked),
    db: Session = Depends(get_db),
):
    rate_limit(f"reauth:{ctx.user.id}", limit=6, window_seconds=60)
    if not verify_password(body.password, ctx.user.password_hash):
        append_audit(db, event_type="auth.reauth_failed", user_id=ctx.user.id, details={})
        db.commit()
        raise HTTPException(status_code=401, detail="INVALID_CREDENTIALS")
    mark_reauthenticated(ctx.session.id)
    append_audit(db, event_type="auth.reauthenticated", user_id=ctx.user.id, details={})
    db.commit()
    return {"data": {"reauthenticated": True, "window_minutes": 5}}


@router.get("/me")
def me(response: Response, ctx: AuthContext = Depends(get_auth_context)):
    settings = get_settings()
    response.headers["Cache-Control"] = "private, no-store"
    return {
        "data": {
            **_user_payload(ctx.user, ctx.session.csrf_token),
            "locked": ctx.session.locked,
            "idle_minutes": settings.session_idle_minutes,
        }
    }
