"""Tamper-evident audit log: each event's hash covers the previous event's hash (a hash chain).

Never put message bodies, evidence content, credentials, or free-text details in `meta`.
Only opaque ids and short enumerated values.
PostgreSQL appends use a transaction-scoped advisory lock. SQLite serializes writes.
"""
from __future__ import annotations

import hashlib
import json
from datetime import datetime

from sqlalchemy import DateTime, Integer, String, Text, select, text
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.core.database import Base, utcnow

GENESIS = "0" * 64


class AuditEvent(Base):
    __tablename__ = "audit_events"

    seq: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    ts: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    actor_id: Mapped[str | None] = mapped_column(String(40), nullable=True)
    action: Mapped[str] = mapped_column(String(64), nullable=False)
    target: Mapped[str | None] = mapped_column(String(64), nullable=True)
    meta: Mapped[str] = mapped_column(Text, nullable=False, default="{}")
    prev_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    hash: Mapped[str] = mapped_column(String(64), nullable=False)


def _digest(prev: str, ts: datetime, actor: str | None, action: str, target: str | None, meta: str) -> str:
    payload = json.dumps(
        {"ts": ts.isoformat(), "actor": actor, "action": action, "target": target, "meta": meta},
        sort_keys=True,
        separators=(",", ":"),
    )
    return hashlib.sha256((prev + payload).encode()).hexdigest()


def record(db: Session, actor_id: str | None, action: str, target: str | None = None, meta: dict | None = None) -> None:
    """Append an event in the caller's transaction (caller commits)."""
    if db.get_bind().dialect.name == "postgresql":
        db.flush()
        db.execute(text("SELECT pg_advisory_xact_lock(717401637)"))
    last = db.scalars(select(AuditEvent).order_by(AuditEvent.seq.desc()).limit(1)).first()
    prev = last.hash if last else GENESIS
    ts = utcnow()
    meta_json = json.dumps(meta or {}, sort_keys=True, separators=(",", ":"))
    db.add(
        AuditEvent(
            ts=ts, actor_id=actor_id, action=action, target=target,
            meta=meta_json, prev_hash=prev, hash=_digest(prev, ts, actor_id, action, target, meta_json),
        )
    )
    db.flush()


def append_audit(
    db: Session,
    *,
    event_type: str,
    user_id: str | None = None,
    resource_type: str | None = None,
    resource_id: str | None = None,
    details: dict | None = None,
) -> AuditEvent:
    meta = dict(details or {})
    if resource_type:
        meta["resource_type"] = resource_type
    record(db, user_id, event_type, resource_id, meta)
    return db.scalars(select(AuditEvent).order_by(AuditEvent.seq.desc()).limit(1)).first()


def verify_chain(db: Session) -> int | None:
    """Return None if the chain is intact, else the seq of the first inconsistent event."""
    prev = GENESIS
    for ev in db.scalars(select(AuditEvent).order_by(AuditEvent.seq)):
        if ev.prev_hash != prev or ev.hash != _digest(prev, ev.ts, ev.actor_id, ev.action, ev.target, ev.meta):
            return ev.seq
        prev = ev.hash
    return None
