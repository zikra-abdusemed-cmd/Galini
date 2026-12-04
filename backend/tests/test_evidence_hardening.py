import pytest

from app.core.config import get_settings
from app.modules.evidence.storage import check_vault_configuration


@pytest.mark.parametrize("has_length", [True, False])
@pytest.mark.parametrize("media_type", ["application/json", "multipart/form-data; boundary=fictional"])
def test_evidence_rejects_excessive_request_bodies(client, monkeypatch, has_length, media_type):
    monkeypatch.setattr(get_settings(), "max_upload_bytes", 1024)
    body = b"x" * (256 * 1024 + get_settings().max_upload_bytes + 1)
    target = "/api/v1/evidence" if media_type.startswith("multipart") else "/api/v1/evidence/export/zip"
    if media_type.startswith("multipart"):
        body = (
            b'--fictional\r\nContent-Disposition: form-data; name="file"; filename="fictional.txt"\r\n'
            b"Content-Type: text/plain\r\n\r\n" + body + b"\r\n--fictional--\r\n"
        )
    if has_length:
        response = client.post(target, content=body, headers={"Content-Type": media_type})
    else:
        chunks = (body[start:start + 64 * 1024] for start in range(0, len(body), 64 * 1024))
        response = client.post(target, content=chunks, headers={"Content-Type": media_type})
    assert response.status_code == 413
    assert response.json()["error"]["code"] == "FILE_TOO_LARGE"


@pytest.mark.parametrize("key", ["", "fictional-passphrase", "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="])
def test_production_requires_an_explicit_fernet_key(monkeypatch, key):
    settings = get_settings()
    monkeypatch.setattr(settings, "environment", "production")
    monkeypatch.setattr(settings, "evidence_encryption_key", key)
    if key.endswith("=") and len(key) == 44:
        check_vault_configuration()
    else:
        with pytest.raises(RuntimeError, match="explicit Fernet"):
            check_vault_configuration()
