"""Configurable upload validation and safe filename handling."""

from dataclasses import dataclass
from pathlib import PurePath
import re


class InvalidEvidenceFile(ValueError):
    """Raised when an evidence file fails configured validation."""


@dataclass(frozen=True)
class FileValidationConfig:
    max_size_bytes: int
    allowed_extensions: frozenset[str]
    allowed_mime_types: frozenset[str] = frozenset()


DEFAULT_CONFIG = FileValidationConfig(
    max_size_bytes=100 * 1024 * 1024,
    allowed_extensions=frozenset({
        ".png", ".jpg", ".jpeg", ".gif", ".webp",
        ".txt", ".pdf", ".eml", ".json", ".csv",
        ".mp3", ".wav", ".m4a", ".mp4", ".mov",
    }),
)

_CONTROL_CHARS = re.compile(r"[\x00-\x1f\x7f]")


def safe_filename(original_filename: str) -> str:
    """Strip paths and unsafe characters, returning a portable filename."""
    if not isinstance(original_filename, str) or not original_filename.strip():
        raise InvalidEvidenceFile("A filename is required")
    name = PurePath(original_filename.replace("\\", "/")).name
    name = _CONTROL_CHARS.sub("_", name)
    name = re.sub(r"[^A-Za-z0-9._ -]", "_", name)
    name = name.strip(" .")
    if not name or name in {".", ".."}:
        raise InvalidEvidenceFile("Filename is not safe")
    if len(name.encode("utf-8")) > 255:
        raise InvalidEvidenceFile("Filename is too long")
    return name


def infer_content_type(data: bytes) -> str:
    """Infer a small set of evidence file types from magic bytes."""
    signatures = (
        (b"\x89PNG\r\n\x1a\n", "image/png"),
        (b"\xff\xd8\xff", "image/jpeg"),
        (b"GIF87a", "image/gif"),
        (b"GIF89a", "image/gif"),
        (b"%PDF-", "application/pdf"),
        (b"ID3", "audio/mpeg"),
        (b"\xff\xfb", "audio/mpeg"),
        (b"PK\x03\x04", "application/zip"),
        (b"PK\x05\x06", "application/zip"),
    )
    for signature, mime in signatures:
        if data.startswith(signature):
            return mime
    if data.startswith(b"RIFF"):
        if data[8:12] == b"WAVE":
            return "audio/wav"
        if data[8:12] == b"WEBP":
            return "image/webp"
    if len(data) >= 12 and data[4:8] == b"ftyp":
        if data[8:12] == b"qt  ":
            return "video/quicktime"
        return "video/mp4"
    if data.startswith(b"OggS"):
        return "audio/ogg"
    if data.startswith(b"From:") or b"\r\nContent-Type:" in data:
        return "message/rfc822"
    if data:
        try:
            data.decode("utf-8")
            return "text/plain"
        except UnicodeDecodeError:
            pass
    return "application/octet-stream"


def validate_evidence_file(
    original_filename: str,
    data: bytes,
    config: FileValidationConfig = DEFAULT_CONFIG,
    declared_mime_type: str | None = None,
) -> str:
    """Validate size, filename, extension, and feasible content type."""
    if config.max_size_bytes <= 0:
        raise ValueError("max_size_bytes must be positive")

    filename = safe_filename(original_filename)
    extension = PurePath(filename).suffix.lower()
    if extension not in config.allowed_extensions:
        raise InvalidEvidenceFile("File type is not allowed")
    if len(data) > config.max_size_bytes:
        raise InvalidEvidenceFile("File exceeds the configured size limit")
    if not data:
        raise InvalidEvidenceFile("Empty evidence files are not allowed")

    inferred = infer_content_type(data)
    if declared_mime_type:
        if declared_mime_type != inferred:
            raise InvalidEvidenceFile("Declared file type does not match file content")
    if config.allowed_mime_types and inferred not in config.allowed_mime_types:
        raise InvalidEvidenceFile("File content type is not allowed")
    return filename
