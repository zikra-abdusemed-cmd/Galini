"""Explicit, account-linked Telegram delivery for Evidence Vault files."""
from __future__ import annotations

import hashlib
import hmac
import json
import re
import secrets
from datetime import datetime, timedelta
from pathlib import Path
from uuid import uuid4

import httpx
from fastapi import APIRouter, Depends, Header, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import DateTime, String, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.core.auth import AuthContext, require_csrf_header, require_recent_reauth, require_unlocked
from app.core.database import Base, get_db, utcnow
from app.core.models import AssistantMessage, AssistantSession, EvidenceRecord
from app.core.security import encrypt_bytes
from app.shared.audit import append_audit
from app.modules.assistant.engine import build_response

from .audit import AuditEventType as Event
from .storage import append_event, delete_blob, lock_vault, store_blob
from .export import verified_original
from .hashing import sha256_bytes
from .metadata import open_metadata, seal_metadata
from .router import CATEGORIES, MIME_BY_EXTENSION
from .validation import FileValidationConfig, InvalidEvidenceFile, infer_content_type, validate_evidence_file

router = APIRouter(prefix="/api/v1/telegram", tags=["telegram"])


class TelegramLink(Base):
    __tablename__ = "telegram_account_links"

    user_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    chat_id: Mapped[str] = mapped_column(String(64), unique=True)


class TelegramLinkCode(Base):
    __tablename__ = "telegram_link_codes"

    code_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[str] = mapped_column(String(36), index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)


class TelegramAssistantSession(Base):
    __tablename__ = "telegram_assistant_sessions"

    user_id: Mapped[str] = mapped_column(String(40), primary_key=True)
    session_id: Mapped[str] = mapped_column(String(36), unique=True)


class TelegramProcessedUpdate(Base):
    __tablename__ = "telegram_processed_updates"

    update_id: Mapped[int] = mapped_column(primary_key=True)
    processed_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=utcnow)


def _configured(request: Request) -> tuple[str, str]:
    settings = request.app.state.settings
    token = settings.telegram_bot_token
    secret = settings.telegram_webhook_secret
    if not token or not secret or not settings.telegram_bot_username:
        raise HTTPException(status_code=503, detail="TELEGRAM_NOT_CONFIGURED")
    return token, secret


@router.get("/status")
def telegram_status(request: Request, ctx: AuthContext = Depends(require_unlocked), db: Session = Depends(get_db)):
    try:
        _configured(request)
    except HTTPException:
        return {"data": {"configured": False, "linked": False}}
    return {"data": {
        "configured": True,
        "linked": db.get(TelegramLink, ctx.user.id) is not None,
        "bot_username": request.app.state.settings.telegram_bot_username,
    }}


@router.post("/link-code", dependencies=[Depends(require_csrf_header)])
def create_link_code(request: Request, ctx: AuthContext = Depends(require_unlocked), db: Session = Depends(get_db)):
    _configured(request)
    code = secrets.token_urlsafe(18)
    code_hash = hashlib.sha256(code.encode()).hexdigest()
    db.query(TelegramLinkCode).filter(TelegramLinkCode.user_id == ctx.user.id).delete()
    db.add(TelegramLinkCode(code_hash=code_hash, user_id=ctx.user.id, expires_at=utcnow() + timedelta(minutes=10)))
    db.commit()
    return {"data": {"code": code}}


@router.post("/webhook")
async def telegram_webhook(
    request: Request,
    db: Session = Depends(get_db),
    secret_header: str | None = Header(None, alias="X-Telegram-Bot-Api-Secret-Token"),
):
    _, secret = _configured(request)
    if not secret_header or not hmac.compare_digest(secret_header, secret):
        raise HTTPException(status_code=403, detail="FORBIDDEN")
    update = await request.json()
    update_id = update.get("update_id")
    if isinstance(update_id, int) and db.get(TelegramProcessedUpdate, update_id):
        return {"ok": True}
    message = update.get("message") or update.get("edited_message") or {}
    chat = message.get("chat", {})
    chat_id = chat.get("id") if chat.get("type") == "private" else None
    text = message.get("text") or ""
    match = re.fullmatch(r"/link(?:@[A-Za-z0-9_]+)?\s+([A-Za-z0-9_-]{20,80})", text.strip())
    if chat_id is None:
        return {"ok": True}
    if match:
        code_hash = hashlib.sha256(match.group(1).encode()).hexdigest()
        link_code = db.get(TelegramLinkCode, code_hash)
        if not link_code or link_code.expires_at < utcnow():
            await _send_message(request, chat_id, "That link code is invalid or expired. Generate a new code in Galini and try again.")
            _mark_update(db, update_id)
            db.commit()
            return {"ok": True}
        existing = db.get(TelegramLink, link_code.user_id)
        owner = db.scalar(select(TelegramLink).where(TelegramLink.chat_id == str(chat_id)))
        if owner and owner.user_id != link_code.user_id:
            db.delete(link_code)
            _mark_update(db, update_id)
            db.commit()
            await _send_message(request, chat_id, "This Telegram chat is already linked to another Galini account.")
            return {"ok": True}
        if existing:
            db.delete(existing)
        db.add(TelegramLink(user_id=link_code.user_id, chat_id=str(chat_id)))
        db.delete(link_code)
        _mark_update(db, update_id)
        db.commit()
        await _send_message(request, chat_id, "This private Telegram chat is now linked to your Galini account. Send /help to see what Galini can do here.")
        return {"ok": True}

    linked = db.scalar(select(TelegramLink).where(TelegramLink.chat_id == str(chat_id)))
    if not linked:
        await _send_message(request, chat_id, "Sign in to Galini in your browser, create a Telegram link code in Evidence Vault, then send /link CODE here. Do not send your Galini password to the bot.")
        return {"ok": True}
    if isinstance(update_id, int) and db.get(TelegramProcessedUpdate, update_id):
        return {"ok": True}
    await _handle_linked_message(request, db, linked.user_id, chat_id, message, update_id)
    return {"ok": True}


async def _send_message(request: Request, chat_id: int | str, text: str) -> None:
    token, _ = _configured(request)
    async with httpx.AsyncClient(timeout=15) as client:
        response = await client.post(
            f"https://api.telegram.org/bot{token}/sendMessage",
            json={"chat_id": chat_id, "text": text[:4000]},
        )
        response.raise_for_status()


def _mark_update(db: Session, update_id: object) -> None:
    if isinstance(update_id, int):
        db.add(TelegramProcessedUpdate(update_id=update_id))


async def _handle_linked_message(request: Request, db: Session, user_id: str, chat_id: int, message: dict, update_id: object) -> None:
    text = (message.get("text") or "").strip()
    command = text.split(maxsplit=1)[0].split("@", 1)[0].lower() if text else ""
    if command in {"/start", "/help"}:
        await _send_message(request, chat_id, "Galini on Telegram\n• Send a document to save it to your Evidence Vault.\n• /evidence lists your recent records.\n• Send a message to ask Galini for guidance.\n• /unlink disconnects this chat.\nYour account password is never needed in Telegram.")
        _mark_update(db, update_id)
        db.commit()
        return
    if command == "/login":
        await _send_message(request, chat_id, "This chat is already connected to your Galini account. To protect your password, Galini does not accept passwords in Telegram. Use /unlink to disconnect this chat.")
        _mark_update(db, update_id)
        db.commit()
        return
    if command == "/unlink":
        link = db.get(TelegramLink, user_id)
        if link:
            db.delete(link)
        _mark_update(db, update_id)
        db.commit()
        await _send_message(request, chat_id, "This Telegram chat has been disconnected from your Galini account.")
        return
    if command == "/account":
        from app.core.auth import User
        user = db.get(User, user_id)
        await _send_message(request, chat_id, f"Signed in to Galini as {user.display_name or user.alias}. Your Telegram chat is linked to this account.")
        _mark_update(db, update_id)
        db.commit()
        return
    if command == "/evidence":
        lock_vault(db)
        records = db.scalars(select(EvidenceRecord).where(EvidenceRecord.user_id == user_id).order_by(EvidenceRecord.created_at.desc()).limit(10)).all()
        lines = [f"• {open_metadata(record).get('title', 'Evidence')} ({record.category})" for record in records]
        for record in records:
            append_event(db, user_id, record.id, Event.ACCESS)
        _mark_update(db, update_id)
        db.commit()
        await _send_message(request, chat_id, "Your recent Evidence Vault records:\n" + ("\n".join(lines) if lines else "No records yet."))
        return
    document = message.get("document")
    if document:
        await _receive_document(request, db, user_id, chat_id, document, update_id)
        return
    if text:
        await _answer_with_galini(request, db, user_id, chat_id, text, update_id)
        return
    await _send_message(request, chat_id, "Send a document, ask Galini a question, or use /help.")
    _mark_update(db, update_id)
    db.commit()


async def _receive_document(request: Request, db: Session, user_id: str, chat_id: int, document: dict, update_id: object) -> None:
    settings = request.app.state.settings
    size = document.get("file_size")
    if isinstance(size, int) and (size <= 0 or size > min(settings.max_upload_bytes, 20 * 1024 * 1024)):
        await _send_message(request, chat_id, "This file is too large for Telegram import or exceeds Galini's upload limit.")
        _mark_update(db, update_id)
        db.commit()
        return
    token, _ = _configured(request)
    try:
        async with httpx.AsyncClient(timeout=45) as client:
            info_response = await client.post(f"https://api.telegram.org/bot{token}/getFile", json={"file_id": document["file_id"]})
            info_response.raise_for_status()
            file_path = info_response.json().get("result", {}).get("file_path")
            if not isinstance(file_path, str) or not file_path or ".." in file_path.split("/"):
                raise ValueError("Invalid Telegram file path")
            file_response = await client.get(f"https://api.telegram.org/file/bot{token}/{file_path}")
            file_response.raise_for_status()
            data = file_response.content
    except (httpx.HTTPError, ValueError, KeyError):
        await _send_message(request, chat_id, "Galini could not retrieve that Telegram file. Please try again.")
        return
    if (size is not None and len(data) != size) or len(data) > min(settings.max_upload_bytes, 20 * 1024 * 1024):
        await _send_message(request, chat_id, "That file could not be safely imported. Please try another file.")
        _mark_update(db, update_id)
        db.commit()
        return
    original = str(document.get("file_name") or "telegram-upload.bin").replace("\\", "/").rsplit("/", 1)[-1]
    original = re.sub(r"[\x00-\x1f\x7f]", "_", original)[:255]
    try:
        filename = validate_evidence_file(original, data, FileValidationConfig(settings.max_upload_bytes, frozenset(MIME_BY_EXTENSION)))
    except InvalidEvidenceFile:
        await _send_message(request, chat_id, "Galini does not support this file type. Try a supported image, PDF, text, audio, video, email, or ZIP file.")
        _mark_update(db, update_id)
        db.commit()
        return
    mime = MIME_BY_EXTENSION[Path(filename).suffix.lower()]
    inferred = infer_content_type(data)
    compatible = {"text/csv": {"text/plain"}, "application/json": {"text/plain"}, "audio/mp4": {"video/mp4"}}.get(mime, {mime})
    declared = document.get("mime_type")
    if inferred not in compatible or declared not in (None, "application/octet-stream", mime, *compatible):
        await _send_message(request, chat_id, "The file content does not match its file type, so Galini did not save it.")
        _mark_update(db, update_id)
        db.commit()
        return
    ext = Path(filename).suffix.lower()
    category = "image" if ext in {".png", ".jpg", ".jpeg", ".gif", ".webp"} else "audio" if ext in {".mp3", ".wav", ".m4a"} else "video" if ext in {".mp4", ".mov"} else "email" if ext == ".eml" else "message" if ext in {".txt", ".csv", ".json"} else "note"
    if category not in CATEGORIES:
        category = "note"
    record = EvidenceRecord(id=str(uuid4()), user_id=user_id, category=category,
                            sha256=sha256_bytes(data), mime_type=mime, byte_size=len(data))
    seal_metadata(record, {"title": original[:160], "notes": "Received via the Galini Telegram bot.",
                           "user_provided_date": None, "source_url": None, "original_filename": original,
                           "description": None, "source_reference": None})
    stored_filename = None
    try:
        lock_vault(db)
        stored_filename = store_blob(encrypt_bytes(data), filename)
        record.stored_filename = stored_filename
        db.add(record)
        append_event(db, user_id, record.id, Event.EVIDENCE_CREATED)
        append_event(db, user_id, record.id, Event.UPLOAD)
        append_audit(db, event_type="evidence.created", user_id=user_id, resource_type="evidence",
                     resource_id=record.id, details={"has_file": True, "category": category, "source": "telegram"})
        _mark_update(db, update_id)
        db.commit()
    except Exception:
        db.rollback()
        if stored_filename:
            delete_blob(stored_filename)
        raise
    await _send_message(request, chat_id, f"Saved to your Galini Evidence Vault: {original}\nSHA-256: {record.sha256}")


async def _answer_with_galini(request: Request, db: Session, user_id: str, chat_id: int, text: str, update_id: object) -> None:
    if text.startswith("/"):
        await _send_message(request, chat_id, "I don't recognize that command. Use /help to see what I can do.")
        _mark_update(db, update_id)
        db.commit()
        return
    session_link = db.get(TelegramAssistantSession, user_id)
    session = db.get(AssistantSession, session_link.session_id) if session_link else None
    if not session or session.user_id != user_id:
        session = AssistantSession(user_id=user_id, title="Telegram guidance")
        db.add(session)
        db.flush()
        db.add(TelegramAssistantSession(user_id=user_id, session_id=session.id))
    result = build_response(text[:4000])
    db.add(AssistantMessage(session_id=session.id, role="user", content=text[:4000]))
    db.add(AssistantMessage(session_id=session.id, role="assistant", content=result["content"],
                            sources=json.dumps({"refs": result["sources"], "sections": result["sections"], "intro": result["intro"]})))
    _mark_update(db, update_id)
    db.commit()
    await _send_message(request, chat_id, result["content"])


class SendEvidenceBody(BaseModel):
    model_config = {"extra": "forbid"}
    evidence_id: str = Field(min_length=1, max_length=64)


@router.post("/send", dependencies=[Depends(require_csrf_header)])
async def send_evidence(
    body: SendEvidenceBody,
    request: Request,
    ctx: AuthContext = Depends(require_recent_reauth),
    db: Session = Depends(get_db),
):
    token, _ = _configured(request)
    record = db.scalar(select(EvidenceRecord).where(
        EvidenceRecord.id == body.evidence_id, EvidenceRecord.user_id == ctx.user.id,
    ))
    if not record or not record.stored_filename:
        raise HTTPException(status_code=404, detail="NOT_FOUND")
    link = db.get(TelegramLink, ctx.user.id)
    if not link:
        raise HTTPException(status_code=409, detail="TELEGRAM_NOT_LINKED")
    if (record.byte_size or 0) > 50 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="TELEGRAM_FILE_TOO_LARGE")
    data = verified_original(record)
    metadata = open_metadata(record)
    filename = metadata.get("original_filename") or "evidence.bin"
    try:
        async with httpx.AsyncClient(timeout=90) as client:
            response = await client.post(
                f"https://api.telegram.org/bot{token}/sendDocument",
                data={"chat_id": link.chat_id, "caption": f"Evidence file from your Galini account: {metadata.get('title', 'Evidence')}"[:1024]},
                files={"document": (filename, data, record.mime_type or "application/octet-stream")},
            )
        response.raise_for_status()
        result = response.json()
        if not result.get("ok"):
            raise RuntimeError("Telegram rejected sendDocument")
    except (httpx.HTTPError, ValueError, RuntimeError) as exc:
        raise HTTPException(status_code=502, detail="TELEGRAM_SEND_FAILED") from exc
    lock_vault(db)
    append_event(db, ctx.user.id, record.id, Event.DOWNLOAD)
    append_audit(db, event_type="evidence.telegram_sent", user_id=ctx.user.id,
                 resource_type="evidence", resource_id=record.id, details={"destination": "linked_private_chat"})
    db.commit()
    return {"data": {"sent": True}}
