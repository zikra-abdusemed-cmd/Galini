from pathlib import Path

import pytest
from cryptography.exceptions import InvalidTag

from app.modules.evidence.encryption import (
    DecryptionError,
    decrypt_bytes,
    encrypt_bytes,
)
from app.modules.evidence.hashing import sha256_bytes
from app.modules.evidence.integrity import verify_bytes
from app.modules.evidence.preservation import preserve_original
from app.modules.evidence.validation import (
    FileValidationConfig,
    InvalidEvidenceFile,
    validate_evidence_file,
)


KEY = bytes(range(32))


def test_sha256_hash_successful():
    assert sha256_bytes(b"evidence") == sha256_bytes(b"evidence")
    assert len(sha256_bytes(b"evidence")) == 64


def test_aes_gcm_encrypt_decrypt_successful():
    plaintext = b"\x89PNG\r\n\x1a\nsynthetic evidence"
    payload = encrypt_bytes(plaintext, KEY, b"evidence-id")

    assert len(payload.nonce) == 12
    assert payload.ciphertext != plaintext
    assert decrypt_bytes(payload, KEY, b"evidence-id") == plaintext


def test_secure_nonces_are_different():
    first = encrypt_bytes(b"same bytes", KEY)
    second = encrypt_bytes(b"same bytes", KEY)
    assert first.nonce != second.nonce
    assert first.ciphertext != second.ciphertext


def test_modified_evidence_fails_integrity_verification():
    original = sha256_bytes(b"original evidence")
    result = verify_bytes(b"modified evidence", original)
    assert not result.intact
    assert "do not match" in result.plain_language_message


def test_original_evidence_passes_integrity_verification():
    original = sha256_bytes(b"original evidence")
    result = verify_bytes(b"original evidence", original)
    assert result.intact
    assert "match" in result.plain_language_message


def test_corrupted_ciphertext_fails_authentication():
    payload = encrypt_bytes(b"protected", KEY)
    corrupted = payload.ciphertext[:-1] + bytes([payload.ciphertext[-1] ^ 1])

    with pytest.raises(DecryptionError):
        decrypt_bytes(type(payload)(payload.nonce, corrupted), KEY)


def test_incorrect_key_fails_authentication():
    payload = encrypt_bytes(b"protected", KEY)
    wrong_key = bytes([value ^ 1 for value in KEY])

    with pytest.raises(DecryptionError):
        decrypt_bytes(payload, wrong_key)


@pytest.mark.parametrize("bad_key", [b"", b"x" * 31, b"x" * 33])
def test_invalid_aes_key_is_rejected(bad_key):
    with pytest.raises(ValueError, match="32-byte"):
        encrypt_bytes(b"test", bad_key)


def test_invalid_file_extension_is_rejected():
    with pytest.raises(InvalidEvidenceFile, match="type"):
        validate_evidence_file("test.exe", b"MZ executable")


def test_file_size_limit_is_enforced():
    config = FileValidationConfig(max_size_bytes=3, allowed_extensions=frozenset({".txt"}))
    with pytest.raises(InvalidEvidenceFile, match="size"):
        validate_evidence_file("test.txt", b"four", config)


def test_declared_mime_must_match_content():
    config = FileValidationConfig(
        max_size_bytes=100,
        allowed_extensions=frozenset({".png"}),
        allowed_mime_types=frozenset({"image/png"}),
    )
    with pytest.raises(InvalidEvidenceFile, match="does not match"):
        validate_evidence_file("test.png", b"\x89PNG\r\n\x1a\nfake", config, "text/plain")


def test_mime_and_extension_validation_success():
    config = FileValidationConfig(
        max_size_bytes=100,
        allowed_extensions=frozenset({".png"}),
        allowed_mime_types=frozenset({"image/png"}),
    )
    data = b"\x89PNG\r\n\x1a\nsynthetic"
    assert validate_evidence_file("proof.png", data, config, "image/png") == "proof.png"


def test_safe_filename_removes_paths():
    assert validate_evidence_file("..\\folder\\proof.txt", b"safe synthetic text") == "proof.txt"


def test_original_bytes_are_preserved_exactly(tmp_path: Path):
    data = b"\x89PNG\r\n\x1a\noriginal bytes\x00\xff"
    preserved = preserve_original(data, "..\\private.png", tmp_path)
    stored = Path(preserved.storage_path)

    assert stored.read_bytes() == data
    assert preserved.original_filename == "private.png"
    assert preserved.size_bytes == len(data)

