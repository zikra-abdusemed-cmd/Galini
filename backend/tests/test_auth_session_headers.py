from fastapi.testclient import TestClient
from uuid import uuid4

from app.core.config import get_settings
from app.main import app


def test_session_check_is_private_and_secure_cookie_mode_is_enforced(client, monkeypatch):
    monkeypatch.setattr(get_settings(), "cookie_secure", True)
    browser = TestClient(app, base_url="https://testserver")
    registered = browser.post("/api/v1/auth/register", json={
        "email": f"fictional-secure-cookie-{uuid4().hex}@example.com",
        "password": "fictional-test-password",
    })
    assert registered.status_code == 200
    cookies = [value.lower() for value in registered.headers.get_list("set-cookie")]
    session = next(value for value in cookies if value.startswith("galini_session="))
    csrf = next(value for value in cookies if value.startswith("galini_csrf="))
    assert "; secure" in session and "; httponly" in session and "samesite=lax" in session
    assert "; secure" in csrf and "httponly" not in csrf
    assert browser.get("http://testserver/api/v1/auth/me").status_code == 401
    verified = browser.get("/api/v1/auth/me")
    assert verified.status_code == 200
    assert verified.headers["cache-control"] == "private, no-store"
