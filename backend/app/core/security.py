"""Shared security helpers: opaque IDs, token hashing, AES-GCM encryption with bound context."""
from __future__ import annotations

import hashlib
import os
import secrets

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM


def new_id(prefix: str) -> str:
    """Opaque, non-sequential public identifier."""
    return f"{prefix}_{secrets.token_urlsafe(12)}"


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


class DecryptionError(Exception):
    pass


class MessageCipher:
    """AES-256-GCM. The associated data binds ciphertext to its row so rows cannot be swapped."""

    def __init__(self, key: bytes) -> None:
        self._aead = AESGCM(key)

    def encrypt(self, plaintext: str, aad: str) -> bytes:
        nonce = os.urandom(12)
        return nonce + self._aead.encrypt(nonce, plaintext.encode("utf-8"), aad.encode())

    def decrypt(self, blob: bytes, aad: str) -> str:
        try:
            return self._aead.decrypt(blob[:12], blob[12:], aad.encode()).decode("utf-8")
        except InvalidTag as exc:  # wrong key, tampering, or swapped row
            raise DecryptionError("message could not be decrypted") from exc
