"""Telegram bot: linking, Vault import, auto-removal of files, /clear, safety plan buttons."""
from __future__ import annotations

import os
from datetime import timedelta

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.core.database import utcnow
from app.main import create_app
from app.modules.evidence import telegram

from .conftest import CSRF, ORIGIN

SECRET = "s" * 40
HEADERS = {"X-Telegram-Bot-Api-Secret-Token": SECRET}
CHAT_ID = 4242
PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64
JPEG = b"\xff\xd8\xff\xe0" + b"\x00" * 64


class FakeTelegram:
    def __init__(self) -> None:
        self.calls: list[tuple[str, dict]] = []
        self.next_id = 1000

    async def call(self, token, method, *, payload=None, data=None, files=None, timeout=20):
        self.calls.append((method, payload or data or {}))
        if method in {"sendMessage", "sendDocument"}:
            self.next_id += 1
            return {"message_id": self.next_id}
        return True

    async def download(self, token, file_id):
        return JPEG if file_id == "big" else PNG

    def methods(self, name: str) -> list[dict]:
        return [payload for method, payload in self.calls if method == name]

    def texts(self) -> str:
        return "\n".join(p["text"] for p in self.methods("sendMessage"))


@pytest.fixture()
def fake(monkeypatch):
    fake = FakeTelegram()
    monkeypatch.setattr(telegram, "_call", fake.call)
    monkeypatch.setattr(telegram, "_download", fake.download)
    return fake


@pytest.fixture()
def app(tmp_path, translator, fake):
    settings = Settings(
        env="dev", database_url=f"sqlite:///{tmp_path / 'test.db'}", chat_key=os.urandom(32), demo_auth=True,
        allowed_origins=(ORIGIN,), idle_timeout_minutes=30, absolute_session_hours=12,
        telegram_bot_token="123:abc", telegram_webhook_secret=SECRET, telegram_bot_username="galini_test_bot",
    )
    return create_app(settings, translator=translator)


@pytest.fixture()
def survivor(app):
    with TestClient(app, base_url="http://testserver", headers={"origin": ORIGIN}) as c:
        assert c.post("/api/v1/auth/demo/login", json={"persona_id": "usr_demo_survivor"}, headers=CSRF).status_code == 200
        yield c


_update = iter(range(1, 10_000))


def send(client, *, text=None, message_id=None, **extra):
    message = {"message_id": message_id or next(_update) + 50, "date": 1_700_000_000,
               "chat": {"id": CHAT_ID, "type": "private"}, **extra}
    if text is not None:
        message["text"] = text
    r = client.post("/api/v1/telegram/webhook", json={"update_id": next(_update), "message": message}, headers=HEADERS)
    assert r.status_code == 200
    return message["message_id"]


def tap(client, data, message_id=77):
    r = client.post("/api/v1/telegram/webhook", headers=HEADERS, json={"update_id": next(_update), "callback_query": {
        "id": "cb", "data": data, "message": {"message_id": message_id, "chat": {"id": CHAT_ID, "type": "private"}}}})
    assert r.status_code == 200


def link(client) -> None:
    code = client.post("/api/v1/telegram/link-code", headers=CSRF).json()["data"]["code"]
    send(client, text=f"/start {code}", message_id=5)


def tracked(app):
    with app.state.session_factory() as db:
        return {row.message_id: row.delete_at for row in db.query(telegram.TelegramChatMessage).all()}


def test_rejects_wrong_secret(survivor):
    r = survivor.post("/api/v1/telegram/webhook", json={"update_id": 1}, headers={"X-Telegram-Bot-Api-Secret-Token": "x"})
    assert r.status_code == 403


def test_deep_link_links_chat_and_deletes_code_message(survivor, fake):
    result = survivor.post("/api/v1/telegram/link-code", headers=CSRF).json()["data"]
    assert result["deep_link"] == f"https://t.me/galini_test_bot?start={result['code']}"
    send(survivor, text=f"/start {result['code']}", message_id=5)
    assert {"chat_id": str(CHAT_ID), "message_id": 5} in fake.methods("deleteMessage")
    assert "now linked" in fake.texts()
    assert survivor.get("/api/v1/telegram/status").json()["data"]["linked"] is True


def test_document_is_saved_and_removed_from_chat_after_five_minutes(app, survivor, fake):
    link(survivor)
    message_id = send(survivor, document={"file_id": "f1", "file_size": len(PNG), "file_name": "threat.png",
                                          "mime_type": "image/png"}, caption="Threat screenshot")
    assert "Saved to your Evidence Vault: Threat screenshot" in fake.texts()
    assert "removed from this chat in 5 minutes" in fake.texts()
    items = survivor.get("/api/v1/evidence").json()["data"]["items"]
    assert [item["title"] for item in items] == ["Threat screenshot"]

    delete_at = tracked(app)[message_id]
    assert timedelta(seconds=290) < delete_at - utcnow() <= timedelta(seconds=300)

    # Not yet due: nothing is deleted.
    with app.state.session_factory() as db:
        survivor.portal.call(telegram.sweep_due_messages, db, "123:abc")
    assert {"chat_id": str(CHAT_ID), "message_id": message_id} not in fake.methods("deleteMessage")

    # Five minutes later the sweeper removes the file message from the chat.
    with app.state.session_factory() as db:
        row = db.query(telegram.TelegramChatMessage).filter_by(message_id=message_id).one()
        row.delete_at = utcnow() - timedelta(seconds=1)
        db.commit()
        survivor.portal.call(telegram.sweep_due_messages, db, "123:abc")
    assert {"chat_id": str(CHAT_ID), "message_id": message_id} in fake.methods("deleteMessage")
    assert message_id not in tracked(app)


def test_photo_is_imported(survivor, fake):
    link(survivor)
    send(survivor, photo=[{"file_id": "small", "file_size": 10, "width": 90, "height": 90},
                          {"file_id": "big", "file_size": len(JPEG), "width": 800, "height": 800}])
    assert "Saved to your Evidence Vault: telegram-photo-" in fake.texts()
    items = survivor.get("/api/v1/evidence").json()["data"]["items"]
    assert items[0]["category"] == "image"


def test_unsupported_media_is_still_scheduled_for_removal(app, survivor, fake):
    link(survivor)
    message_id = send(survivor, voice={"file_id": "v", "file_size": 100})
    assert "can't save voice notes" in fake.texts()
    assert tracked(app)[message_id] is not None


def test_clear_removes_tracked_messages(app, survivor, fake):
    link(survivor)
    question = send(survivor, text="someone is harassing me online")
    send(survivor, text="/clear")
    deleted = {p["message_id"] for p in fake.methods("deleteMessage")}
    assert question in deleted
    assert all(message_id in deleted for message_id in range(1001, fake.next_id))


def test_plan_buttons_mark_steps(survivor, fake):
    link(survivor)
    send(survivor, text="/plan")
    assert "0 of" in fake.methods("sendMessage")[-1]["text"]
    first = fake.methods("sendMessage")[-1]["reply_markup"]["inline_keyboard"][0][0]["callback_data"]
    assert first.startswith("plan:c:")
    tap(survivor, first)
    assert "1 of" in fake.methods("editMessageText")[-1]["text"]
    plan = survivor.get("/api/v1/safety-plan", headers=CSRF).json()["data"]
    assert plan["summary"]["complete"] == 1


def test_evidence_verify_and_support_and_guide(survivor, fake):
    link(survivor)
    send(survivor, document={"file_id": "f1", "file_size": len(PNG), "file_name": "a.png", "mime_type": "image/png"})
    send(survivor, text="/verify 1")
    assert "is intact" in fake.texts()
    send(survivor, text="/support")
    assert "Support organizations" in fake.texts()
    send(survivor, text="/guide")
    scenario = fake.methods("sendMessage")[-1]["reply_markup"]["inline_keyboard"][0][0]["callback_data"]
    tap(survivor, scenario)
    assert "Matched scenario" in fake.texts()


def test_unlinked_chat_gets_instructions_only(survivor, fake):
    send(survivor, text="/evidence")
    assert "Link my Telegram chat" in fake.texts()
    assert "Evidence Vault records" not in fake.texts()


def test_every_chat_message_is_removed_after_five_minutes(app, survivor, fake):
    link(survivor)
    question = send(survivor, text="someone keeps messaging me")
    rows = tracked(app)
    assert rows[question] is not None, "the user's text message must be scheduled for removal"
    replies = [message_id for message_id in rows if message_id > 1000]
    assert replies and all(rows[message_id] is not None for message_id in replies), "bot replies must expire too"
    for message_id, delete_at in rows.items():
        assert delete_at - utcnow() <= timedelta(seconds=300)

    with app.state.session_factory() as db:
        for row in db.query(telegram.TelegramChatMessage).all():
            row.delete_at = utcnow() - timedelta(seconds=1)
        db.commit()
        survivor.portal.call(telegram.sweep_due_messages, db, "123:abc")
    deleted = {p["message_id"] for p in fake.methods("deleteMessage")}
    assert question in deleted and set(replies) <= deleted
    assert tracked(app) == {}


def test_telegram_upload_is_listed_on_website_with_alias_mime_and_source(survivor, fake):
    link(survivor)
    send(survivor, document={"file_id": "f1", "file_size": len(PNG), "file_name": "shot.png",
                             "mime_type": "image/x-png"})
    assert "Saved to your Evidence Vault: shot.png" in fake.texts()
    items = survivor.get("/api/v1/evidence").json()["data"]["items"]
    assert len(items) == 1
    assert items[0]["source"] == "telegram"
    assert items[0]["original_filename"] == "shot.png"


def test_storage_failure_is_reported_to_the_user_and_nothing_is_saved(survivor, fake, monkeypatch):
    from app.modules.evidence import storage as evidence_storage

    def unavailable(data, filename):
        raise evidence_storage.EvidenceStorageUnavailable("Evidence storage upload failed: HTTP 400: Bucket not found")

    monkeypatch.setattr(telegram, "store_blob", unavailable)
    link(survivor)
    send(survivor, document={"file_id": "f1", "file_size": len(PNG), "file_name": "a.png", "mime_type": "image/png"})
    assert "could not store this file right now, so it was NOT saved" in fake.texts()
    assert survivor.get("/api/v1/evidence").json()["data"]["items"] == []
