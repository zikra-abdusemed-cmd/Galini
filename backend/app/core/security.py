"""Shared security helpers: opaque IDs, token hashing, AES-GCM encryption with bound context."""
from __future__ import annotations

import base64
import hashlib
import hmac
import os
import secrets
from datetime import timedelta

from cryptography.exceptions import InvalidTag
from cryptography.fernet import Fernet
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from app.core.database import utcnow


def new_id(prefix: str) -> str:
    """Opaque, non-sequential public identifier."""
    return f"{prefix}_{secrets.token_urlsafe(12)}"


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


class DecryptionError(Exception):
    pass


def utcnow():
    return __import__("app.core.database", fromlist=["utcnow"]).utcnow()


def new_token() -> str:
    return secrets.token_urlsafe(32)


def session_expiry():
    from app.core.config import get_settings
    return utcnow() + timedelta(minutes=get_settings().session_idle_minutes)


def hash_password(password: str) -> str:
    salt = os.urandom(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1, dklen=32)
    return f"scrypt${base64.urlsafe_b64encode(salt).decode()}${base64.urlsafe_b64encode(digest).decode()}"


def verify_password(password: str, encoded: str | None) -> bool:
    try:
        algorithm, salt_text, digest_text = (encoded or "").split("$", 2)
        if algorithm != "scrypt":
            return False
        salt = base64.urlsafe_b64decode(salt_text)
        actual = hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1, dklen=32)
        return hmac.compare_digest(actual, base64.urlsafe_b64decode(digest_text))
    except (ValueError, TypeError):
        return False


def _evidence_fernet() -> Fernet:
    from app.core.config import get_settings
    configured = get_settings().evidence_encryption_key
    if configured:
        return Fernet(configured.encode())
    # Development fallback is derived from the chat key and never persisted in source control.
    raw = os.environ.get("GALINI_CHAT_KEY", "development-only-evidence-key").encode()
    key = base64.urlsafe_b64encode(hashlib.sha256(raw).digest())
    return Fernet(key)


def encrypt_bytes(data: bytes) -> bytes:
    return _evidence_fernet().encrypt(data)


def decrypt_bytes(data: bytes) -> bytes:
    return _evidence_fernet().decrypt(data)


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
        except (InvalidTag, ValueError) as exc:  # wrong key, tampering, or swapped row
            raise DecryptionError("message could not be decrypted") from exc
