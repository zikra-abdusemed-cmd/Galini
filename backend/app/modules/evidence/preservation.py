"""Preserve original evidence bytes outside public web storage."""

from dataclasses import dataclass
from pathlib import Path
import os
from uuid import uuid4

from .validation import safe_filename


@dataclass(frozen=True)
class PreservedEvidence:
    original_filename: str
    safe_storage_name: str
    storage_path: str
    size_bytes: int


def preserve_original(data: bytes, original_filename: str, storage_dir: str | Path) -> PreservedEvidence:
    """Write evidence bytes atomically under a private storage directory."""
    if not data:
        raise ValueError("Cannot preserve empty evidence")

    filename = safe_filename(original_filename)
    directory = Path(storage_dir)
    directory.mkdir(parents=True, exist_ok=True)
    safe_storage_name = f"{uuid4().hex}.bin"
    destination = directory / safe_storage_name

    temporary = destination.with_suffix(destination.suffix + ".tmp")
    target = temporary.open("xb")
    try:
        with target:
            target.write(data)
            target.flush()
            os.fsync(target.fileno())
        temporary.replace(destination)
    finally:
        temporary.unlink(missing_ok=True)

    return PreservedEvidence(
        original_filename=filename,
        safe_storage_name=safe_storage_name,
        storage_path=str(destination),
        size_bytes=len(data),
    )
