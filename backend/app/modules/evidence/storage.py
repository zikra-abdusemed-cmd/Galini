"""Module-owned database schema and durable custody events."""

import re
from base64 import urlsafe_b64decode
from binascii import Error as Base64Error
from datetime import datetime
from pathlib import Path

from sqlalchemy import Integer, String, inspect, select, text, update
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.core.config import get_settings
from app.core.database import Base
from app.core.models import EvidenceRecord
from app.shared.audit.logger import append_audit

from .audit import (
    GENESIS_HASH,
    AuditEvent,
    AuditEventType,
    OperationResult,
)
from .metadata import LEGACY_FIELDS, seal_metadata

RETENTION_ACTOR = "galini-retention"


def check_vault_configuration() -> None:
    settings = get_settings()
    if settings.environment.lower() != "production":
        return
    key = settings.evidence_encryption_key.strip()
    try:
        valid = bool(re.fullmatch(r"[A-Za-z0-9_-]{43}=", key)) and len(urlsafe_b64decode(key)) == 32
    except Base64Error:
        valid = False
    if not valid:
        raise RuntimeError("Production requires an explicit Fernet evidence encryption key")


class CustodyWriteLock(Base):
    __tablename__ = "evidence_custody_write_lock"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)


class CustodyEventRow(Base):
    __tablename__ = "evidence_custody_events"

    owner_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    sequence_number: Mapped[int] = mapped_column(Integer, primary_key=True)
    event_id: Mapped[str] = mapped_column(String(36), unique=True)
    evidence_id: Mapped[str] = mapped_column(String(128))
    event_type: Mapped[str] = mapped_column(String(32))
    actor_reference: Mapped[str] = mapped_column(String(36))
    operation_result: Mapped[str] = mapped_column(String(16))
    recorded_at: Mapped[str] = mapped_column(String(32))
    previous_hash: Mapped[str] = mapped_column(String(64))
    event_hash: Mapped[str] = mapped_column(String(64))

    def to_event(self) -> AuditEvent:
        retention_deletion = (
            self.actor_reference == RETENTION_ACTOR and self.event_type == AuditEventType.DELETION.value
        )
        if self.actor_reference != self.owner_id and not retention_deletion:
            raise ValueError("Audit actor does not match owner")
        return AuditEvent(
            event_id=self.event_id,
            evidence_id=self.evidence_id,
            actor_reference=self.actor_reference,
            event_type=AuditEventType(self.event_type),
            system_recorded_at_utc=datetime.fromisoformat(self.recorded_at),
            operation_result=OperationResult(self.operation_result),
            sequence_number=self.sequence_number,
            previous_event_hash=self.previous_hash,
            current_event_hash=self.event_hash,
        )


class PendingFileDeletion(Base):
    __tablename__ = "evidence_pending_file_deletions"

    stored_filename: Mapped[str] = mapped_column(String(255), primary_key=True)


def upload_directory() -> Path:
    directory = Path(get_settings().upload_dir).resolve()
    frontend = Path(__file__).resolve().parents[4] / "frontend"
    if directory == frontend or frontend in directory.parents or directory in frontend.parents:
        raise ValueError("Evidence requires a private storage directory")
    return directory


def blob_path(stored_filename: str) -> Path:
    if not re.fullmatch(r"[0-9a-f]{32}\.bin", stored_filename):
        raise ValueError("Invalid evidence storage reference")
    path = upload_directory() / stored_filename
    if path.is_symlink():
        raise ValueError("Invalid evidence storage reference")
    return path


def retry_file_deletions(db: Session) -> None:
    lock_vault(db)
    for pending in db.scalars(select(PendingFileDeletion)):
        referenced = db.scalar(select(EvidenceRecord.id).where(
            EvidenceRecord.stored_filename == pending.stored_filename,
        ).limit(1))
        if referenced is not None:
            db.delete(pending)
            continue
        try:
            blob_path(pending.stored_filename).unlink(missing_ok=True)
        except (OSError, ValueError):
            continue
        db.delete(pending)
    db.commit()


def queue_record_deletion(db: Session, record: EvidenceRecord, *, expired: bool = False) -> None:
    if record.stored_filename and not db.get(PendingFileDeletion, record.stored_filename):
        db.add(PendingFileDeletion(stored_filename=record.stored_filename))
    append_event(
        db, record.user_id, record.id, AuditEventType.DELETION,
        actor_reference=RETENTION_ACTOR if expired else None,
    )
    append_audit(
        db, event_type="evidence.deleted", user_id=None if expired else record.user_id,
        resource_type="evidence", resource_id=record.id,
        details={"reason": "retention_expired"} if expired else {},
    )
    db.delete(record)


def migrate_evidence(engine) -> None:
    """Upgrade legacy columns and encrypt existing rows in a single transaction."""
    with engine.begin() as connection:
        connection.execute(text(
            "INSERT INTO evidence_custody_write_lock (id) VALUES (1) ON CONFLICT (id) DO NOTHING"
        ))
        with Session(connection) as db:
            lock_vault(db)
            if "encrypted_metadata" not in {
                column["name"] for column in inspect(connection).get_columns("evidence_records")
            }:
                connection.execute(text("ALTER TABLE evidence_records ADD COLUMN encrypted_metadata TEXT"))
            rows = db.scalars(
                select(EvidenceRecord).where(EvidenceRecord.encrypted_metadata.is_(None))
                .execution_options(yield_per=100)
            )
            for batch in rows.partitions():
                for record in batch:
                    seal_metadata(record, {name: getattr(record, name) for name in LEGACY_FIELDS})
                db.flush()


def lock_vault(db: Session) -> None:
    # A write acquires SQLite's writer lock or a PostgreSQL row lock until commit.
    # Call before reading evidence so operations and their audit events agree.
    updated = db.execute(update(CustodyWriteLock).where(CustodyWriteLock.id == 1).values(id=1))
    if updated.rowcount != 1:
        raise RuntimeError("Evidence storage has not been initialized")


def append_event(
    db: Session,
    owner_id: str,
    evidence_id: str,
    event_type: AuditEventType,
    result: OperationResult = OperationResult.SUCCESS,
    *,
    actor_reference: str | None = None,
) -> None:
    """Append within the caller's locked evidence transaction."""
    previous = db.scalar(
        select(CustodyEventRow).where(CustodyEventRow.owner_id == owner_id)
        .order_by(CustodyEventRow.sequence_number.desc()).limit(1)
    )
    event = AuditEvent.create(
        evidence_id=evidence_id,
        actor_reference=actor_reference or owner_id,
        event_type=event_type,
        operation_result=result,
        sequence_number=previous.sequence_number + 1 if previous else 1,
        previous_event_hash=previous.event_hash if previous else GENESIS_HASH,
    )
    db.add(CustodyEventRow(
        owner_id=owner_id,
        sequence_number=event.sequence_number,
        evidence_id=event.evidence_id,
        event_id=event.event_id,
        actor_reference=event.actor_reference,
        event_type=event.event_type.value,
        operation_result=event.operation_result.value,
        recorded_at=event.system_recorded_at_utc.isoformat(timespec="microseconds"),
        previous_hash=event.previous_event_hash,
        event_hash=event.current_event_hash,
    ))
    db.flush()


def read_events(db: Session, owner_id: str) -> list[AuditEvent]:
    rows = db.scalars(
        select(CustodyEventRow).where(CustodyEventRow.owner_id == owner_id)
        .order_by(CustodyEventRow.sequence_number)
    )
    return [row.to_event() for row in rows]
