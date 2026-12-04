"""PIN handling. The PIN is a screen lock against someone glancing at or borrowing the device.
It is NOT a defence against someone who has the account's real credentials, and the UI says so."""
from __future__ import annotations

import hashlib
import hmac
import os
from datetime import timedelta

from sqlalchemy.orm import Session

from app.core.database import utcnow
from app.modules.privacy_mode.models import PrivacySettings
from app.shared import audit
from app.shared.errors import AppError

MAX_ATTEMPTS = 5
LOCKOUT = timedelta(minutes=5)
ALLOWED_IDLE = {None, 1, 5, 15}
_SCRYPT = dict(n=2**14, r=8, p=1, dklen=32)


def _derive(pin: str, salt: bytes) -> bytes:
    return hashlib.scrypt(pin.encode(), salt=salt, **_SCRYPT)


def get_or_create(db: Session, user_id: str) -> PrivacySettings:
    row = db.get(PrivacySettings, user_id)
    if row is None:
        row = PrivacySettings(user_id=user_id)
        db.add(row)
        db.flush()
    return row


def seconds_locked_out(row: PrivacySettings) -> int:
    if row.lockout_until and row.lockout_until > utcnow():
        return int((row.lockout_until - utcnow()).total_seconds()) + 1
    return 0


def view(row: PrivacySettings) -> dict:
    return {
        "pin_set": row.pin_hash is not None,
        "idle_lock_minutes": row.idle_lock_minutes,
        "locked_out_seconds": seconds_locked_out(row),
    }


def set_pin(db: Session, user_id: str, pin: str) -> None:
    row = get_or_create(db, user_id)
    salt = os.urandom(16)
    row.pin_salt, row.pin_hash = salt.hex(), _derive(pin, salt).hex()
    row.failed_attempts, row.lockout_until, row.updated_at = 0, None, utcnow()


def verify_pin(db: Session, user_id: str, pin: str, *, action: str) -> None:
    """Raises AppError unless the PIN is right. Counts failures and enforces a temporary lockout.
    Failed attempts are committed even though the request then errors."""
    row = get_or_create(db, user_id)
    if row.pin_hash is None or row.pin_salt is None:
        raise AppError(409, "PIN_NOT_SET", "No PIN has been set.")
    if seconds_locked_out(row):
        raise AppError(429, "PIN_LOCKED_OUT", "Too many attempts. Please wait a few minutes.")
    ok = hmac.compare_digest(_derive(pin, bytes.fromhex(row.pin_salt)).hex(), row.pin_hash)
    if ok:
        row.failed_attempts, row.lockout_until = 0, None
        db.flush()
        return
    row.failed_attempts += 1
    audit.record(db, user_id, "privacy.pin_failed", None, {"for": action})
    if row.failed_attempts >= MAX_ATTEMPTS:
        row.failed_attempts, row.lockout_until = 0, utcnow() + LOCKOUT
    db.commit()
    raise AppError(403, "PIN_INVALID", "That PIN is not correct.")
