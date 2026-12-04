from __future__ import annotations

import pytest
from sqlalchemy import select, text

from app.shared import audit
from tests.conftest import CSRF, post, start

P = "/api/v1/privacy"
B = "/api/v1/chat"


def set_pin(c, pin="2468", current=None):
    body = {"pin": pin, **({"current_pin": current} if current else {})}
    return c.put(f"{P}/pin", json=body, headers=CSRF)


@pytest.mark.parametrize("bad", ["123", "123456789", "12ab", "", " 1234"])
def test_pin_format_validated(survivor, bad):
    assert set_pin(survivor, bad).status_code == 422


def test_pin_never_stored_in_plaintext(app, survivor):
    assert set_pin(survivor, "13572468").status_code == 200
    db = app.state.session_factory()
    try:
        dump = " ".join(str(v) for row in db.execute(text("select * from privacy_settings")) for v in row)
        assert "13572468" not in dump
        row = db.execute(text("select pin_salt, pin_hash from privacy_settings")).one()
        assert len(row[0]) == 32 and len(row[1]) == 64  # 16-byte salt, 32-byte scrypt output (hex)
    finally:
        db.close()


def test_cannot_lock_without_pin(survivor):
    r = post(survivor, f"{P}/lock")
    assert r.status_code == 409 and r.json()["error"]["code"] == "PIN_NOT_SET"
    assert survivor.get(f"{B}/conversations").status_code == 200  # still fully usable: no lock-out trap


def test_lock_blocks_every_private_api_until_unlocked(survivor):
    set_pin(survivor)
    assert post(survivor, f"{P}/lock").status_code == 200
    for url in (f"{B}/conversations", f"{P}/settings", "/api/v1/safety-plan", f"{B}/available-professionals"):
        r = survivor.get(url)
        assert r.status_code == 423 and r.json()["error"]["code"] == "SESSION_LOCKED", url
    assert start(survivor).status_code == 423
    # the lock screen can still find out who it is and sign out
    me = survivor.get("/api/v1/auth/me").json()["data"]
    assert me["locked"] is True
    assert post(survivor, f"{P}/unlock", pin="2468").status_code == 200
    assert survivor.get(f"{B}/conversations").status_code == 200
    assert survivor.get("/api/v1/auth/me").json()["data"]["locked"] is False


def test_sign_out_works_while_locked_and_is_the_recovery_path(survivor, make_client):
    set_pin(survivor)
    post(survivor, f"{P}/lock")
    assert post(survivor, "/api/v1/auth/logout").status_code == 200
    assert survivor.get("/api/v1/auth/me").status_code == 401
    fresh = make_client("usr_demo_survivor")  # signing in again gives a normal, unlocked session
    assert fresh.get(f"{B}/conversations").status_code == 200


def test_wrong_pin_rejected_and_lockout_after_five(survivor):
    set_pin(survivor)
    post(survivor, f"{P}/lock")
    for _ in range(5):
        r = post(survivor, f"{P}/unlock", pin="0000")
        assert r.status_code == 403 and r.json()["error"]["code"] == "PIN_INVALID"
    r = post(survivor, f"{P}/unlock", pin="2468")  # even the RIGHT pin is refused during lockout
    assert r.status_code == 429 and r.json()["error"]["code"] == "PIN_LOCKED_OUT"


def test_failed_attempts_are_audited_without_the_pin(app, survivor):
    set_pin(survivor, "9753")
    post(survivor, f"{P}/lock")
    post(survivor, f"{P}/unlock", pin="1111")
    db = app.state.session_factory()
    try:
        evs = db.scalars(select(audit.AuditEvent)).all()
        assert any(e.action == "privacy.pin_failed" for e in evs)
        assert any(e.action == "privacy.lock" for e in evs)
        dump = " ".join(f"{e.action}{e.meta}" for e in evs)
        assert "1111" not in dump and "9753" not in dump
        assert audit.verify_chain(db) is None
    finally:
        db.close()


def test_changing_and_removing_pin_requires_the_current_one(survivor):
    set_pin(survivor, "1111")
    assert set_pin(survivor, "2222").status_code == 422                     # current missing
    assert set_pin(survivor, "2222", current="9999").status_code == 403     # current wrong
    assert set_pin(survivor, "2222", current="1111").status_code == 200
    assert post(survivor, f"{P}/pin/remove", pin="1111").status_code == 403
    r = post(survivor, f"{P}/pin/remove", pin="2222")
    assert r.status_code == 200 and r.json()["data"]["pin_set"] is False


def test_lock_only_affects_the_session_that_locked(survivor, make_client):
    other_device = make_client("usr_demo_survivor")
    set_pin(survivor)
    post(survivor, f"{P}/lock")
    assert survivor.get(f"{B}/conversations").status_code == 423
    assert other_device.get(f"{B}/conversations").status_code == 200


def test_idle_lock_setting(survivor):
    assert survivor.patch(f"{P}/settings", json={"idle_lock_minutes": 5}, headers=CSRF).status_code == 409  # needs a PIN
    set_pin(survivor)
    assert survivor.patch(f"{P}/settings", json={"idle_lock_minutes": 7}, headers=CSRF).status_code == 422
    r = survivor.patch(f"{P}/settings", json={"idle_lock_minutes": 5}, headers=CSRF)
    assert r.json()["data"]["idle_lock_minutes"] == 5
    post(survivor, f"{P}/pin/remove", pin="2468")
    assert survivor.get(f"{P}/settings").json()["data"]["idle_lock_minutes"] is None  # cleared with the PIN


def test_settings_are_per_user(survivor, survivor2):
    set_pin(survivor)
    assert survivor2.get(f"{P}/settings").json()["data"]["pin_set"] is False


def test_requires_auth_and_csrf(make_client, survivor):
    assert make_client().get(f"{P}/settings").status_code == 401
    assert survivor.put(f"{P}/pin", json={"pin": "1234"}).status_code == 403


def test_locked_session_gets_no_websocket_and_lock_closes_live_ones(survivor):
    from starlette.websockets import WebSocketDisconnect

    set_pin(survivor)
    with survivor.websocket_connect(f"{B}/ws") as ws:
        ws.send_json({"type": "ping"})
        assert ws.receive_json() == {"type": "pong"}
        post(survivor, f"{P}/lock")
        with pytest.raises(WebSocketDisconnect) as e:
            ws.receive_json()
        assert e.value.code == 4423
    with pytest.raises(WebSocketDisconnect) as e:
        with survivor.websocket_connect(f"{B}/ws"):
            pass
    assert e.value.code == 4423


def test_messages_are_not_deliverable_while_locked(survivor, lawyer, active_conv):
    set_pin(survivor)
    post(survivor, f"{P}/lock")
    assert post(lawyer, f"{B}/conversations/{active_conv}/messages", body="hello").status_code == 201
    assert survivor.get(f"{B}/conversations/{active_conv}/messages").status_code == 423


@pytest.mark.parametrize("method,path", [
    ("GET", "/api/v1/privacy/settings"), ("PUT", "/api/v1/privacy/pin"), ("POST", "/api/v1/privacy/lock"),
    ("PATCH", "/api/v1/safety-plan/items/acc_mfa"), ("DELETE", "/api/v1/safety-plan/progress"),
])
def test_cors_preflight_allows_every_method_the_frontend_uses(make_client, method, path):
    """Same-origin test clients never trigger CORS, so check the browser's preflight explicitly.
    (Regression: PUT was missing, which silently broke 'set PIN' in real browsers.)"""
    c = make_client()
    r = c.options(path, headers={
        "origin": "http://localhost:3000", "access-control-request-method": method,
        "access-control-request-headers": "content-type,x-galini-csrf",
    })
    assert r.status_code == 200, (method, r.text)
    assert method in r.headers["access-control-allow-methods"]
    assert r.headers["access-control-allow-origin"] == "http://localhost:3000"
    # and a foreign origin must still be refused
    bad = c.options(path, headers={"origin": "http://evil.example", "access-control-request-method": method})
    assert "access-control-allow-origin" not in bad.headers
