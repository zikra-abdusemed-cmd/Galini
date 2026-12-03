"""Build verified export payloads without changing original evidence bytes."""

import json
import re
from datetime import UTC, datetime
from io import BytesIO
from pathlib import PurePosixPath
from uuid import UUID
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile

from sqlalchemy.orm import Session

from app.core.models import EvidenceRecord
from app.core.security import decrypt_bytes

from .audit import AuditEvent, AuditEventType, OperationResult, verify_audit_chain
from .checkpoints import checkpoint_configuration, load_checkpoint, owner_checkpoint_key
from .hashing import sha256_bytes
from .integrity import verify_bytes
from .metadata import open_metadata
from .storage import append_event, blob_path, read_events

MAX_EXPORT_RECORDS = 20
MAX_EXPORT_BYTES = 64 * 1024 * 1024
LIMITATIONS = (
    "A matching SHA-256 hash establishes byte equality with the recorded digest. "
    "It does not establish authenticity, ownership, truth, original creation dates, or legal admissibility. "
    "Galini custody starts at a recorded successful upload. A record may have no recorded custody start. "
    "This export contains selected events. It cannot independently authenticate the full owner audit chain."
)
EXPORT_NOTICE = "Exported files are decrypted and are no longer protected by Vault encryption. Store and share them carefully."
VERIFY_INSTRUCTIONS = (
    "Find each path listed under payloads in manifest.json. Calculate SHA-256 for the extracted file "
    "and compare the lowercase hexadecimal digest with its sha256 value. For example, use "
    "Get-FileHash -Algorithm SHA256 on Windows or shasum -a 256 on systems where it is installed. "
    "Compare with a manifest from a separately trusted source if you need to detect replacement of both "
    "the package and its manifest. A record JSON digest covers that exported snapshot only."
)


class OriginalVerificationError(ValueError):
    def __init__(self, evidence_id: str):
        super().__init__("Original verification failed")
        self.evidence_id = evidence_id


def utc_text(value: datetime | None) -> str | None:
    if value is None:
        return None
    if value.tzinfo is None:
        value = value.replace(tzinfo=UTC)
    return value.astimezone(UTC).isoformat()


def verified_original(record: EvidenceRecord) -> bytes:
    size = record.byte_size
    if (not record.stored_filename or not record.sha256 or record.hash_algorithm != "SHA-256"
        or size is None or size < 0):
        raise ValueError("No verifiable original file")
    # Fernet base64 expands the payload by less than this bound, including framing.
    encrypted_limit = size * 2 + 128
    with blob_path(record.stored_filename).open("rb") as source:
        ciphertext = source.read(encrypted_limit + 1)
    if len(ciphertext) > encrypted_limit:
        raise ValueError("Unexpected ciphertext size")
    data = decrypt_bytes(ciphertext)
    if len(data) != size or not verify_bytes(data, record.sha256).intact:
        raise ValueError("Original bytes failed verification")
    return data


def _json_bytes(value: dict) -> bytes:
    return json.dumps(value, ensure_ascii=False, indent=2).encode("utf-8")


def _original_path(prefix: str, filename: str | None) -> str:
    # Use a fixed basename. The user-supplied name is metadata only.
    suffix = PurePosixPath(filename or "").suffix.lower()
    if not re.fullmatch(r"\.[a-z0-9]{1,8}", suffix):
        suffix = ".bin"
    return f"{prefix}/original{suffix}"


def prepare_items(records: list[EvidenceRecord], include_payloads: bool) -> tuple[list[dict], dict[str, bytes]]:
    items = []
    payloads = {}
    for record in records:
        metadata = open_metadata(record)
        prefix = f"records/{UUID(record.id).hex}"
        filename = metadata.get("original_filename")
        has_file = bool(filename or record.stored_filename or record.sha256 or record.byte_size is not None)
        try:
            original = verified_original(record) if has_file else None
        except (ValueError, OSError) as exc:
            raise OriginalVerificationError(record.id) from exc
        reported = {
            "source_url": metadata.get("source_url"),
            "source_reference": metadata.get("source_reference"),
            "incident_date": metadata.get("user_provided_date"),
        }
        entries = []
        file_path = _original_path(prefix, filename) if original is not None else None
        if include_payloads:
            record_path = f"{prefix}/record.json"
            payloads[record_path] = _json_bytes({
                "evidence_id": record.id,
                "category": record.category,
                "metadata": metadata,
                "system_recorded_at_utc": utc_text(record.created_at),
            })
            entries.append({
                "kind": "record_snapshot", "path": record_path, "mime_type": "application/json",
                "size_bytes": len(payloads[record_path]), "sha256": sha256_bytes(payloads[record_path]),
            })
            if original is not None:
                payloads[file_path] = original
                entries.append({
                    "kind": "original_file", "path": file_path, "mime_type": record.mime_type,
                    "size_bytes": len(original), "sha256": record.sha256,
                })
        items.append({
            "evidence_id": record.id,
            "category": record.category,
            "title": metadata.get("title"),
            "user_reported": reported,
            "original_filename": filename,
            "safe_export_filename": file_path if include_payloads else None,
            "size_bytes": record.byte_size,
            "mime_type": record.mime_type,
            "sha256": record.sha256,
            "hash_algorithm": "SHA-256",
            "system_recorded_at_utc": utc_text(record.created_at),
            "system_uploaded_at_utc": utc_text(record.created_at) if has_file else None,
            "verification": {
                "result": "matched" if has_file else "no_original_file",
                "verified_at_utc": utc_text(datetime.now(UTC)) if has_file else None,
            },
            "payloads": entries,
        })
    return items, payloads


def _custody_snapshot(db: Session, owner: str) -> tuple[list[AuditEvent], dict]:
    try:
        events = read_events(db, owner)
    except (ValueError, KeyError, TypeError):
        return [], {"chain_valid": None, "checkpoint_verified": None, "checkpoint_sequence": None}
    try:
        directory, key = checkpoint_configuration()
        checkpoint = load_checkpoint(directory, owner) if directory is not None else None
        status = verify_audit_chain(
            events, checkpoint=checkpoint,
            integrity_key=owner_checkpoint_key(key, owner) if key is not None else None,
        )
        return events, {
            "chain_valid": status.valid,
            "checkpoint_verified": status.checkpoint_verified,
            "checkpoint_sequence": checkpoint.sequence_number if checkpoint is not None else None,
        }
    except (ValueError, KeyError, TypeError, OSError):
        return events, {"chain_valid": None, "checkpoint_verified": None, "checkpoint_sequence": None}


def export_manifest_with_custody(db: Session, owner: str, items: list[dict]) -> dict:
    by_id = {item["evidence_id"]: item for item in items}
    for item in items:
        item["custody_events"] = []
        item["custody_start_utc"] = None
        if item["verification"]["result"] == "matched":
            append_event(db, owner, item["evidence_id"], AuditEventType.VERIFICATION)
        append_event(db, owner, item["evidence_id"], AuditEventType.EXPORT)
    events, audit = _custody_snapshot(db, owner)
    for event in events:
        item = by_id.get(event.evidence_id)
        if item is None:
            continue
        try:
            item["custody_events"].append({
                **event.hash_payload(), "current_event_hash": event.current_event_hash,
            })
        except ValueError:
            continue
        if (
            audit["chain_valid"] and item["custody_start_utc"] is None
            and event.event_type is AuditEventType.UPLOAD
            and event.operation_result is OperationResult.SUCCESS
        ):
            item["custody_start_utc"] = utc_text(event.system_recorded_at_utc)
    return {
        "schema_version": "1.0",
        "exported_at_utc": utc_text(datetime.now(UTC)),
        "hash_algorithm": "SHA-256",
        "audit": audit,
        "items": items,
        "privacy_notice": EXPORT_NOTICE,
        "limitations": LIMITATIONS,
    }


def build_zip(manifest: dict, payloads: dict[str, bytes], report: bytes) -> bytes:
    output = BytesIO()
    with ZipFile(output, "w", compression=ZIP_DEFLATED) as archive:
        for path, data in payloads.items():
            archive.writestr(path, data, compress_type=ZIP_STORED if "/original." in path else ZIP_DEFLATED)
        archive.writestr("manifest.json", _json_bytes(manifest))
        archive.writestr("verification-report.pdf", report)
        archive.writestr("README.txt", f"Galini Evidence Vault\n\n{EXPORT_NOTICE}\n\n{VERIFY_INSTRUCTIONS}\n\n{LIMITATIONS}\n")
    return output.getvalue()
