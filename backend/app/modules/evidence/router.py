import json
import re
import uuid
from dataclasses import asdict
from datetime import UTC, date, datetime
from pathlib import Path
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.auth import AuthContext, require_csrf_header, require_recent_reauth, require_unlocked
from app.core.config import get_settings
from app.core.database import get_db
from app.core.models import EvidenceRecord
from app.core.security import encrypt_bytes
from app.shared.audit import append_audit
from app.shared.errors import AppError

from .audit import AuditEventType as Event, OperationResult
from .checkpoints import checkpoint_configuration, load_checkpoint, owner_checkpoint_key
from .custody import build_chain_of_custody
from .export import (
    MAX_EXPORT_BYTES,
    MAX_EXPORT_RECORDS,
    OriginalVerificationError,
    build_zip,
    export_manifest_with_custody,
    prepare_items,
    verified_original,
)
from .hashing import sha256_bytes
from .integrity import verify_bytes
from .metadata import open_metadata, seal_metadata
from .report import render_report
from .request_limits import EvidenceRequestRoute
from .storage import (
    PendingFileDeletion,
    append_event,
    EvidenceStorageUnavailable,
    delete_blob,
    lock_vault,
    queue_record_deletion,
    read_events,
    store_blob,
    retry_file_deletions,
)
from .validation import (
    FileValidationConfig,
    InvalidEvidenceFile,
    infer_content_type,
    validate_evidence_file,
)


def prevent_caching(response: Response) -> None:
    response.headers["Cache-Control"] = "no-store"


router = APIRouter(
    prefix="/evidence", tags=["evidence"], dependencies=[Depends(prevent_caching), Depends(require_csrf_header)],
    route_class=EvidenceRequestRoute,
)

MIME_BY_EXTENSION = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".pdf": "application/pdf",
    ".txt": "text/plain",
    ".eml": "message/rfc822",
    ".csv": "text/csv",
    ".json": "application/json",
    ".mp3": "audio/mpeg",
    ".wav": "audio/wav",
    ".mp4": "video/mp4",
    ".m4a": "audio/mp4",
    ".mov": "video/quicktime",
    ".zip": "application/zip",
}
CATEGORIES = {
    "screenshot",
    "image",
    "message",
    "email",
    "audio",
    "video",
    "url",
    "account",
    "note",
    "physical-reference",
}


def _utc(value: datetime) -> str:
    return (value if value.tzinfo else value.replace(tzinfo=UTC)).astimezone(UTC).isoformat()


def _serialize(record: EvidenceRecord) -> dict:
    return {
        **open_metadata(record),
        "id": record.id,
        "category": record.category,
        "mime_type": record.mime_type,
        "byte_size": record.byte_size,
        "sha256": record.sha256,
        "hash_algorithm": record.hash_algorithm,
        "uploaded_at": _utc(record.created_at) if record.created_at else None,
        "hash_limitation": (
            "A matching SHA-256 hash means the compared file bytes match the recorded hash. "
            "It does not prove who created the file, whether the content is true, the original "
            "creation date, or legal admissibility."
        ),
    }


def _owned(db: Session, user_id: str, evidence_id: str) -> EvidenceRecord:
    record = db.scalar(select(EvidenceRecord).where(
        EvidenceRecord.id == evidence_id, EvidenceRecord.user_id == user_id,
    ))
    if not record:
        append_event(db, user_id, "unavailable", Event.FAILED_ACCESS, OperationResult.FAILURE)
        db.commit()
        raise HTTPException(status_code=404, detail="NOT_FOUND")
    return record


def _read_file(file: UploadFile) -> bytes:
    limit = get_settings().max_upload_bytes
    data = file.file.read(limit + 1)
    if len(data) > limit:
        raise HTTPException(status_code=413, detail="FILE_TOO_LARGE")
    return data


@router.get("")
def list_evidence(ctx: AuthContext = Depends(require_unlocked), db: Session = Depends(get_db)):
    lock_vault(db)
    rows = db.scalars(
        select(EvidenceRecord)
        .where(EvidenceRecord.user_id == ctx.user.id)
        .order_by(EvidenceRecord.created_at.desc())
    ).all()
    items = [_serialize(row) for row in rows]
    for row in rows:
        append_event(db, ctx.user.id, row.id, Event.ACCESS)
    db.commit()
    return {"data": {"items": items}}


@router.post("")
def create_evidence(
    ctx: AuthContext = Depends(require_unlocked),
    db: Session = Depends(get_db),
    title: str = Form(..., max_length=160),
    category: str = Form(...),
    notes: str = Form("", max_length=10000),
    user_provided_date: str | None = Form(None, max_length=40),
    source_url: str | None = Form(None, max_length=500),
    file: UploadFile | None = File(None),
    description: str | None = Form(None, max_length=10000),
    source_reference: str | None = Form(None, max_length=500),
):
    if category not in CATEGORIES:
        raise HTTPException(status_code=422, detail="INVALID_CATEGORY")
    settings = get_settings()
    record = EvidenceRecord(
        id=str(uuid.uuid4()),
        user_id=ctx.user.id,
        category=category,
    )
    metadata = {
        "title": title.strip(),
        "notes": notes.strip(),
        "user_provided_date": user_provided_date,
        "source_url": source_url,
        "original_filename": None,
        "description": description,
        "source_reference": source_reference,
    }
    stored_filename = None
    data = None
    if file is not None and file.filename:
        data = _read_file(file)
        config = FileValidationConfig(settings.max_upload_bytes, frozenset(MIME_BY_EXTENSION))
        declared_mime = file.content_type
        try:
            filename = validate_evidence_file(file.filename, data, config)
        except InvalidEvidenceFile as exc:
            raise HTTPException(status_code=422, detail="UNSUPPORTED_FILE_TYPE") from exc
        mime = MIME_BY_EXTENSION[Path(filename).suffix.lower()]
        inferred = infer_content_type(data)
        compatible = {
            "text/csv": {"text/plain"},
            "application/json": {"text/plain"},
            "audio/mp4": {"video/mp4"},
        }.get(mime, {mime})
        if inferred not in compatible or declared_mime not in {
            None, "application/octet-stream", mime, *compatible,
        }:
            raise HTTPException(status_code=422, detail="UNSUPPORTED_FILE_TYPE")
        if mime == "application/json":
            try:
                json.loads(data)
            except (ValueError, RecursionError):
                raise HTTPException(status_code=422, detail="UNSUPPORTED_FILE_TYPE") from None
        record.sha256 = sha256_bytes(data)
        original_basename = file.filename.replace("\\", "/").rsplit("/", 1)[-1]
        metadata["original_filename"] = re.sub(r"[\x00-\x1f\x7f]", "_", original_basename)
        record.mime_type = mime
        record.byte_size = len(data)
    lock_vault(db)
    try:
        seal_metadata(record, metadata)
        if data is not None:
            stored_filename = store_blob(encrypt_bytes(data), filename)
            record.stored_filename = stored_filename
        db.add(record)
        append_event(db, ctx.user.id, record.id, Event.EVIDENCE_CREATED)
        if data is not None:
            append_event(db, ctx.user.id, record.id, Event.UPLOAD)
        append_audit(
            db,
            event_type="evidence.created",
            user_id=ctx.user.id,
            resource_type="evidence",
            resource_id=record.id,
            details={"has_file": bool(record.sha256), "category": category},
        )
        result = _serialize(record)
        db.commit()
    except Exception as exc:
        db.rollback()
        if stored_filename is not None:
            try:
                delete_blob(stored_filename)
            except OSError:
                pass  # already logged; the record was not saved either way
        if isinstance(exc, EvidenceStorageUnavailable):
            raise HTTPException(status_code=503, detail="STORAGE_UNAVAILABLE") from exc
        raise
    return {"data": result}


@router.get("/export/manifest")
def export_manifest(ctx: AuthContext = Depends(require_recent_reauth), db: Session = Depends(get_db)):
    lock_vault(db)
    rows = db.scalars(select(EvidenceRecord).where(EvidenceRecord.user_id == ctx.user.id)).all()
    generated = datetime.now(UTC).isoformat()
    manifest = {
        "generated_at": generated,
        "algorithm": "SHA-256",
        "limitation": (
            "This manifest lists identifiers, hashes, and system-recorded timestamps. "
            "User-provided dates are separate from upload timestamps. "
            "Hashes do not establish legal admissibility."
        ),
        "items": [
            {
                "id": row.id,
                "title": metadata.get("title"),
                "original_filename": metadata.get("original_filename"),
                "sha256": row.sha256,
                "algorithm": row.hash_algorithm,
                "byte_size": row.byte_size,
                "user_provided_date": metadata.get("user_provided_date"),
                "uploaded_at": _utc(row.created_at) if row.created_at else None,
            }
            for row in rows
            for metadata in (open_metadata(row),)
        ],
    }
    append_audit(
        db,
        event_type="evidence.exported",
        user_id=ctx.user.id,
        resource_type="evidence",
        details={"count": len(rows)},
    )
    for row in rows:
        append_event(db, ctx.user.id, row.id, Event.EXPORT)
    db.commit()
    return {"data": manifest}


class SelectedEvidence(BaseModel):
    evidence_ids: list[UUID] = Field(min_length=1, max_length=MAX_EXPORT_RECORDS)


@router.post("/export/{export_format}", response_class=Response)
def export_selected(
    export_format: Literal["zip", "pdf"],
    selection: SelectedEvidence,
    ctx: AuthContext = Depends(require_recent_reauth),
    db: Session = Depends(get_db),
):
    ids = [str(value) for value in selection.evidence_ids]
    if len(ids) != len(set(ids)):
        raise HTTPException(status_code=422, detail="DUPLICATE_EVIDENCE_SELECTION")
    lock_vault(db)
    owner = ctx.user.id
    records = [_owned(db, owner, evidence_id) for evidence_id in ids]
    if sum(max(0, record.byte_size or 0) for record in records) > MAX_EXPORT_BYTES:
        raise HTTPException(status_code=413, detail="EXPORT_TOO_LARGE")
    include_payloads = export_format == "zip"
    try:
        items, payloads = prepare_items(records, include_payloads)
    except (OSError, ValueError, KeyError, TypeError) as exc:
        if isinstance(exc, OriginalVerificationError):
            append_event(db, owner, exc.evidence_id, Event.VERIFICATION, OperationResult.FAILURE)
        for record in records:
            append_event(db, owner, record.id, Event.EXPORT, OperationResult.FAILURE)
        db.commit()
        raise AppError(409, "EXPORT_VERIFICATION_FAILED", "The evidence could not be verified for export.") from None

    manifest = export_manifest_with_custody(db, owner, items)
    report = render_report(manifest)
    content = build_zip(manifest, payloads, report) if include_payloads else report
    append_audit(
        db, event_type="evidence.exported", user_id=owner,
        resource_type="evidence", details={"count": len(records)},
    )
    db.commit()
    filename = "galini-evidence.zip" if include_payloads else "galini-verification-report.pdf"
    return Response(
        content,
        media_type="application/zip" if include_payloads else "application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"', "Cache-Control": "no-store"},
    )


@router.get("/{evidence_id}")
def get_evidence(
    evidence_id: str, ctx: AuthContext = Depends(require_unlocked), db: Session = Depends(get_db)
):
    lock_vault(db)
    record = _owned(db, ctx.user.id, evidence_id)
    item = _serialize(record)
    append_event(db, ctx.user.id, record.id, Event.ACCESS)
    db.commit()
    return {"data": item}


@router.get("/{evidence_id}/history")
def evidence_history(
    evidence_id: str, ctx: AuthContext = Depends(require_unlocked), db: Session = Depends(get_db)
):
    lock_vault(db)
    owner = ctx.user.id
    record = _owned(db, owner, evidence_id)
    incident_date = open_metadata(record).get("user_provided_date")
    append_event(db, owner, record.id, Event.ACCESS)
    try:
        events = read_events(db, owner)
        directory, key = checkpoint_configuration()
        checkpoint = load_checkpoint(directory, owner) if directory is not None else None
        history = build_chain_of_custody(
            record.id,
            events,
            user_reported_incident_date=incident_date,
            checkpoint=checkpoint,
            integrity_key=owner_checkpoint_key(key, owner) if key is not None else None,
        )
        result = asdict(history)
        result["checkpoint_sequence"] = checkpoint.sequence_number if checkpoint else None
        if not history.audit_verification.valid:
            result["custody_established"] = None
            result["custody_start_system_recorded_at_utc"] = None
    except (ValueError, KeyError, TypeError, OSError):
        result = {
            "evidence_id": record.id,
            "user_reported_incident_date": incident_date,
            "events": [],
            "custody_established": None,
            "custody_start_system_recorded_at_utc": None,
            "audit_verification": {
                "valid": False, "errors": ["verification_unavailable"],
                "verified_events": 0, "checkpoint_verified": None,
            },
            "checkpoint_sequence": None,
        }
    db.commit()
    return {"data": result}


@router.get("/{evidence_id}/download", response_class=Response)
def download_evidence(
    evidence_id: str, ctx: AuthContext = Depends(require_recent_reauth), db: Session = Depends(get_db)
):
    lock_vault(db)
    record = _owned(db, ctx.user.id, evidence_id)
    try:
        data = verified_original(record)
    except (OSError, ValueError):
        append_event(db, ctx.user.id, record.id, Event.DOWNLOAD, OperationResult.FAILURE)
        db.commit()
        raise HTTPException(status_code=404, detail="FILE_UNAVAILABLE") from None
    append_event(db, ctx.user.id, record.id, Event.DOWNLOAD)
    db.commit()
    return Response(
        data, media_type="application/octet-stream",
        headers={"Content-Disposition": 'attachment; filename="evidence.bin"', "Cache-Control": "no-store"},
    )


class RetentionPreference(BaseModel):
    retain_until: date | None


@router.patch("/{evidence_id}/retention")
def set_retention(
    evidence_id: str, preference: RetentionPreference,
    ctx: AuthContext = Depends(require_recent_reauth), db: Session = Depends(get_db),
):
    lock_vault(db)
    record = _owned(db, ctx.user.id, evidence_id)
    metadata = open_metadata(record)
    retain_until = preference.retain_until.isoformat() if preference.retain_until else None
    if metadata.get("retain_until") != retain_until:
        metadata["retain_until"] = retain_until
        seal_metadata(record, metadata)
        record.updated_at = datetime.now(UTC)
        append_event(db, ctx.user.id, record.id, Event.RETENTION_CHANGE)
    db.commit()
    return {"data": {"id": evidence_id, "retain_until": retain_until}}


@router.post("/{evidence_id}/verify")
def verify_evidence(
    evidence_id: str,
    ctx: AuthContext = Depends(require_unlocked),
    db: Session = Depends(get_db),
    file: UploadFile | None = File(None),
):
    lock_vault(db)
    record = _owned(db, ctx.user.id, evidence_id)
    try:
        if not record.sha256:
            raise HTTPException(status_code=400, detail="NO_HASH")
        if file is None or not file.filename:
            raise HTTPException(status_code=400, detail="FILE_REQUIRED")
        data = _read_file(file)
    except HTTPException:
        append_event(db, ctx.user.id, record.id, Event.VERIFICATION, OperationResult.FAILURE)
        db.commit()
        raise
    result = verify_bytes(data, record.sha256)
    matches = result.intact
    append_event(
        db, ctx.user.id, record.id, Event.VERIFICATION,
        OperationResult.SUCCESS if matches else OperationResult.FAILURE,
    )
    append_audit(
        db,
        event_type="evidence.verified",
        user_id=ctx.user.id,
        resource_type="evidence",
        resource_id=record.id,
        details={"matches": matches},
    )
    db.commit()
    return {
        "data": {
            "evidence_id": record.id,
            "algorithm": "SHA-256",
            "stored_hash": record.sha256,
            "compared_hash": result.actual_sha256,
            "matches": matches,
            "explanation": (
                "The selected file's SHA-256 hash matches the hash recorded at upload."
                if matches
                else "The selected file's bytes do not match the hash recorded at upload. The file may be different, incomplete, or changed."
            ),
            "limitation": (
                "A matching hash only means the bytes match. It does not prove who created the file, "
                "ownership of an account, truth of the content, original creation date, or legal admissibility."
            ),
        }
    }


@router.delete("/{evidence_id}")
def delete_evidence(
    evidence_id: str, ctx: AuthContext = Depends(require_recent_reauth), db: Session = Depends(get_db)
):
    lock_vault(db)
    record = _owned(db, ctx.user.id, evidence_id)
    stored_filename = record.stored_filename
    queue_record_deletion(db, record)
    db.commit()
    result = {"id": evidence_id, "deleted": True}
    if stored_filename:
        retry_file_deletions(db)
        if db.get(PendingFileDeletion, stored_filename):
            result["file_cleanup_pending"] = True
    return {"data": result}
