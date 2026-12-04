from __future__ import annotations

import pytest
from sqlalchemy import select, text

from app.modules.chat.models import Message
from app.shared import audit
from tests.conftest import CSRF, ORIGIN, post, start

B = "/api/v1/chat"


# ------------------------------------------------------------------ consent & directory
def test_survivor_sees_only_verified_professionals(survivor):
    pros = survivor.get(f"{B}/available-professionals").json()["data"]
    ids = {p["id"] for p in pros}
    assert "usr_demo_lawyer" in ids and "usr_demo_unverified" not in ids
    assert all(p["verified"] for p in pros)


def test_professional_cannot_browse_directory(lawyer):
    assert lawyer.get(f"{B}/available-professionals").status_code == 403


def test_consent_is_required(survivor):
    r = start(survivor, consent=False)
    assert r.status_code == 422 and r.json()["error"]["code"] == "CONSENT_REQUIRED"


def test_cannot_start_with_unverified_or_non_professional(survivor):
    assert start(survivor, pro="usr_demo_unverified").status_code == 404
    assert start(survivor, pro="usr_demo_survivor2").status_code == 404
    assert start(survivor, pro="does-not-exist").status_code == 404


def test_professional_cannot_start_conversation(lawyer):
    assert start(lawyer, pro="usr_demo_counselor").status_code == 403


def test_start_is_idempotent_for_open_request(survivor):
    a = start(survivor).json()["data"]["id"]
    assert start(survivor).json()["data"]["id"] == a


# ------------------------------------------------------------------ pending / accept flow
def test_pending_allows_one_intro_message_then_waits(survivor, lawyer):
    cid = start(survivor).json()["data"]["id"]
    assert post(survivor, f"{B}/conversations/{cid}/messages", body="Hello").status_code == 201
    r = post(survivor, f"{B}/conversations/{cid}/messages", body="Hello?")
    assert r.status_code == 409 and r.json()["error"]["code"] == "AWAITING_REPLY"
    r = post(lawyer, f"{B}/conversations/{cid}/messages", body="hi")
    assert r.status_code == 409 and r.json()["error"]["code"] == "CONVERSATION_PENDING"


def test_only_professional_can_respond(survivor):
    cid = start(survivor).json()["data"]["id"]
    assert post(survivor, f"{B}/conversations/{cid}/respond", action="accept").status_code == 403


def test_decline_closes_conversation(survivor, lawyer):
    cid = start(survivor).json()["data"]["id"]
    assert post(lawyer, f"{B}/conversations/{cid}/respond", action="decline").json()["data"]["status"] == "declined"
    assert post(survivor, f"{B}/conversations/{cid}/messages", body="x").status_code == 409
    # cannot answer twice
    assert post(lawyer, f"{B}/conversations/{cid}/respond", action="accept").status_code == 409


# ------------------------------------------------------------------ messaging
def test_message_roundtrip_and_ordering(survivor, lawyer, active_conv):
    post(survivor, f"{B}/conversations/{active_conv}/messages", body="first")
    post(lawyer, f"{B}/conversations/{active_conv}/messages", body="second")
    msgs = lawyer.get(f"{B}/conversations/{active_conv}/messages").json()["data"]["messages"]
    assert [m["body"] for m in msgs] == ["first", "second"]
    assert [m["from_me"] for m in msgs] == [False, True]


def test_messages_encrypted_at_rest(app, survivor, active_conv):
    secret = "UNIQUE-PLAINTEXT-MARKER-123"
    post(survivor, f"{B}/conversations/{active_conv}/messages", body=secret)
    db = app.state.session_factory()
    try:
        blob = db.scalar(select(Message.ciphertext))
        assert secret.encode() not in blob
        raw = b"".join(bytes(r[0]) for r in db.execute(text("select ciphertext from chat_messages")))
        assert secret.encode() not in raw
    finally:
        db.close()


def test_ciphertext_bound_to_row(app, survivor, active_conv):
    """Swapping ciphertext between rows must not decrypt (AAD binding)."""
    post(survivor, f"{B}/conversations/{active_conv}/messages", body="one")
    post(survivor, f"{B}/conversations/{active_conv}/messages", body="two")
    db = app.state.session_factory()
    try:
        a, b = db.scalars(select(Message).order_by(Message.seq)).all()
        a.ciphertext, b.ciphertext = b.ciphertext, a.ciphertext
        db.commit()
    finally:
        db.close()
    bodies = [m["body"] for m in survivor.get(f"{B}/conversations/{active_conv}/messages").json()["data"]["messages"]]
    assert "one" not in bodies and "two" not in bodies


def test_idempotent_send_with_client_msg_id(survivor, active_conv):
    url = f"{B}/conversations/{active_conv}/messages"
    a = post(survivor, url, body="hi", client_msg_id="abc123").json()["data"]["id"]
    b = post(survivor, url, body="hi", client_msg_id="abc123").json()["data"]["id"]
    assert a == b
    assert len(survivor.get(url).json()["data"]["messages"]) == 1


@pytest.mark.parametrize("body", ["", "   ", "x" * 4001])
def test_invalid_bodies_rejected(survivor, active_conv, body):
    assert post(survivor, f"{B}/conversations/{active_conv}/messages", body=body).status_code in (422,)


def test_extra_fields_rejected_mass_assignment(survivor, active_conv):
    r = post(survivor, f"{B}/conversations/{active_conv}/messages", body="x", sender_id="usr_demo_lawyer")
    assert r.status_code == 422


def test_pagination(survivor, active_conv):
    url = f"{B}/conversations/{active_conv}/messages"
    for i in range(5):
        post(survivor, url, body=f"m{i}")
    page = survivor.get(url, params={"limit": 2}).json()["data"]
    assert [m["body"] for m in page["messages"]] == ["m3", "m4"] and page["has_more"]
    older = survivor.get(url, params={"limit": 2, "before": page["messages"][0]["id"]}).json()["data"]
    assert [m["body"] for m in older["messages"]] == ["m1", "m2"]


def test_read_receipts(survivor, lawyer, active_conv):
    url = f"{B}/conversations/{active_conv}"
    mid = post(survivor, f"{url}/messages", body="hi").json()["data"]["id"]
    assert lawyer.get(f"{B}/conversations").json()["data"][0]["unread_count"] == 1
    assert post(lawyer, f"{url}/read", up_to_message_id=mid).json()["data"]["marked"] == 1
    assert lawyer.get(f"{B}/conversations").json()["data"][0]["unread_count"] == 0
    assert survivor.get(f"{url}/messages").json()["data"]["messages"][0]["read"] is True
    # own messages are never "marked read" by their sender
    assert post(survivor, f"{url}/read", up_to_message_id=mid).json()["data"]["marked"] == 0


def test_list_view_has_no_message_preview(survivor, active_conv):
    post(survivor, f"{B}/conversations/{active_conv}/messages", body="PRIVATE-CONTENT")
    assert "PRIVATE-CONTENT" not in survivor.get(f"{B}/conversations").text


# ------------------------------------------------------------------ access control
def test_outsider_gets_404_everywhere_and_attempt_is_audited(app, make_client, survivor, active_conv):
    outsider = make_client("usr_demo_survivor2")
    base = f"{B}/conversations/{active_conv}"
    assert outsider.get(base).status_code == 404
    assert outsider.get(f"{base}/messages").status_code == 404
    assert post(outsider, f"{base}/messages", body="intrude").status_code == 404
    assert post(outsider, f"{base}/end").status_code == 404
    assert outsider.delete(base, headers=CSRF).status_code == 404
    assert outsider.get(f"{B}/conversations").json()["data"] == []
    db = app.state.session_factory()
    try:
        n = db.scalars(select(audit.AuditEvent).where(audit.AuditEvent.action == "access.denied")).all()
        assert len(n) >= 5
    finally:
        db.close()


def test_other_professional_cannot_access(make_client, active_conv):
    other = make_client("usr_demo_counselor")
    assert other.get(f"{B}/conversations/{active_conv}/messages").status_code == 404


def test_unauthenticated_is_401(make_client):
    anon = make_client()
    assert anon.get(f"{B}/conversations").status_code == 401


def test_csrf_header_required_on_state_change(survivor):
    r = survivor.post(f"{B}/conversations", json={"professional_id": "usr_demo_lawyer", "consent": True})
    assert r.status_code == 403 and r.json()["error"]["code"] == "CSRF_CHECK_FAILED"


def test_errors_do_not_echo_input(survivor, active_conv):
    r = post(survivor, f"{B}/conversations/{active_conv}/messages", body="x" * 5000)
    assert "xxxx" not in r.text and r.json()["error"]["request_id"]


# ------------------------------------------------------------------ lifecycle
def test_end_blocks_further_messages(survivor, lawyer, active_conv):
    assert post(lawyer, f"{B}/conversations/{active_conv}/end").json()["data"]["status"] == "ended"
    assert post(survivor, f"{B}/conversations/{active_conv}/messages", body="x").status_code == 409


def test_only_survivor_can_delete_and_it_erases_messages(app, survivor, lawyer, active_conv):
    post(survivor, f"{B}/conversations/{active_conv}/messages", body="bye")
    assert lawyer.delete(f"{B}/conversations/{active_conv}", headers=CSRF).status_code == 403
    assert survivor.delete(f"{B}/conversations/{active_conv}", headers=CSRF).status_code == 200
    db = app.state.session_factory()
    try:
        assert db.scalar(select(Message.id)) is None
    finally:
        db.close()
    assert lawyer.get(f"{B}/conversations/{active_conv}").status_code == 404


def test_block_hides_conversation_from_professional(survivor, lawyer, active_conv):
    assert post(lawyer, f"{B}/conversations/{active_conv}/block").status_code == 403
    assert post(survivor, f"{B}/conversations/{active_conv}/block").json()["data"]["status"] == "blocked"
    assert lawyer.get(f"{B}/conversations").json()["data"] == []


def test_disappearing_messages(app, survivor, lawyer, active_conv):
    url = f"{B}/conversations/{active_conv}"
    assert survivor.patch(f"{url}/settings", json={"disappearing_seconds": 12345}, headers=CSRF).status_code == 422
    assert lawyer.patch(f"{url}/settings", json={"disappearing_seconds": 3600}, headers=CSRF).status_code == 403
    assert survivor.patch(f"{url}/settings", json={"disappearing_seconds": 3600}, headers=CSRF).status_code == 200
    assert post(survivor, f"{url}/messages", body="temp").json()["data"]["expires_at"]
    db = app.state.session_factory()
    try:
        from datetime import timedelta
        from app.core.database import utcnow
        m = db.scalar(select(Message))
        m.expires_at = utcnow() - timedelta(seconds=1)
        db.commit()
    finally:
        db.close()
    assert survivor.get(f"{url}/messages").json()["data"]["messages"] == []


# ------------------------------------------------------------------ audit log
def test_audit_chain_intact_never_contains_bodies_and_detects_tampering(app, survivor, active_conv):
    post(survivor, f"{B}/conversations/{active_conv}/messages", body="AUDIT-SECRET")
    db = app.state.session_factory()
    try:
        assert audit.verify_chain(db) is None
        dump = " ".join(f"{e.action}{e.target}{e.meta}" for e in db.scalars(select(audit.AuditEvent)))
        assert "AUDIT-SECRET" not in dump
        ev = db.scalars(select(audit.AuditEvent).order_by(audit.AuditEvent.seq)).first()
        ev.action = "tampered"
        db.commit()
        assert audit.verify_chain(db) == ev.seq
    finally:
        db.close()


# ------------------------------------------------------------------ websocket
def test_ws_requires_auth_and_allowed_origin(make_client):
    from starlette.websockets import WebSocketDisconnect

    anon = make_client()
    with pytest.raises(WebSocketDisconnect):
        with anon.websocket_connect(f"{B}/ws"):
            pass
    authed = make_client("usr_demo_survivor")
    with pytest.raises(WebSocketDisconnect):
        with authed.websocket_connect(f"{B}/ws", headers={"origin": "http://evil.example"}):
            pass


def test_ws_delivers_messages_only_to_participants(make_client, survivor, lawyer, active_conv):
    outsider = make_client("usr_demo_survivor2")
    with lawyer.websocket_connect(f"{B}/ws") as ws_l, outsider.websocket_connect(f"{B}/ws") as ws_o:
        post(survivor, f"{B}/conversations/{active_conv}/messages", body="live")
        ev = ws_l.receive_json()
        assert ev["type"] == "message" and ev["message"]["body"] == "live" and ev["message"]["from_me"] is False
        ws_o.send_json({"type": "ping"})
        assert ws_o.receive_json() == {"type": "pong"}  # nothing was queued before the pong


def test_ws_typing_only_between_participants(make_client, survivor, lawyer, active_conv):
    outsider = make_client("usr_demo_survivor2")
    with lawyer.websocket_connect(f"{B}/ws") as ws_l, outsider.websocket_connect(f"{B}/ws") as ws_o:
        ws_o.send_json({"type": "typing", "conversation_id": active_conv})  # not a participant: ignored
        with survivor.websocket_connect(f"{B}/ws") as ws_s:
            ws_s.send_json({"type": "typing", "conversation_id": active_conv})
            assert ws_l.receive_json() == {"type": "typing", "conversation_id": active_conv}
