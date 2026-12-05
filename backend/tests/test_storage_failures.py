"""Remote evidence storage failures must give a clear, safe error — never a bare 500 or a half-saved record."""
from __future__ import annotations

import io

import httpx
import pytest

from app.core.config import get_settings
from app.modules.evidence import storage
from tests.test_api import auth_headers, register


@pytest.fixture()
def supabase_env(monkeypatch):
    monkeypatch.setenv("EVIDENCE_STORAGE_BACKEND", "supabase")
    monkeypatch.setenv("SUPABASE_URL", "https://project.supabase.example")
    monkeypatch.setenv("SUPABASE_SERVICE_ROLE_KEY", "test-service-key")
    monkeypatch.setenv("SUPABASE_EVIDENCE_BUCKET", "evidence-private")
    get_settings.cache_clear()  # settings are cached per process
    yield
    get_settings.cache_clear()


def _bucket_missing(*args, **kwargs):
    request = httpx.Request("POST", "https://project.supabase.example/storage/v1/object/evidence-private/x.bin")
    return httpx.Response(400, json={"statusCode": "404", "error": "Bucket not found"}, request=request)


def _upload(client, user):
    return client.post(
        "/api/v1/evidence",
        data={"title": "Fictional test file", "category": "note"},
        files={"file": ("note.txt", io.BytesIO(b"fictional evidence bytes"), "text/plain")},
        headers=auth_headers(user["csrf_token"]),
    )


def test_missing_bucket_returns_storage_unavailable_and_saves_nothing(client, supabase_env, monkeypatch, caplog):
    monkeypatch.setattr(storage.httpx, "post", _bucket_missing)
    user = register(client, "storage-missing@example.com")
    response = _upload(client, user)
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "STORAGE_UNAVAILABLE"
    assert "Bucket not found" in caplog.text  # the operator can see why in the logs
    assert "fictional evidence bytes" not in caplog.text and "test-service-key" not in caplog.text
    listed = client.get("/api/v1/evidence", headers=auth_headers(user["csrf_token"])).json()["data"]["items"]
    assert listed == []


def test_network_error_and_missing_credentials_are_handled(client, supabase_env, monkeypatch):
    user = register(client, "storage-network@example.com")

    def offline(*args, **kwargs):
        raise httpx.ConnectError("connection refused")

    monkeypatch.setattr(storage.httpx, "post", offline)
    assert _upload(client, user).status_code == 503
    monkeypatch.delenv("SUPABASE_SERVICE_ROLE_KEY")
    get_settings.cache_clear()
    assert _upload(client, user).json()["error"]["code"] == "STORAGE_UNAVAILABLE"


def test_notes_without_files_still_save_when_storage_is_down(client, supabase_env, monkeypatch):
    monkeypatch.setattr(storage.httpx, "post", _bucket_missing)
    user = register(client, "storage-note@example.com")
    response = client.post("/api/v1/evidence", data={"title": "Text-only note", "category": "note"},
                           headers=auth_headers(user["csrf_token"]))
    assert response.status_code == 200


def test_startup_self_check_explains_the_problem(supabase_env, monkeypatch):
    def bucket_lookup(url, **kwargs):
        return httpx.Response(400, json={"error": "Bucket not found"}, request=httpx.Request("GET", url))

    monkeypatch.setattr(storage.httpx, "get", bucket_lookup)
    assert "Bucket not found" in storage.check_remote_storage()

    def public_bucket(url, **kwargs):
        return httpx.Response(200, json={"id": "evidence-private", "public": True}, request=httpx.Request("GET", url))

    monkeypatch.setattr(storage.httpx, "get", public_bucket)
    assert "PUBLIC" in storage.check_remote_storage()
    monkeypatch.setenv("EVIDENCE_STORAGE_BACKEND", "local")
    get_settings.cache_clear()
    assert storage.check_remote_storage() is None


def test_health_reports_storage_state(client):
    assert client.get("/api/v1/health").json()["data"]["storage"] in {"local", "checking"}
