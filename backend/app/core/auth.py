from dataclasses import dataclass
from datetime import timedelta

from fastapi import Depends, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.models import AuthSession, User
from app.core.security import hash_token, session_expiry, utcnow

SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}
REAUTH_WINDOW = timedelta(minutes=5)
_reauth_at: dict[str, float] = {}


class AuthError(Exception):
    def __init__(self, status_code: int, code: str, message: str):
        self.status_code = status_code
        self.code = code
        self.message = message


@dataclass
class AuthContext:
    user: User
    session: AuthSession


def _aware(dt):
    if dt.tzinfo is None:
        from datetime import UTC

        return dt.replace(tzinfo=UTC)
    return dt


def load_session(request: Request, db: Session) -> AuthContext:
    settings = get_settings()
    token = request.cookies.get(settings.session_cookie_name)
    if not token:
        raise AuthError(401, "UNAUTHENTICATED", "Please sign in to continue.")
    session = db.scalar(select(AuthSession).where(AuthSession.token_hash == hash_token(token)))
    if not session:
        raise AuthError(401, "UNAUTHENTICATED", "Please sign in to continue.")
    if _aware(session.expires_at) < utcnow():
        db.delete(session)
        db.commit()
        raise AuthError(401, "SESSION_EXPIRED", "Your session ended after a period of inactivity.")
    if session.locked and request.url.path not in {
        "/api/v1/privacy/unlock",
        "/api/v1/privacy/status",
        "/api/v1/auth/logout",
        "/api/v1/auth/me",
    }:
        raise AuthError(423, "SESSION_LOCKED", "This session is locked. Unlock with your PIN or password.")
    if request.method not in SAFE_METHODS:
        header = request.headers.get("x-csrf-token")
        if not header or header != session.csrf_token:
            raise AuthError(403, "CSRF_REJECTED", "This request could not be verified.")
    session.last_seen_at = utcnow()
    session.expires_at = session_expiry()
    db.add(session)
    db.commit()
    db.refresh(session)
    user = db.get(User, session.user_id)
    if not user:
        raise AuthError(401, "UNAUTHENTICATED", "Please sign in to continue.")
    return AuthContext(user=user, session=session)


def get_auth_context(request: Request, db: Session = Depends(get_db)) -> AuthContext:
    return load_session(request, db)


def require_unlocked(ctx: AuthContext = Depends(get_auth_context)) -> AuthContext:
    if ctx.session.locked:
        raise AuthError(423, "SESSION_LOCKED", "This session is locked.")
    return ctx


def mark_reauthenticated(session_id: str) -> None:
    _reauth_at[session_id] = utcnow().timestamp()


def require_recent_reauth(ctx: AuthContext = Depends(require_unlocked)) -> AuthContext:
    stamp = _reauth_at.get(ctx.session.id)
    if stamp is None or utcnow().timestamp() - stamp > REAUTH_WINDOW.total_seconds():
        raise AuthError(
            403,
            "REAUTH_REQUIRED",
            "Please confirm your password to export or delete evidence.",
        )
    return ctx
