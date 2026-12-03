import hmac
import uuid
from datetime import UTC, datetime
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.auth import AuthContext, require_recent_reauth, require_unlocked
from app.core.config import get_settings
from app.core.database import get_db
from app.core.models import EvidenceRecord
from app.core.security import encrypt_bytes, sha256_bytes
from app.shared.audit.logger import append_audit

router = APIRouter(prefix="/evidence", tags=["evidence"])

ALLOWED_MIME = {
    "image/png",
    "image/jpeg",
    "image/webp",
    "application/pdf",
    "text/plain",
    "audio/mpeg",
    "audio/wav",
    "video/mp4",
    "application/zip",
}
ALLOWED_EXT = {".png", ".jpg", ".jpeg", ".webp", ".pdf", ".txt", ".mp3", ".wav", ".mp4", ".zip"}
CATEGORIES = {
    "screenshot",
    "message",
    "email",
    "audio",
    "video",
    "url",
    "account",
    "note",
    "physical-reference",
}


def _serialize(record: EvidenceRecord) -> dict:
    return {
        "id": record.id,
        "category": record.category,
        "title": record.title,
        "notes": record.notes,
        "user_provided_date": record.user_provided_date,
        "original_filename": record.original_filename,
        "mime_type": record.mime_type,
        "byte_size": record.byte_size,
        "sha256": record.sha256,
        "hash_algorithm": record.hash_algorithm,
        "source_url": record.source_url,
        "uploaded_at": record.created_at.isoformat() if record.created_at else None,
        "hash_limitation": (
            "A matching SHA-256 hash means the compared file bytes match the recorded hash. "
            "It does not prove who created the file, whether the content is true, the original "
            "creation date, or legal admissibility."
        ),
    }


def _owned(db: Session, user_id: str, evidence_id: str) -> EvidenceRecord:
    record = db.get(EvidenceRecord, evidence_id)
    if not record or record.user_id != user_id:
        raise HTTPException(status_code=404, detail="NOT_FOUND")
    return record


@router.get("")
def list_evidence(ctx: AuthContext = Depends(require_unlocked), db: Session = Depends(get_db)):
    rows = db.scalars(
        select(EvidenceRecord)
        .where(EvidenceRecord.user_id == ctx.user.id)
        .order_by(EvidenceRecord.created_at.desc())
    ).all()
    return {"data": {"items": [_serialize(row) for row in rows]}}


@router.post("")
async def create_evidence(
    ctx: AuthContext = Depends(require_unlocked),
    db: Session = Depends(get_db),
    title: str = Form(..., max_length=160),
    category: str = Form(...),
    notes: str = Form(""),
    user_provided_date: str | None = Form(None),
    source_url: str | None = Form(None),
    file: UploadFile | None = File(None),
):
    if category not in CATEGORIES:
        raise HTTPException(status_code=422, detail="INVALID_CATEGORY")
    settings = get_settings()
    record = EvidenceRecord(
        user_id=ctx.user.id,
        category=category,
        title=title.strip(),
        notes=notes.strip(),
        user_provided_date=user_provided_date,
        source_url=source_url,
    )
    if file is not None and file.filename:
        data = await file.read()
        if len(data) > settings.max_upload_bytes:
            raise HTTPException(status_code=413, detail="FILE_TOO_LARGE")
        suffix = Path(file.filename).suffix.lower()
        if suffix not in ALLOWED_EXT:
            raise HTTPException(status_code=422, detail="UNSUPPORTED_FILE_TYPE")
        mime = file.content_type or "application/octet-stream"
        if mime not in ALLOWED_MIME and mime != "application/octet-stream":
            raise HTTPException(status_code=422, detail="UNSUPPORTED_FILE_TYPE")
        digest = sha256_bytes(data)
        stored_name = f"{uuid.uuid4().hex}.bin"
        upload_dir = Path(settings.upload_dir)
        upload_dir.mkdir(parents=True, exist_ok=True)
        (upload_dir / stored_name).write_bytes(encrypt_bytes(data))
        record.original_filename = Path(file.filename).name
        record.stored_filename = stored_name
        record.mime_type = mime
        record.byte_size = len(data)
        record.sha256 = digest
    db.add(record)
    append_audit(
        db,
        event_type="evidence.created",
        user_id=ctx.user.id,
        resource_type="evidence",
        resource_id=record.id,
        details={"has_file": bool(record.sha256), "category": category},
    )
    db.commit()
    db.refresh(record)
    return {"data": _serialize(record)}


@router.get("/export/manifest")
def export_manifest(ctx: AuthContext = Depends(require_recent_reauth), db: Session = Depends(get_db)):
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
                "title": row.title,
                "original_filename": row.original_filename,
                "sha256": row.sha256,
                "algorithm": row.hash_algorithm,
                "byte_size": row.byte_size,
                "user_provided_date": row.user_provided_date,
                "uploaded_at": row.created_at.isoformat() if row.created_at else None,
            }
            for row in rows
        ],
    }
    append_audit(
        db,
        event_type="evidence.exported",
        user_id=ctx.user.id,
        resource_type="evidence",
        details={"count": len(rows)},
    )
    db.commit()
    return {"data": manifest}


@router.get("/{evidence_id}")
def get_evidence(
    evidence_id: str, ctx: AuthContext = Depends(require_unlocked), db: Session = Depends(get_db)
):
    return {"data": _serialize(_owned(db, ctx.user.id, evidence_id))}


@router.post("/{evidence_id}/verify")
async def verify_evidence(
    evidence_id: str,
    ctx: AuthContext = Depends(require_unlocked),
    db: Session = Depends(get_db),
    file: UploadFile | None = File(None),
):
    record = _owned(db, ctx.user.id, evidence_id)
    if not record.sha256:
        raise HTTPException(status_code=400, detail="NO_HASH")
    if file is None or not file.filename:
        raise HTTPException(status_code=400, detail="FILE_REQUIRED")
    data = await file.read()
    digest = sha256_bytes(data)
    matches = hmac_compare(digest, record.sha256)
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
            "compared_hash": digest,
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


def hmac_compare(left: str, right: str) -> bool:
    return hmac.compare_digest(left, right)


@router.delete("/{evidence_id}")
def delete_evidence(
    evidence_id: str, ctx: AuthContext = Depends(require_recent_reauth), db: Session = Depends(get_db)
):
    record = _owned(db, ctx.user.id, evidence_id)
    settings = get_settings()
    if record.stored_filename:
        path = Path(settings.upload_dir) / record.stored_filename
        if path.exists():
            path.unlink()
    db.delete(record)
    append_audit(
        db,
        event_type="evidence.deleted",
        user_id=ctx.user.id,
        resource_type="evidence",
        resource_id=evidence_id,
        details={},
    )
    db.commit()
    return {"data": {"id": evidence_id, "deleted": True}}
