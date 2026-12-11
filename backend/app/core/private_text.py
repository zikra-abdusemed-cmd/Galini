"""Application-level AES-256-GCM protection for private database text fields."""
from __future__ import annotations

import base64

from app.core.security import DecryptionError, MessageCipher


def encrypt_private_text(value: str, *, key: bytes, context: str) -> str:
    blob = MessageCipher(key).encrypt(value, context)
    return "gcm1:" + base64.urlsafe_b64encode(blob).decode("ascii")


def decrypt_private_text(value: str, *, key: bytes, context: str) -> str:
    if not value.startswith("gcm1:"):
        return value  # legacy plaintext; callers should only expose after authorization
    try:
        blob = base64.urlsafe_b64decode(value[5:].encode("ascii"))
        return MessageCipher(key).decrypt(blob, context)
    except Exception as exc:
        raise DecryptionError("private text could not be decrypted") from exc
