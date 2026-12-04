"""AES-256-GCM file encryption using externally supplied keys."""

from dataclasses import dataclass
import os

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM


NONCE_SIZE = 12


class DecryptionError(ValueError):
    """Raised when ciphertext or its authentication data cannot be validated."""


@dataclass(frozen=True)
class EncryptedPayload:
    nonce: bytes
    ciphertext: bytes


def validate_aes_key(key: bytes) -> None:
    if not isinstance(key, bytes) or len(key) != 32:
        raise ValueError("AES-256-GCM requires an exact 32-byte key")


def encrypt_bytes(data: bytes, key: bytes, associated_data: bytes | None = None) -> EncryptedPayload:
    """Encrypt bytes with a new secure random 12-byte nonce."""
    validate_aes_key(key)
    nonce = os.urandom(NONCE_SIZE)
    ciphertext = AESGCM(key).encrypt(nonce, data, associated_data)
    return EncryptedPayload(nonce=nonce, ciphertext=ciphertext)


def decrypt_bytes(payload: EncryptedPayload, key: bytes, associated_data: bytes | None = None) -> bytes:
    """Authenticate and decrypt a payload, using the supplied key only."""
    validate_aes_key(key)
    if len(payload.nonce) != NONCE_SIZE:
        raise DecryptionError("Invalid AES-GCM nonce")

    try:
        return AESGCM(key).decrypt(payload.nonce, payload.ciphertext, associated_data)
    except (InvalidTag, ValueError) as exc:
        raise DecryptionError("Evidence ciphertext authentication failed") from exc

