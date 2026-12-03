import hashlib
import hmac
import secrets
from datetime import UTC, datetime, timedelta

from cryptography.fernet import Fernet, InvalidToken
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC

from app.core.config import get_settings

PASSWORD_ITERATIONS = 210_000
PIN_ITERATIONS = 210_000


def _derive(secret: str, salt: bytes, iterations: int) -> bytes:
    kdf = PBKDF2HMAC(algorithm=hashes.SHA256(), length=32, salt=salt, iterations=iterations)
    return kdf.derive(secret.encode("utf-8"))


def hash_secret(secret: str, iterations: int = PASSWORD_ITERATIONS) -> str:
    salt = secrets.token_bytes(16)
    digest = _derive(secret, salt, iterations)
    return f"{iterations}${salt.hex()}${digest.hex()}"


def verify_secret(secret: str, stored: str) -> bool:
    try:
        iterations_s, salt_hex, digest_hex = stored.split("$", 2)
        digest = _derive(secret, bytes.fromhex(salt_hex), int(iterations_s))
        return hmac.compare_digest(digest.hex(), digest_hex)
    except (ValueError, TypeError):
        return False


def hash_password(password: str) -> str:
    return hash_secret(password, PASSWORD_ITERATIONS)


def verify_password(password: str, stored: str) -> bool:
    return verify_secret(password, stored)


def hash_pin(pin: str) -> str:
    return hash_secret(pin, PIN_ITERATIONS)


def verify_pin(pin: str, stored: str) -> bool:
    return verify_secret(pin, stored)


def new_token() -> str:
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def utcnow() -> datetime:
    return datetime.now(UTC)


def session_expiry() -> datetime:
    settings = get_settings()
    return utcnow() + timedelta(minutes=settings.session_idle_minutes)


def get_fernet() -> Fernet:
    settings = get_settings()
    key = settings.evidence_encryption_key.strip()
    if not key:
        key_path = get_settings().upload_dir
        from pathlib import Path

        path = Path(key_path).parent / ".evidence_key"
        if path.exists():
            key = path.read_text(encoding="utf-8").strip()
        else:
            key = Fernet.generate_key().decode("ascii")
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(key, encoding="utf-8")
    if isinstance(key, str) and not key.startswith("gAAAA") and len(key) != 44:
        # Allow raw fernet keys; generate if the env value is a placeholder.
        try:
            return Fernet(key.encode("ascii") if isinstance(key, str) else key)
        except (ValueError, Exception):
            derived = hashlib.sha256(key.encode("utf-8")).digest()
            import base64

            return Fernet(base64.urlsafe_b64encode(derived))
    return Fernet(key.encode("ascii") if isinstance(key, str) else key)


def encrypt_bytes(data: bytes) -> bytes:
    return get_fernet().encrypt(data)


def decrypt_bytes(data: bytes) -> bytes:
    try:
        return get_fernet().decrypt(data)
    except InvalidToken as exc:
        raise ValueError("Unable to decrypt stored file.") from exc
