"""Evidence integrity verification against a previously recorded SHA-256 hash."""

import hmac
from dataclasses import dataclass
from pathlib import Path

from .hashing import sha256_bytes, sha256_file


@dataclass(frozen=True)
class VerificationResult:
    expected_sha256: str
    actual_sha256: str
    intact: bool

    @property
    def plain_language_message(self) -> str:
        if self.intact:
            return "The evidence bytes match the original recorded SHA-256 hash."
        return "The evidence bytes do not match the original recorded SHA-256 hash."


def verify_bytes(data: bytes, original_sha256: str) -> VerificationResult:
    actual = sha256_bytes(data)
    expected = original_sha256.lower()
    return VerificationResult(expected, actual, hmac.compare_digest(actual, expected))


def verify_file(path: str | Path, original_sha256: str) -> VerificationResult:
    actual = sha256_file(path)
    expected = original_sha256.lower()
    return VerificationResult(expected, actual, hmac.compare_digest(actual, expected))
