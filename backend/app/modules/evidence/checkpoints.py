"""Operator-managed checkpoints stored outside the evidence database."""

import argparse
import hashlib
import hmac
import json
import os
from dataclasses import asdict
from datetime import datetime
from pathlib import Path
from tempfile import NamedTemporaryFile


from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

from app.core.database import SessionLocal

from .audit import AuditCheckpoint, create_checkpoint, verify_audit_chain
from .storage import read_events, upload_directory


class CheckpointSettings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore", hide_input_in_errors=True)

    evidence_checkpoint_dir: Path | None = None
    evidence_audit_integrity_key: SecretStr | None = None


def checkpoint_configuration() -> tuple[Path | None, bytes | None]:
    settings = CheckpointSettings()
    directory = settings.evidence_checkpoint_dir
    secret = settings.evidence_audit_integrity_key
    if directory is None and secret is None:
        return None, None
    if directory is None or secret is None:
        raise ValueError("Configure both evidence checkpoint settings")
    try:
        key = bytes.fromhex(secret.get_secret_value())
    except ValueError:
        raise ValueError("Invalid evidence integrity key") from None
    if len(key) != 32:
        raise ValueError("The evidence integrity key must be 32 bytes")
    directory = directory.resolve()
    uploads = upload_directory()
    frontend = Path(__file__).resolve().parents[4] / "frontend"
    if directory in {uploads, frontend} or uploads in directory.parents or frontend in directory.parents:
        raise ValueError("Checkpoints require a separate private directory")
    return directory, key


def owner_checkpoint_key(key: bytes, owner_id: str) -> bytes:
    return hmac.digest(key, b"galini-evidence-checkpoint-v1:" + owner_id.encode("utf-8"), "sha256")


def load_checkpoint(directory: Path, owner_id: str) -> AuditCheckpoint | None:
    path = directory / f"{hashlib.sha256(owner_id.encode('utf-8')).hexdigest()}.json"
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return None
    return AuditCheckpoint(
        sequence_number=int(payload["sequence_number"]),
        head_hash=payload["head_hash"],
        created_at_utc=datetime.fromisoformat(payload["created_at_utc"]),
        authentication_tag=payload["authentication_tag"],
    )


def write_checkpoint(directory: Path, owner_id: str, events, key: bytes) -> None:
    """Advance a trusted checkpoint from a consistent committed snapshot."""
    destination = directory / f"{hashlib.sha256(owner_id.encode('utf-8')).hexdigest()}.json"
    lock = destination.with_suffix(".lock")
    with lock.open("x"):
        pass
    try:
        _advance_checkpoint(destination, owner_id, events, key)
    finally:
        lock.unlink()


def _advance_checkpoint(destination: Path, owner_id: str, events, key: bytes) -> None:
    key = owner_checkpoint_key(key, owner_id)
    previous = load_checkpoint(destination.parent, owner_id)
    result = verify_audit_chain(events, checkpoint=previous, integrity_key=key)
    if not events or not result.valid:
        raise ValueError("Cannot checkpoint empty or invalid history")
    checkpoint = create_checkpoint(events, key)
    payload = asdict(checkpoint)
    payload["created_at_utc"] = checkpoint.created_at_utc.isoformat()
    with NamedTemporaryFile(
        mode="w", encoding="utf-8", dir=destination.parent, delete=False,
    ) as target:
        temporary = Path(target.name)
    try:
        with temporary.open("w", encoding="utf-8") as target:
            json.dump(payload, target)
            target.flush()
            os.fsync(target.fileno())
        temporary.replace(destination)
    finally:
        temporary.unlink(missing_ok=True)


def main() -> None:
    parser = argparse.ArgumentParser(description="Advance one owner's Vault checkpoint")
    parser.add_argument("owner_id")
    args = parser.parse_args()
    try:
        directory, key = checkpoint_configuration()
        if directory is None or key is None:
            raise ValueError("Checkpoint settings are required")
        with SessionLocal() as db:
            write_checkpoint(directory, args.owner_id, read_events(db, args.owner_id), key)
    except (ValueError, KeyError, TypeError, OSError):
        parser.exit(1, "Checkpoint could not be written. Check configuration and audit integrity.\n")


if __name__ == "__main__":
    main()
