"""Compatibility audit adapter for the shared hash-chained audit log."""
from __future__ import annotations

from sqlalchemy.orm import Session

from app.shared.audit import AuditEvent, record


def append_audit(
    db: Session,
    *,
    event_type: str,
    user_id: str | None = None,
    resource_type: str | None = None,
    resource_id: str | None = None,
    details: dict | None = None,
) -> AuditEvent | None:
    """Append a redacted event through the canonical audit implementation.

    Resource metadata is intentionally folded into the small audit target/meta fields;
    raw evidence, message bodies, credentials, and free text must never be passed here.
    """
    meta = dict(details or {})
    if resource_type:
        meta["resource_type"] = resource_type
    record(db, user_id, event_type, resource_id, meta)
    return None
