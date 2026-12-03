from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.auth import AuthContext, get_auth_context, require_unlocked
from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import hash_pin, verify_password, verify_pin
from app.shared.audit.logger import append_audit

router = APIRouter(prefix="/privacy", tags=["privacy"])


class PinBody(BaseModel):
    pin: str = Field(min_length=4, max_length=12, pattern=r"^\d+$")


class UnlockBody(BaseModel):
    pin: str | None = None
    password: str | None = None


@router.get("/status")
def privacy_status(ctx: AuthContext = Depends(get_auth_context)):
    settings = get_settings()
    return {
        "data": {
            "locked": ctx.session.locked,
            "has_pin": bool(ctx.user.pin_hash),
            "idle_minutes": settings.session_idle_minutes,
            "quick_exit_url": settings.quick_exit_url,
            "limitations": [
                "Quick exit opens a neutral destination. It does not delete browser history, downloads, DNS records, screenshots, or monitoring software.",
                "Session lock hides Galini screens in this browser session until you unlock. It cannot detect every form of surveillance.",
                "A browser app cannot control all operating-system privacy behavior.",
            ],
        }
    }


@router.post("/pin")
def set_pin(
    body: PinBody,
    ctx: AuthContext = Depends(require_unlocked),
    db: Session = Depends(get_db),
):
    ctx.user.pin_hash = hash_pin(body.pin)
    db.add(ctx.user)
    append_audit(db, event_type="privacy.pin_set", user_id=ctx.user.id, details={})
    db.commit()
    return {"data": {"has_pin": True}}


@router.post("/lock")
def lock_session(ctx: AuthContext = Depends(get_auth_context), db: Session = Depends(get_db)):
    ctx.session.locked = True
    db.add(ctx.session)
    append_audit(db, event_type="privacy.locked", user_id=ctx.user.id, details={})
    db.commit()
    return {"data": {"locked": True}}


@router.post("/unlock")
def unlock_session(
    body: UnlockBody,
    _request: Request,
    ctx: AuthContext = Depends(get_auth_context),
    db: Session = Depends(get_db),
):
    from app.modules.auth.router import rate_limit

    rate_limit(f"unlock:{ctx.user.id}", limit=8, window_seconds=60)
    ok = False
    if body.pin and ctx.user.pin_hash:
        ok = verify_pin(body.pin, ctx.user.pin_hash)
    if not ok and body.password:
        ok = verify_password(body.password, ctx.user.password_hash)
    if not ok:
        append_audit(db, event_type="privacy.unlock_failed", user_id=ctx.user.id, details={})
        db.commit()
        raise HTTPException(status_code=401, detail="UNLOCK_FAILED")
    ctx.session.locked = False
    db.add(ctx.session)
    append_audit(db, event_type="privacy.unlocked", user_id=ctx.user.id, details={})
    db.commit()
    return {"data": {"locked": False}}
