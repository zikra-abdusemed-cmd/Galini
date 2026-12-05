"""Module D: Emergency Privacy Mode API under /api/v1/privacy. Uses the shared session layer for locking."""
from __future__ import annotations

from fastapi import APIRouter, Depends, Request
from fastapi.concurrency import run_in_threadpool
from sqlalchemy.orm import Session

from app.core.auth import Principal, current_user, principal_allow_locked, require_csrf_header, revoke_recent_reauth, User
from app.core.database import get_db
from app.modules.privacy_mode import schemas, service
from app.shared import audit
from app.shared.errors import AppError

router = APIRouter(prefix="/api/v1/privacy", tags=["privacy mode"], dependencies=[Depends(require_csrf_header)])


def ok(d) -> dict:
    return {"data": d}


@router.get("/settings")
def get_settings(user: User = Depends(current_user), db: Session = Depends(get_db)):
    row = service.get_or_create(db, user.id)
    db.commit()
    return ok(service.view(row))


@router.post("/pin")
@router.put("/pin")
def set_pin(body: schemas.SetPin, user: User = Depends(current_user), db: Session = Depends(get_db)):
    row = service.get_or_create(db, user.id)
    if row.pin_hash is not None:  # changing requires proving you know the current one
        if not body.current_pin:
            raise AppError(422, "CURRENT_PIN_REQUIRED", "Please enter your current PIN.")
        service.verify_pin(db, user.id, body.current_pin, action="change")
    service.set_pin(db, user.id, body.pin)
    audit.record(db, user.id, "privacy.pin_set")
    db.commit()
    return ok(service.view(row))


@router.post("/pin/remove")
def remove_pin(body: schemas.PinOnly, user: User = Depends(current_user), db: Session = Depends(get_db)):
    service.verify_pin(db, user.id, body.pin, action="remove")
    row = service.get_or_create(db, user.id)
    row.pin_hash = row.pin_salt = None
    row.idle_lock_minutes = None  # idle lock is meaningless without a PIN
    audit.record(db, user.id, "privacy.pin_removed")
    db.commit()
    return ok(service.view(row))


@router.patch("/settings")
def patch_settings(body: schemas.PatchSettings, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if body.idle_lock_minutes not in service.ALLOWED_IDLE:
        raise AppError(422, "VALIDATION_ERROR", "Please review the submitted information.")
    row = service.get_or_create(db, user.id)
    if body.idle_lock_minutes is not None and row.pin_hash is None:
        raise AppError(409, "PIN_NOT_SET", "Set a PIN before turning on automatic locking.")
    row.idle_lock_minutes = body.idle_lock_minutes
    db.commit()
    return ok(service.view(row))


@router.post("/lock")
async def lock(request: Request, p: Principal = Depends(principal_allow_locked), db: Session = Depends(get_db)):
    """Lock THIS login session. Refused if no PIN exists, so nobody is locked out with no way back in."""
    row = service.get_or_create(db, p.user.id)
    if row.pin_hash is None:
        raise AppError(409, "PIN_NOT_SET", "Set a PIN before locking Galini.")
    if not p.session.locked:
        p.session.locked = True
        audit.record(db, p.user.id, "privacy.lock")
    db.commit()
    revoke_recent_reauth(p.session.id)
    from app.modules.chat.hub import Hub  # live updates stop for this session only

    hub: Hub = request.app.state.hub
    await hub.close_session(p.session.token_hash, 4423)
    return ok({"locked": True})


@router.post("/unlock")
async def unlock(body: schemas.PinOnly, request: Request, p: Principal = Depends(principal_allow_locked), db: Session = Depends(get_db)):
    request.app.state.limiters["unlock"].check(p.session.token_hash)
    await run_in_threadpool(service.verify_pin, db, p.user.id, body.pin, action="unlock")
    p.session.locked = False
    audit.record(db, p.user.id, "privacy.unlock")
    db.commit()
    return ok({"locked": False})
