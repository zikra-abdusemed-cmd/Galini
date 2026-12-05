"""Module-owned database schema and durable custody events."""

import json
import logging
import re
from base64 import urlsafe_b64decode
from binascii import Error as Base64Error
from datetime import datetime
from pathlib import Path
from uuid import uuid4

import httpx
from sqlalchemy import Integer, String, inspect, select, text, update
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.core.config import get_settings
from app.core.database import Base
from app.core.models import EvidenceRecord
from app.shared.audit import append_audit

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
    if (settings.environment or settings.env).lower() != "production":
        return
    key = settings.evidence_encryption_key.strip()
    try:
        valid = bool(re.fullmatch(r"[A-Za-z0-9_-]{43}=", key)) and len(urlsafe_b64decode(key)) == 32
    except Base64Error:
        valid = False
    if not valid:
        raise RuntimeError("Production requires an explicit Fernet evidence encryption key")
    if settings.evidence_storage_backend == "supabase":
        _remote_storage_config()
    elif settings.evidence_storage_backend != "local":
        raise RuntimeError("EVIDENCE_STORAGE_BACKEND must be 'local' or 'supabase'")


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


logger = logging.getLogger("galini.evidence.storage")


class EvidenceStorageUnavailable(OSError):
    """Remote evidence storage refused or could not be reached. The message never contains file data or keys."""


def _storage_failure(action: str, exc: Exception) -> EvidenceStorageUnavailable:
    if isinstance(exc, httpx.HTTPStatusError):
        # Supabase explains itself in a small JSON body, e.g. {"error": "Bucket not found"}; it never echoes the file.
        reason = f"HTTP {exc.response.status_code}: {exc.response.text[:200]}"
    elif isinstance(exc, httpx.HTTPError):
        reason = f"{type(exc).__name__} (network)"
    else:
        reason = str(exc)
    logger.error("Evidence storage %s failed: %s", action, reason)
    return EvidenceStorageUnavailable(f"Evidence storage {action} failed: {reason}")


def check_remote_storage() -> str | None:
    """Startup self-check: None when the private bucket is reachable, otherwise a human-readable problem."""
    if get_settings().evidence_storage_backend != "supabase":
        return None
    try:
        base, key, bucket = _remote_storage_config()
        if problem := _key_problem(key):
            return problem
        response = httpx.get(f"{base}/storage/v1/bucket/{bucket}", headers=_storage_headers(key), timeout=15)
        response.raise_for_status()
        if response.json().get("public"):
            return f"Supabase bucket '{bucket}' is PUBLIC; evidence buckets must be private"
        return None
    except Exception as exc:  # noqa: BLE001 - report any configuration problem, never crash startup
        return str(_storage_failure("self-check", exc))


def _remote_storage_config() -> tuple[str, str, str]:
    settings = get_settings()
    if settings.evidence_storage_backend != "supabase":
        raise RuntimeError("Remote evidence storage is not configured")
    if not settings.supabase_url or not settings.supabase_service_role_key:
        raise RuntimeError("Supabase evidence storage credentials are missing")
    bucket = settings.supabase_evidence_bucket
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,100}", bucket):
        raise RuntimeError("Invalid Supabase evidence bucket")
    return settings.supabase_url.rstrip("/"), settings.supabase_service_role_key, bucket


def _storage_headers(key: str) -> dict[str, str]:
    # New Supabase secret keys (sb_secret_...) are not JWTs: sent as "Authorization: Bearer" they are rejected with
    # "JWS Protected Header is invalid". Send them only as "apikey"; the Supabase gateway authorises the request.
    if key.startswith("sb_"):
        return {"apikey": key}
    return {"Authorization": f"Bearer {key}", "apikey": key}


def _key_problem(key: str) -> str | None:
    """Explain an obviously wrong key without revealing it (only its kind and role are mentioned)."""
    if key.startswith("sb_publishable_"):
        return "SUPABASE_SERVICE_ROLE_KEY is a publishable key; use the secret key (sb_secret_...) or the legacy service_role key"
    if key.startswith("sb_"):
        return None if key.startswith("sb_secret_") else "SUPABASE_SERVICE_ROLE_KEY is not a Supabase secret key"
    if key[:1] in {'"', "'"} or key[-1:] in {'"', "'"}:
        return "SUPABASE_SERVICE_ROLE_KEY is wrapped in quotes; paste the key without quotes"
    parts = key.split(".")
    if len(parts) != 3:
        return "SUPABASE_SERVICE_ROLE_KEY is not a complete key (it may have been cut off when pasting)"
    try:
        payload = json.loads(urlsafe_b64decode(parts[1] + "=" * (-len(parts[1]) % 4)))
    except (ValueError, Base64Error):
        return "SUPABASE_SERVICE_ROLE_KEY is damaged (it may have been cut off or changed when pasting)"
    if payload.get("role") != "service_role":
        return f"SUPABASE_SERVICE_ROLE_KEY has role '{payload.get('role')}', not 'service_role' (this is probably the anon key)"
    return None


def store_blob(data: bytes, original_filename: str) -> str:
    """Save already-encrypted evidence locally or in a private Supabase bucket."""
    if not data:
        raise ValueError("Cannot preserve empty evidence")
    if get_settings().evidence_storage_backend == "supabase":
        try:
            base, key, bucket = _remote_storage_config()
        except RuntimeError as exc:
            raise _storage_failure("upload", exc) from exc
        filename = f"{uuid4().hex}.bin"
        try:
            response = httpx.post(
                f"{base}/storage/v1/object/{bucket}/{filename}",
                content=data,
                headers={**_storage_headers(key), "Content-Type": "application/octet-stream", "x-upsert": "false"},
                timeout=45,
            )
            response.raise_for_status()
        except httpx.HTTPError as exc:
            raise _storage_failure("upload", exc) from exc
        return filename
    from .preservation import preserve_original

    return preserve_original(data, original_filename, upload_directory()).safe_storage_name


def read_blob(stored_filename: str) -> bytes:
    if not re.fullmatch(r"[0-9a-f]{32}\.bin", stored_filename):
        raise ValueError("Invalid evidence storage reference")
    if get_settings().evidence_storage_backend == "supabase":
        try:
            base, key, bucket = _remote_storage_config()
            response = httpx.get(
                f"{base}/storage/v1/object/{bucket}/{stored_filename}",
                headers=_storage_headers(key), timeout=45,
            )
            response.raise_for_status()
        except (RuntimeError, httpx.HTTPError) as exc:
            raise _storage_failure("download", exc) from exc
        return response.content
    return blob_path(stored_filename).read_bytes()


def delete_blob(stored_filename: str) -> None:
    if not re.fullmatch(r"[0-9a-f]{32}\.bin", stored_filename):
        raise ValueError("Invalid evidence storage reference")
    if get_settings().evidence_storage_backend == "supabase":
        try:
            base, key, bucket = _remote_storage_config()
            response = httpx.delete(
                f"{base}/storage/v1/object/{bucket}",
                json={"prefixes": [stored_filename]}, headers=_storage_headers(key), timeout=45,
            )
            if response.status_code != 404:
                response.raise_for_status()
        except (RuntimeError, httpx.HTTPError) as exc:
            raise _storage_failure("delete", exc) from exc
        return
    blob_path(stored_filename).unlink(missing_ok=True)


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
            delete_blob(pending.stored_filename)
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
