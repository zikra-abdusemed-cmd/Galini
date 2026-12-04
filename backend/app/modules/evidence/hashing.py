"""SHA-256 hashing for evidence files."""

from hashlib import sha256
from pathlib import Path
from typing import BinaryIO


HASH_ALGORITHM = "SHA-256"


def sha256_bytes(data: bytes) -> str:
    """Return the lowercase hexadecimal SHA-256 digest of bytes."""
    return sha256(data).hexdigest()


def sha256_file(path: str | Path, chunk_size: int = 1024 * 1024) -> str:
    """Return the SHA-256 digest of a file without loading it all into memory."""
    if chunk_size <= 0:
        raise ValueError("chunk_size must be positive")

    digest = sha256()
    with Path(path).open("rb") as source:
        while chunk := source.read(chunk_size):
            digest.update(chunk)
    return digest.hexdigest()


def sha256_stream(source: BinaryIO, chunk_size: int = 1024 * 1024) -> str:
    """Return the SHA-256 digest from a binary stream."""
    if chunk_size <= 0:
        raise ValueError("chunk_size must be positive")

    digest = sha256()
    while chunk := source.read(chunk_size):
        digest.update(chunk)
    return digest.hexdigest()

