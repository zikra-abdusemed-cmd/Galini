import hashlib
import json

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.models import AuditLog
from app.core.security import utcnow


def append_audit(
    db: Session,
    *,
    event_type: str,
    user_id: str | None = None,
    resource_type: str | None = None,
    resource_id: str | None = None,
    details: dict | None = None,
) -> AuditLog:
    previous = db.scalar(select(AuditLog).order_by(AuditLog.created_at.desc()).limit(1))
    previous_hash = previous.entry_hash if previous else "0" * 64
    created_at = utcnow().isoformat()
    payload = {
        "event_type": event_type,
        "user_id": user_id,
        "resource_type": resource_type,
        "resource_id": resource_id,
        "details": details or {},
        "previous_hash": previous_hash,
        "created_at": created_at,
    }
    entry_hash = hashlib.sha256(json.dumps(payload, sort_keys=True).encode("utf-8")).hexdigest()
    log = AuditLog(
        user_id=user_id,
        event_type=event_type,
        resource_type=resource_type,
        resource_id=resource_id,
        previous_hash=previous_hash,
        entry_hash=entry_hash,
        details=json.dumps(details or {}, sort_keys=True),
    )
    db.add(log)
    db.flush()
    return log
