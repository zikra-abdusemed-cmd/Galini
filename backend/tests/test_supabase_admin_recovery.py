import io
import json
from urllib.parse import parse_qs, urlsplit

from app.provision_admin import provision_admin


def test_provisioned_admin_can_migrate_via_galini_recovery(client, app, monkeypatch):
    email = "admin@example.test"
    with app.state.session_factory() as db:
        provision_admin(db, email=email, password="legacy-password")

    settings = app.state.settings
    settings.supabase_auth_enabled = True
    settings.supabase_auth_url = "https://auth.example.test"
    settings.supabase_anon_key = "test-key"
    monkeypatch.setenv("GALINI_PUBLIC_URL", "https://galini.example.test/")
    identity = {"id": "test-identity", "email": email, "email_confirmed_at": "2026-01-01T00:00:00Z"}

    def provider(request, timeout):
        url = urlsplit(request.full_url)
        if url.path == "/auth/v1/recover":
            assert parse_qs(url.query) == {"redirect_to": ["https://galini.example.test/reset-password"]}
            assert json.loads(request.data) == {"email": email}
            return io.BytesIO(b"{}")
        if url.path == "/auth/v1/user":
            assert request.get_method() == "PUT"
            assert request.get_header("Authorization") == "Bearer test-recovery-token"
            return io.BytesIO(json.dumps(identity).encode())
        assert url.path == "/auth/v1/token"
        return io.BytesIO(json.dumps({"user": identity}).encode())

    monkeypatch.setattr("app.core.auth.urllib.request.urlopen", provider)
    credentials = {"email": email, "password": "provider-password"}
    login = client.post("/api/v1/auth/login", json=credentials)
    assert login.json()["error"]["code"] == "ACCOUNT_MIGRATION_REQUIRED"
    assert client.get("/api/v1/admin/overview").status_code == 401
    assert client.post("/api/v1/auth/forgot-password", json={"email": email}).status_code == 200
    new_password = "new-provider-password"
    reset = client.post("/api/v1/auth/reset-password", json={"password": new_password},
                        headers={"Authorization": "Bearer test-recovery-token"})
    assert reset.status_code == 200
    login = client.post("/api/v1/auth/login", json={"email": email, "password": new_password})
    assert login.json()["data"]["role"] == "admin"
    assert client.get("/api/v1/admin/overview").status_code == 200
