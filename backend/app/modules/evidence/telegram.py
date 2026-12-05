"""Explicit, account-linked Telegram delivery for Evidence Vault files."""
from __future__ import annotations

import hashlib
import hmac
import re
import secrets
from datetime import datetime, timedelta

import httpx
from fastapi import APIRouter, Depends, Header, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import DateTime, String, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.core.auth import AuthContext, require_csrf_header, require_recent_reauth, require_unlocked
from app.core.database import Base, get_db, utcnow
from app.shared.audit import append_audit

from .audit import AuditEventType as Event
from .storage import append_event, lock_vault, read_blob
from .export import verified_original
from app.core.models import EvidenceRecord
from .metadata import open_metadata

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
    message = update.get("message") or update.get("edited_message") or {}
    chat = message.get("chat", {})
    chat_id = chat.get("id") if chat.get("type") == "private" else None
    text = message.get("text", "")
    match = re.fullmatch(r"/link(?:@[A-Za-z0-9_]+)?\s+([A-Za-z0-9_-]{20,80})", text.strip())
    if chat_id is None or not match:
        return {"ok": True}
    code_hash = hashlib.sha256(match.group(1).encode()).hexdigest()
    link_code = db.get(TelegramLinkCode, code_hash)
    if not link_code or link_code.expires_at < utcnow():
        return {"ok": True}
    existing = db.get(TelegramLink, link_code.user_id)
    owner = db.scalar(select(TelegramLink).where(TelegramLink.chat_id == str(chat_id)))
    if owner and owner.user_id != link_code.user_id:
        db.delete(link_code)
        db.commit()
        token, _ = _configured(request)
        async with httpx.AsyncClient(timeout=10) as client:
            await client.post(
                f"https://api.telegram.org/bot{token}/sendMessage",
                json={"chat_id": chat_id, "text": "This Telegram chat is already linked to another Galini account."},
            )
        return {"ok": True}
    if existing:
        db.delete(existing)
    db.add(TelegramLink(user_id=link_code.user_id, chat_id=str(chat_id)))
    db.delete(link_code)
    db.commit()
    token, _ = _configured(request)
    async with httpx.AsyncClient(timeout=10) as client:
        await client.post(
            f"https://api.telegram.org/bot{token}/sendMessage",
            json={"chat_id": chat_id, "text": "This private Telegram chat is now linked to your Galini account."},
        )
    return {"ok": True}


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
