"""Encryption for evidence metadata, sharing the existing Fernet key contract."""

import json

from app.core.models import EvidenceRecord
from app.core.security import decrypt_bytes, encrypt_bytes

LEGACY_FIELDS = ("title", "notes", "user_provided_date", "source_url", "original_filename")


def seal_metadata(record: EvidenceRecord, metadata: dict) -> None:
    payload = {"version": 1, "id": record.id, "owner": record.user_id, "metadata": metadata}
    record.encrypted_metadata = encrypt_bytes(json.dumps(payload).encode("utf-8")).decode("ascii")
    record.title = ""
    record.notes = ""
    record.user_provided_date = None
    record.source_url = None
    record.original_filename = None


def open_metadata(record: EvidenceRecord) -> dict:
    if not record.encrypted_metadata:
        raise ValueError("Evidence metadata is unavailable")
    payload = json.loads(decrypt_bytes(record.encrypted_metadata.encode("ascii")))
    if (payload["version"], payload["id"], payload["owner"]) != (1, record.id, record.user_id):
        raise ValueError("Evidence metadata does not match the record")
    return payload["metadata"]
