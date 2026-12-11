"""Galini Telegram bot: an account-linked private chat for Galini.

Linked users can save files to the Evidence Vault, list and verify records, work through the
digital safety plan, browse support organizations, and ask the guidance assistant.

Privacy: every message in a bot chat (what the user sends, Galini's replies and files) is
removed from the Telegram chat after ``telegram_media_ttl_seconds`` (5 minutes by default).
Pending removals are stored in the database, so they survive restarts. ``/clear`` removes
every message the bot can still delete straight away.
"""
from __future__ import annotations

import asyncio
import hashlib
import hmac
import json
import logging
import re
import secrets
from datetime import datetime, timedelta
from pathlib import Path
from uuid import uuid4

import httpx
from fastapi import APIRouter, Depends, Header, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import BigInteger, DateTime, Integer, String, UniqueConstraint, delete, func, or_, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.core.auth import AuthContext, User, require_csrf_header, require_recent_reauth, require_unlocked
from app.core.database import Base, get_db, utcnow
from app.core.models import AssistantMessage, AssistantSession, EvidenceRecord, Provider
from app.core.security import encrypt_bytes
from app.core.private_text import decrypt_private_text, encrypt_private_text
from app.modules.assistant.engine import build_response, load_knowledge
from app.modules.safety_plan.content import GROUPS, ITEMS
from app.modules.safety_plan.models import SafetyPlanProgress
from app.shared.audit import append_audit

from .audit import AuditEventType as Event
from .audit import OperationResult
from .export import verified_original
from .hashing import sha256_bytes
from .metadata import open_metadata, seal_metadata
from .router import CATEGORIES, MIME_BY_EXTENSION
from .storage import EvidenceStorageUnavailable, append_event, delete_blob, lock_vault, store_blob
from .validation import FileValidationConfig, InvalidEvidenceFile, infer_content_type, validate_evidence_file

log = logging.getLogger("galini.telegram")
router = APIRouter(prefix="/api/v1/telegram", tags=["telegram"])

API_BASE = "https://api.telegram.org"
TELEGRAM_DOWNLOAD_LIMIT = 20 * 1024 * 1024  # Bot API getFile limit
TELEGRAM_UPLOAD_LIMIT = 50 * 1024 * 1024  # Bot API sendDocument limit
DELETE_WINDOW = timedelta(hours=48)  # Telegram refuses to delete older messages
MESSAGE_LIMIT = 3900  # Telegram allows 4096 characters; keep headroom
MEDIA_KEYS = ("document", "photo", "video", "audio", "voice", "video_note", "animation")
DECLARED_MIME_ALIASES = {
    "image/jpeg": ("image/jpg", "image/pjpeg"),
    "image/png": ("image/x-png",),
    "text/plain": ("text/x-log",),
    "text/csv": ("text/comma-separated-values", "text/x-csv", "application/csv", "application/vnd.ms-excel"),
    "application/json": ("text/json", "text/x-json"),
    "message/rfc822": ("application/vnd.ms-outlook",),
    "audio/mpeg": ("audio/mp3", "audio/x-mp3", "audio/mpeg3"),
    "audio/wav": ("audio/x-wav", "audio/wave", "audio/vnd.wave"),
    "audio/mp4": ("audio/x-m4a", "audio/m4a", "audio/aac"),
    "video/mp4": ("video/x-m4v",),
    "application/zip": ("application/x-zip-compressed", "application/x-zip", "multipart/x-zip"),
}
LINK_PATTERN = re.compile(r"/(?:link|start)(?:@[A-Za-z0-9_]+)?\s+([A-Za-z0-9_-]{20,80})")

BOT_COMMANDS = [
    ("help", "What Galini can do here"),
    ("evidence", "Your recent Evidence Vault records"),
    ("verify", "Check a record's file has not changed"),
    ("plan", "Work through your digital safety plan"),
    ("guide", "Guidance for common situations"),
    ("support", "Find support organizations"),
    ("clear", "Remove Galini messages from this chat"),
    ("status", "What this chat is linked to"),
    ("unlink", "Disconnect this chat from Galini"),
    ("language", "Change the language used by Galini"),
]
BOT_LANGUAGES = ("en", "am", "om", "ti")
LANGUAGE_NAMES = {"en": "English", "am": "አማርኛ", "om": "Afaan Oromoo", "ti": "ትግርኛ"}
BOT_TEXT = {
    "choose_language": {"en": "Choose a language for Galini replies:", "am": "ለGalini መልሶች ቋንቋ ይምረጡ፦", "om": "Deebiiwwan Galiniif afaan filadhu:", "ti": "ንመልስታት Galini ቋንቋ ምረጺ፦"},
    "language_saved": {"en": "Language set to {language}.", "am": "ቋንቋው ወደ {language} ተቀይሯል።", "om": "Afaan gara {language} jijjiirameera.", "ti": "ቋንቋ ናብ {language} ተቐይሩ ኣሎ።"},
    "language_invalid": {"en": "Choose one of: en, am, om, ti. Or send /language to open the menu.", "am": "ከእነዚህ አንዱን ይምረጡ፦ en፣ am፣ om፣ ti። ወይም /language ይላኩ።", "om": "en, am, om, ti keessaa tokko filadhu. Yookaan /language ergi.", "ti": "ካብ en፣ am፣ om፣ ti ሓደ ምረጺ። ወይ /language ስደዲ።"},
    "language_button": {"en": "🌐 Language", "am": "🌐 ቋንቋ", "om": "🌐 Afaan", "ti": "🌐 ቋንቋ"},
    "menu_evidence": {"en": "📁 Evidence", "am": "📁 ማስረጃ", "om": "📁 Ragaa", "ti": "📁 መርትዖ"},
    "menu_plan": {"en": "🛡 Safety plan", "am": "🛡 የደህንነት ዕቅድ", "om": "🛡 Karoora nageenyaa", "ti": "🛡 መደብ ድሕነት"},
    "menu_guide": {"en": "💬 Guidance", "am": "💬 መመሪያ", "om": "💬 Qajeelfama", "ti": "💬 መምርሒ"},
    "menu_support": {"en": "🤝 Support", "am": "🤝 ድጋፍ", "om": "🤝 Deeggarsa", "ti": "🤝 ሓገዝ"},
    "menu_clear": {"en": "🧹 Clear this chat", "am": "🧹 ውይይቱን አጽዳ", "om": "🧹 Haquu", "ti": "🧹 እዚ ዕላል ኣጽርዪ"},
    "choose_scenario": {"en": "What is happening? Choose the closest situation, or type your question in your own words.", "am": "ምን እየተፈጠረ ነው? በጣም የሚቀርበውን ሁኔታ ይምረጡ ወይም ጥያቄዎን በራስዎ ቃላት ይጻፉ።", "om": "Maal ta’aa jira? Haala siif dhihoo ta’e filadhu yookaan gaaffii kee jechoota keetiin barreessi.", "ti": "እንታይ ይፍጠር ኣሎ? ዝቐረበ ኩነታት ምረጺ ወይ ሕቶኺ ብቃላትኪ ጽሓፊ።"},
    "plan_header": {"en": "Your digital safety plan: {done} of {total} steps done.", "am": "የዲጂታል ደህንነት ዕቅድ፦ {done} ከ {total} ደረጃዎች ተጠናቀዋል።", "om": "Karoora nageenyaa dijitaalaa: tarkaanfii {done} keessaa {total} xumurame.", "ti": "ናይ ዲጂታል ድሕነት መደብ፦ {done} ካብ {total} ስጉምቲ ተወዲኡ።"},
    "step": {"en": "Step {step} of {total}", "am": "ደረጃ {step} ከ {total}", "om": "Tarkaanfii {step} keessaa {total}", "ti": "ስጉምቲ {step} ካብ {total}"},
    "why": {"en": "Why", "am": "ለምን", "om": "Maaliif", "ti": "ስለምንታይ"},
    "caution": {"en": "⚠️ Before you do this", "am": "⚠️ ይህን ከማድረግዎ በፊት", "om": "⚠️ Kana gochuu kee dura", "ti": "⚠️ ቅድሚ እዚ ምግባርኪ"},
    "safe_choice": {"en": "Only do what feels safe for you. You can come back to any step later.", "am": "ደህንነት የሚሰማዎትን ብቻ ያድርጉ። በኋላ ወደ ማንኛውም ደረጃ መመለስ ይችላሉ።", "om": "Waan nageenya siif fakkaatu qofa godhi. Booda tarkaanfii kamittuu deebi’uu dandeessa.", "ti": "ውሑስ ዝኾነ ጥራይ ግበሪ። ድሒርኪ ናብ ዝኾነ ስጉምቲ ክትምለሲ ትኽእሊ።"},
    "done": {"en": "✅ Done", "am": "✅ ተጠናቋል", "om": "✅ Xumurame", "ti": "✅ ተወዲኡ"},
    "not_for_me": {"en": "➖ Not for me", "am": "➖ ለእኔ አይደለም", "om": "➖ Anaaf miti", "ti": "➖ ንዓይ ኣይኮነን"},
    "skip": {"en": "Skip for now ▶", "am": "ለአሁን ዝለል ▶", "om": "Ammaaf darbi ▶", "ti": "ንሕጂ ሕለፊ ▶"},
    "all_steps": {"en": "📋 All steps", "am": "📋 ሁሉም ደረጃዎች", "om": "📋 Tarkaanfiiwwan", "ti": "📋 ኩሎም ስጉምትታት"},
    "continue": {"en": "▶ Continue the plan", "am": "▶ ዕቅዱን ቀጥል", "om": "▶ Karoora itti fufi", "ti": "▶ ነቲ መደብ ቀጽሊ"},
    "all_marked": {"en": "Every step is marked. You can review the full list, or change any step on the Safety Plan page in Galini.", "am": "ሁሉም ደረጃዎች ምልክት ተደርጎባቸዋል። ሙሉውን ዝርዝር ይመልከቱ ወይም በGalini ድህረ ገጽ ይቀይሩ።", "om": "Tarkaanfiin hundi mallatteeffameera. Tarree guutuu ilaali yookaan marsariitii Galini irratti jijjiiri.", "ti": "ኩሎም ስጉምትታት ምልክት ተገይርሎም። ምሉእ ዝርዝር ርኣዪ ወይ ኣብ ወብሳይት Galini ቀይሪ።"},
    "help_title": {"en": "Galini on Telegram", "am": "Galini በቴሌግራም", "om": "Galini Telegram irratti", "ti": "Galini ኣብ Telegram"},
    "linked": {"en": "This private chat is now linked to your Galini account.", "am": "ይህ የግል ውይይት ከGalini መለያዎ ጋር ተገናኝቷል።", "om": "Haasawni dhuunfaa kun amma akkaawuntii Galini keetti walqabateera.", "ti": "እዚ ውልቃዊ ዕላል ምስ ኣካውንት Galini ተኣሳሲሩ ኣሎ።"},
    "status": {"en": "Linked to Galini as {name}.\nEvidence Vault records: {records}\nSafety plan: {done} of {total} steps done\nMessages and files in this chat are removed after {ttl}.", "am": "ከGalini ጋር በ{name} ተገናኝተዋል።\nየማስረጃ ማከማቻ መዝገቦች፦ {records}\nየደህንነት ዕቅድ፦ {total} ደረጃዎች ውስጥ {done} ተጠናቀዋል\nበዚህ ውይይት ያሉ መልዕክቶችና ፋይሎች ከ{ttl} በኋላ ይወገዳሉ።", "om": "Galini waliin {name} taatee walqabatteetta.\nGalmee Kuusaa Ragaa: {records}\nKaroora nageenyaa: tarkaanfii {done} keessaa {total} xumurame\nErgaawwan fi faayiloonni haasawa kana keessa jiran erga {ttl} booda ni haqamu.", "ti": "ምስ Galini ከም {name} ተኣሳሲርኪ።\nመዝገባት መኽዘን መርትዖ፦ {records}\nመደብ ድሕነት፦ {done} ካብ {total} ስጉምቲ ተወዲኡ\nኣብዚ ዕላል ዘለዉ መልእኽትታትን ፋይላትን ድሕሪ {ttl} ይድምሰሱ።"},
    "help_text": {
        "en": "Evidence Vault\n• Send a file, photo, video or audio clip to save it. Add a caption to give it a title.\n• /evidence — your recent records\n• /verify 1 — check that a record's file has not changed\n\nSafety\n• /plan — work through your digital safety plan step by step\n• /guide — guidance for common situations, or just type your question\n• /support — support organizations (add words to search, e.g. /support legal)\n\nPrivacy\n• Everything in this chat — your messages, Galini's replies and files — is removed after {ttl}. Files you save stay encrypted in your Vault, and you can see them on the Galini website.\n• /clear — remove Galini messages from this chat now\n• /status — what this chat is linked to\n• /unlink — disconnect this chat\n• /language — choose the language for Galini replies\n\nGalini never asks for your password here. If you are in immediate danger, contact local emergency services.",
        "am": "የማስረጃ ማከማቻ\n• ፋይል፣ ፎቶ፣ ቪዲዮ ወይም ድምጽ ለማስቀመጥ ይላኩ። ርዕስ ለመስጠት መግለጫ ያክሉ።\n• /evidence — የቅርብ ጊዜ መዝገቦችዎ\n• /verify 1 — የመዝገብ ፋይል እንዳልተቀየረ ያረጋግጡ\n\nደህንነት\n• /plan — የዲጂታል ደህንነት ዕቅድዎን ደረጃ በደረጃ ይከተሉ\n• /guide — ለተለመዱ ሁኔታዎች መመሪያ ወይም ጥያቄዎን ይጻፉ\n• /support — የድጋፍ ድርጅቶችን ይፈልጉ\n\nግላዊነት\n• በዚህ ውይይት ያሉ መልዕክቶችና ፋይሎች ከ{ttl} በኋላ ይወገዳሉ። የተቀመጡ ፋይሎች በማከማቻዎ ውስጥ ተመስጥረው ይቆያሉ።\n• /clear — የGalini መልዕክቶችን አሁን ያጽዱ\n• /status — ይህ ውይይት ከምን ጋር እንደተገናኘ ይመልከቱ\n• /unlink — ውይይቱን ያቋርጡ\n• /language — የGalini መልሶችን ቋንቋ ይምረጡ\n\nGalini እዚህ የይለፍ ቃልዎን ፈጽሞ አይጠይቅም። አስቸኳይ አደጋ ካለ የአካባቢዎን የድንገተኛ አደጋ አገልግሎት ያነጋግሩ።",
        "om": "Kuusaa Ragaa\n• Faayilii, suuraa, viidiyoo yookaan sagalee kuusuuf ergi. Mata duree kennuuf ibsa dabali.\n• /evidence — galmeewwan dhiheenya\n• /verify 1 — faayiliin galmee hin jijjiiramne mirkaneessi\n\nNageenya\n• /plan — karoora nageenyaa dijitaalaa kee tarkaanfiin hordofi\n• /guide — qajeelfama haala baramaa yookaan gaaffii kee barreessi\n• /support — dhaabbilee deeggarsaa barbaadi\n\nIccitii\n• Erga {ttl} booda ergaawwan fi faayiloonni haasawa kana keessaa ni haqamu. Faayiloonni kuufaman Vault kee keessatti icciitii qabu.\n• /clear — ergaawwan Galini amma haqi\n• /status — haasawni kun maal waliin akka walqabate ilaali\n• /unlink — haasawa kana addaan kut\n• /language — afaan deebii Galini filadhu\n\nGalini asitti jecha icciitii kee hin gaafatu. Balaa hatattamaa keessa yoo jirta ta’e, tajaajila hatattamaa naannoo qunnami.",
        "ti": "መኽዘን መርትዖ\n• ፋይል፣ ስእሊ፣ ቪድዮ ወይ ድምጺ ንምዕቃብ ስደዲ። ንርእሲ መግለጺ ወስኺ።\n• /evidence — ናይ ቀረባ ግዜ መዝገባትኪ\n• /verify 1 — ፋይል መዝገብ ከምዘይተቐየረ ኣረጋግጺ\n\nድሕነት\n• /plan — ናይ ዲጂታል ድሕነት መደብኪ ብስጉምቲ ስጉምቲ ስዓቢ\n• /guide — ንልሙዳት ኩነታት መምርሒ ወይ ሕቶኺ ጽሓፊ\n• /support — ውድባት ሓገዝ ድለዪ\n\nብሕትውና\n• ኣብዚ ዕላል ዘለዉ መልእኽትታትን ፋይላትን ድሕሪ {ttl} ይድምሰሱ። ዝዓቀብኪዮም ፋይላት ኣብ Vault ብምስጢር ይቕመጡ።\n• /clear — ናይ Galini መልእኽትታት ሕጂ ኣጽርዪ\n• /status — እዚ ዕላል ምስ እንታይ ከምዝተኣሳሰረ ርኣዪ\n• /unlink — እዚ ዕላል ኣቋርጺ\n• /language — ቋንቋ መልስታት Galini ምረጺ\n\nGalini ኣብዚ ናይ ምስጢር ቃልኪ ፈጺሙ ኣይሓትትን። ኣብ ቅልጡፍ ሓደጋ እንተሃሊኺ፣ ናይ ከባቢ ህጹጽ ሓገዝ ርኸቢ."
    },
}


def _tr(key: str, lang: str = "en", **values: object) -> str:
    template = BOT_TEXT.get(key, {}).get(lang, BOT_TEXT.get(key, {}).get("en", key))
    return template.format(**values)


# --------------------------------------------------------------------------- tables


class TelegramLink(Base):
    __tablename__ = "telegram_account_links"

    user_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    chat_id: Mapped[str] = mapped_column(String(64), unique=True)
    language: Mapped[str] = mapped_column(String(2), nullable=False, default="en", server_default="en")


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


class TelegramChatMessage(Base):
    """A message in a private bot chat that Galini may need to delete later.

    Only identifiers are stored, never message content. ``delete_at`` is when Galini removes it.
    """

    __tablename__ = "telegram_chat_messages"
    __table_args__ = (UniqueConstraint("chat_id", "message_id", name="uq_telegram_chat_message"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    chat_id: Mapped[str] = mapped_column(String(64), index=True)
    message_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=utcnow)
    delete_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, index=True)


# --------------------------------------------------------------------------- Bot API client


class TelegramUnavailable(Exception):
    """Network failure, rate limit or server error: worth retrying later."""


class TelegramRejected(Exception):
    """Telegram refused the request (e.g. message already deleted or too old)."""


async def _call(token: str, method: str, *, payload: dict | None = None, data: dict | None = None,
                files: dict | None = None, timeout: float = 20) -> object:
    """Call the Bot API. Errors never include the request URL, which contains the bot token."""
    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            response = await client.post(f"{API_BASE}/bot{token}/{method}", json=payload, data=data, files=files)
    except httpx.HTTPError as exc:
        raise TelegramUnavailable(f"{method}: {type(exc).__name__}") from None
    try:
        body = response.json()
    except ValueError:
        raise TelegramUnavailable(f"{method}: HTTP {response.status_code}") from None
    if body.get("ok"):
        return body.get("result")
    description = str(body.get("description") or response.status_code)
    if response.status_code == 429 or response.status_code >= 500:
        raise TelegramUnavailable(f"{method}: {description}")
    raise TelegramRejected(f"{method}: {description}")


async def _download(token: str, file_id: str) -> bytes:
    file_info = await _call(token, "getFile", payload={"file_id": file_id})
    file_path = file_info.get("file_path") if isinstance(file_info, dict) else None
    if not isinstance(file_path, str) or not file_path or ".." in file_path.split("/"):
        raise TelegramRejected("getFile: invalid file path")
    try:
        async with httpx.AsyncClient(timeout=60) as client:
            response = await client.get(f"{API_BASE}/file/bot{token}/{file_path}")
            response.raise_for_status()
    except httpx.HTTPError as exc:
        raise TelegramUnavailable(f"download: {type(exc).__name__}") from None
    return response.content


def _configured(request: Request) -> tuple[str, str]:
    settings = request.app.state.settings
    token = settings.telegram_bot_token
    secret = settings.telegram_webhook_secret
    if not token or not secret or not settings.telegram_bot_username:
        raise HTTPException(status_code=503, detail="TELEGRAM_NOT_CONFIGURED")
    return token, secret


def _ttl_seconds(settings) -> int:
    return int(getattr(settings, "telegram_media_ttl_seconds", 300))


def _ttl_label(seconds: int) -> str:
    if seconds % 3600 == 0:
        hours = seconds // 3600
        return f"{hours} hour{'s' if hours != 1 else ''}"
    if seconds % 60 == 0:
        minutes = seconds // 60
        return f"{minutes} minute{'s' if minutes != 1 else ''}"
    return f"{seconds} seconds"


def _chunks(text: str, limit: int = MESSAGE_LIMIT) -> list[str]:
    """Split long text on paragraph, then line, boundaries."""
    parts: list[str] = []
    remaining = text.strip() or "…"
    while len(remaining) > limit:
        cut = remaining.rfind("\n\n", 0, limit)
        if cut < limit // 2:
            cut = remaining.rfind("\n", 0, limit)
        if cut < limit // 2:
            cut = limit
        parts.append(remaining[:cut].rstrip())
        remaining = remaining[cut:].lstrip()
    parts.append(remaining)
    return parts


def _keyboard(rows: list[list[tuple[str, str]]]) -> dict:
    return {"inline_keyboard": [[{"text": label, "callback_data": data} for label, data in row] for row in rows]}


class Chat:
    """Sends to one private chat and records message ids so they can be removed later."""

    def __init__(self, request: Request, db: Session, chat_id: int | str):
        self.settings = request.app.state.settings
        self.token = self.settings.telegram_bot_token
        self.db = db
        self.chat_id = str(chat_id)
        self.ttl = _ttl_seconds(self.settings)

    def track(self, message_id: object, *, delete_after: float | None = None) -> None:
        if not isinstance(message_id, int):
            return
        exists = self.db.scalar(select(TelegramChatMessage).where(
            TelegramChatMessage.chat_id == self.chat_id, TelegramChatMessage.message_id == message_id))
        delete_at = utcnow() + timedelta(seconds=delete_after) if delete_after is not None else None
        if exists:
            if delete_at and (exists.delete_at is None or delete_at < exists.delete_at):
                exists.delete_at = delete_at
            return
        self.db.add(TelegramChatMessage(chat_id=self.chat_id, message_id=message_id, delete_at=delete_at))

    async def say(self, text: str, *, keyboard: dict | None = None, delete_after: float | None = None) -> int | None:
        """Send text; like every chat message it is removed after the TTL unless `delete_after` is shorter."""
        delete_after = self.ttl if delete_after is None else min(delete_after, self.ttl)
        last_id = None
        chunks = _chunks(text)
        for index, chunk in enumerate(chunks):
            payload: dict = {"chat_id": self.chat_id, "text": chunk, "disable_web_page_preview": True}
            if keyboard and index == len(chunks) - 1:
                payload["reply_markup"] = keyboard
            try:
                result = await _call(self.token, "sendMessage", payload=payload)
            except (TelegramUnavailable, TelegramRejected) as exc:
                log.warning("Telegram sendMessage failed: %s", exc)
                return last_id
            last_id = result.get("message_id") if isinstance(result, dict) else None
            self.track(last_id, delete_after=delete_after)
        return last_id

    async def edit(self, message_id: int, text: str, *, keyboard: dict | None = None) -> None:
        payload: dict = {"chat_id": self.chat_id, "message_id": message_id, "text": _chunks(text)[0],
                         "disable_web_page_preview": True}
        if keyboard:
            payload["reply_markup"] = keyboard
        try:
            await _call(self.token, "editMessageText", payload=payload)
        except TelegramRejected as exc:
            if "not modified" not in str(exc):
                await self.say(text, keyboard=keyboard)
        except TelegramUnavailable as exc:
            log.warning("Telegram editMessageText failed: %s", exc)

    async def delete_now(self, message_id: object) -> None:
        if not isinstance(message_id, int):
            return
        try:
            await _call(self.token, "deleteMessage", payload={"chat_id": self.chat_id, "message_id": message_id})
        except TelegramUnavailable:
            self.track(message_id, delete_after=0)  # the sweeper retries
        except TelegramRejected:
            pass


# --------------------------------------------------------------------------- scheduled removal


async def sweep_due_messages(db: Session, token: str, *, chat_id: str | None = None, limit: int = 200) -> int:
    """Delete every tracked message whose removal time has passed. Returns how many were removed."""
    query = select(TelegramChatMessage).where(
        TelegramChatMessage.delete_at.is_not(None), TelegramChatMessage.delete_at <= utcnow())
    if chat_id is not None:
        query = query.where(TelegramChatMessage.chat_id == chat_id)
    rows = db.scalars(query.order_by(TelegramChatMessage.delete_at).limit(limit)).all()
    removed = 0
    for row in rows:
        try:
            await _call(token, "deleteMessage", payload={"chat_id": row.chat_id, "message_id": row.message_id})
            removed += 1
        except TelegramRejected:
            pass  # already gone, or too old for Telegram to delete
        except TelegramUnavailable as exc:
            log.warning("Telegram deleteMessage will be retried: %s", exc)
            continue
        db.delete(row)
    db.commit()
    return removed


def housekeeping(db: Session) -> None:
    """Drop bookkeeping that can no longer be acted on."""
    now = utcnow()
    db.execute(delete(TelegramChatMessage).where(TelegramChatMessage.created_at < now - DELETE_WINDOW))
    db.execute(delete(TelegramProcessedUpdate).where(TelegramProcessedUpdate.processed_at < now - timedelta(days=7)))
    db.execute(delete(TelegramLinkCode).where(TelegramLinkCode.expires_at < now))
    db.commit()


async def register_bot_commands(token: str) -> None:
    try:
        await _call(token, "setMyCommands", payload={
            "commands": [{"command": name, "description": text} for name, text in BOT_COMMANDS],
            "scope": {"type": "all_private_chats"},
        })
    except (TelegramUnavailable, TelegramRejected) as exc:
        log.warning("Could not register Telegram bot commands: %s", exc)


async def maintenance_loop(session_factory, settings, interval: float = 15.0) -> None:
    """Runs for the lifetime of the app when the bot is configured."""
    token = settings.telegram_bot_token
    await register_bot_commands(token)
    rounds = 0
    while True:
        await asyncio.sleep(interval)
        db = session_factory()
        try:
            await sweep_due_messages(db, token)
            rounds += 1
            if rounds % 240 == 0:  # about once an hour
                housekeeping(db)
        except Exception:  # keep the loop alive; the next round retries
            log.exception("Telegram maintenance round failed")
            db.rollback()
        finally:
            db.close()


# --------------------------------------------------------------------------- web endpoints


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
        "media_ttl_seconds": _ttl_seconds(request.app.state.settings),
    }}


@router.post("/link-code", dependencies=[Depends(require_csrf_header)])
def create_link_code(request: Request, ctx: AuthContext = Depends(require_unlocked), db: Session = Depends(get_db)):
    _configured(request)
    code = secrets.token_urlsafe(18)
    code_hash = hashlib.sha256(code.encode()).hexdigest()
    db.query(TelegramLinkCode).filter(TelegramLinkCode.user_id == ctx.user.id).delete()
    db.add(TelegramLinkCode(code_hash=code_hash, user_id=ctx.user.id, expires_at=utcnow() + timedelta(minutes=10)))
    db.commit()
    bot = request.app.state.settings.telegram_bot_username
    return {"data": {"code": code, "deep_link": f"https://t.me/{bot}?start={code}"}}


@router.post("/unlink", dependencies=[Depends(require_csrf_header)])
async def unlink_from_web(request: Request, ctx: AuthContext = Depends(require_unlocked), db: Session = Depends(get_db)):
    link = db.get(TelegramLink, ctx.user.id)
    if link:
        chat_id = link.chat_id
        db.delete(link)
        append_audit(db, event_type="telegram.unlinked", user_id=ctx.user.id, resource_type="telegram",
                     resource_id=None, details={"source": "web"})
        db.commit()
        try:
            await Chat(request, db, chat_id).say("This Telegram chat was disconnected from Galini from the website.")
            db.commit()
        except HTTPException:
            pass
    return {"data": {"linked": False}}


@router.post("/webhook")
async def telegram_webhook(
    request: Request,
    db: Session = Depends(get_db),
    secret_header: str | None = Header(None, alias="X-Telegram-Bot-Api-Secret-Token"),
):
    _, secret = _configured(request)
    if not secret_header or not hmac.compare_digest(secret_header, secret):
        raise HTTPException(status_code=403, detail="FORBIDDEN")
    try:
        update = await request.json()
    except ValueError:
        return {"ok": True}
    if not isinstance(update, dict):
        return {"ok": True}
    update_id = update.get("update_id")
    if isinstance(update_id, int) and db.get(TelegramProcessedUpdate, update_id):
        return {"ok": True}

    chat: Chat | None = None
    try:
        if "callback_query" in update:
            chat = await _handle_callback(request, db, update["callback_query"])
        elif "message" in update:  # edits are ignored so a message is never handled twice
            chat = await _handle_message(request, db, update["message"])
        _mark_update(db, update_id)
        db.commit()
    except Exception:
        # Always answer 200 so Telegram does not redeliver a failing update forever.
        log.exception("Telegram update %s failed", update_id)
        db.rollback()
        try:
            _mark_update(db, update_id)
            db.commit()
            if chat is not None:
                await chat.say("Something went wrong on Galini's side. Please try again in a moment.")
                db.commit()
        except Exception:
            db.rollback()
    return {"ok": True}


def _mark_update(db: Session, update_id: object) -> None:
    if isinstance(update_id, int) and not db.get(TelegramProcessedUpdate, update_id):
        db.add(TelegramProcessedUpdate(update_id=update_id))


# --------------------------------------------------------------------------- messages


def _private_chat_id(message: dict) -> int | None:
    chat = message.get("chat") or {}
    return chat.get("id") if chat.get("type") == "private" else None


def _linked_user(db: Session, chat_id: int | str) -> str | None:
    link = db.scalar(select(TelegramLink).where(TelegramLink.chat_id == str(chat_id)))
    return link.user_id if link else None


def _linked_language(db: Session, user_id: str) -> str:
    link = db.get(TelegramLink, user_id)
    return link.language if link and link.language in BOT_LANGUAGES else "en"


async def _handle_message(request: Request, db: Session, message: dict) -> Chat | None:
    chat_id = _private_chat_id(message)
    if chat_id is None:
        return None
    chat = Chat(request, db, chat_id)
    message_id = message.get("message_id")
    has_media = any(message.get(key) for key in MEDIA_KEYS)
    chat.track(message_id, delete_after=chat.ttl)  # nothing the user sends stays in the chat
    text = (message.get("text") or "").strip()

    match = LINK_PATTERN.fullmatch(text)
    if match:
        await chat.delete_now(message_id)  # the code is a one-time secret; do not leave it in the chat
        await _link_chat(db, chat, match.group(1))
        return chat

    user_id = _linked_user(db, chat_id)
    if not user_id:
        await chat.say(
            "Welcome to Galini.\n\nTo connect this chat to your account, sign in to Galini in your browser, "
            "open Evidence Vault and choose \"Link my Telegram chat\". Then tap the link it shows, or send "
            "/link CODE here.\n\nGalini never asks for your password in Telegram."
        )
        return chat

    command, _, argument = text.partition(" ")
    command = command.split("@", 1)[0].lower() if text.startswith("/") else ""
    argument = argument.strip()
    handlers = {
        "/start": _cmd_help, "/help": _cmd_help, "/menu": _cmd_help,
        "/status": _cmd_status, "/account": _cmd_status,
        "/evidence": _cmd_evidence, "/verify": _cmd_verify,
        "/plan": _cmd_plan, "/guide": _cmd_guide, "/support": _cmd_support,
        "/clear": _cmd_clear, "/unlink": _cmd_unlink, "/login": _cmd_login, "/language": _cmd_language,
    }
    if command in handlers:
        await handlers[command](db, chat, user_id, argument)
    elif has_media:
        await _receive_media(request, db, chat, user_id, message)
    elif command:
        await chat.say("I don't recognize that command. Send /help to see what I can do.")
    elif text:
        await _answer(db, chat, user_id, text[:4000], None, request.app.state.settings.chat_key)
    else:
        await chat.say("Send a file to save it, ask Galini a question, or send /help.")
    return chat


async def _link_chat(db: Session, chat: Chat, code: str) -> None:
    link_code = db.get(TelegramLinkCode, hashlib.sha256(code.encode()).hexdigest())
    if not link_code or link_code.expires_at < utcnow():
        await chat.say("That link code is invalid or expired. Create a new one in Galini and try again.")
        return
    owner = db.scalar(select(TelegramLink).where(TelegramLink.chat_id == chat.chat_id))
    if owner and owner.user_id != link_code.user_id:
        db.delete(link_code)
        db.commit()
        await chat.say("This Telegram chat is already linked to another Galini account. Send /unlink there first.")
        return
    existing = db.get(TelegramLink, link_code.user_id)
    if existing:
        db.delete(existing)
        db.flush()
    db.add(TelegramLink(user_id=link_code.user_id, chat_id=chat.chat_id))
    db.delete(link_code)
    append_audit(db, event_type="telegram.linked", user_id=link_code.user_id, resource_type="telegram",
                 resource_id=None, details={"chat_type": "private"})
    db.commit()
    language = _linked_language(db, link_code.user_id)
    await chat.say(_tr("linked", language) + "\n\n" + _help_text(chat.ttl, language),
                   keyboard=_menu_keyboard(language))


def _help_text(ttl: int, lang: str = "en") -> str:
    return _tr("help_text", lang, ttl=_ttl_label(ttl))

def _menu_keyboard(lang: str = "en") -> dict:
    return _keyboard([
        [(_tr("menu_evidence", lang), "menu:evidence"), (_tr("menu_plan", lang), "menu:plan")],
        [(_tr("menu_guide", lang), "menu:guide"), (_tr("menu_support", lang), "menu:support")],
        [(_tr("menu_clear", lang), "menu:clear")],
        [(_tr("language_button", lang), "lang:menu")],
    ])


async def _cmd_help(db: Session, chat: Chat, user_id: str, argument: str) -> None:
    lang = _linked_language(db, user_id)
    await chat.say(_tr("help_title", lang) + "\n\n" + _help_text(chat.ttl, lang), keyboard=_menu_keyboard(lang))


async def _cmd_language(db: Session, chat: Chat, user_id: str, argument: str) -> None:
    language = argument.strip().lower()
    if language:
        if language not in BOT_LANGUAGES:
            await chat.say(_tr("language_invalid", _linked_language(db, user_id)))
            return
        link = db.get(TelegramLink, user_id)
        if link:
            link.language = language
            db.commit()
        await chat.say(_tr("language_saved", language, language=LANGUAGE_NAMES[language]),
                       keyboard=_menu_keyboard(language))
        return
    keyboard = _keyboard([[(LANGUAGE_NAMES[code], f"lang:set:{code}")] for code in BOT_LANGUAGES])
    await chat.say(_tr("choose_language", _linked_language(db, user_id)), keyboard=keyboard)


async def _cmd_login(db: Session, chat: Chat, user_id: str, argument: str) -> None:
    await chat.say("This chat is already connected to your Galini account. Galini never accepts passwords in "
                   "Telegram. Use /unlink to disconnect this chat.")


async def _cmd_status(db: Session, chat: Chat, user_id: str, argument: str) -> None:
    lang = _linked_language(db, user_id)
    user = db.get(User, user_id)
    name = (user.display_name or user.alias) if user else "your Galini account"
    records = db.scalar(select(func.count()).select_from(EvidenceRecord).where(EvidenceRecord.user_id == user_id)) or 0
    done, applicable = _plan_counts(db, user_id)
    await chat.say(_tr("status", lang, name=name, records=records, done=done, total=applicable,
                       ttl=_ttl_label(chat.ttl)))


async def _cmd_unlink(db: Session, chat: Chat, user_id: str, argument: str) -> None:
    link = db.get(TelegramLink, user_id)
    if link:
        db.delete(link)
        append_audit(db, event_type="telegram.unlinked", user_id=user_id, resource_type="telegram",
                     resource_id=None, details={"source": "telegram"})
    db.commit()
    await chat.say("This Telegram chat has been disconnected from your Galini account. "
                   "Send /clear first next time if you also want the messages removed.")


async def _cmd_clear(db: Session, chat: Chat, user_id: str, argument: str) -> None:
    now = utcnow()
    rows = db.scalars(select(TelegramChatMessage).where(TelegramChatMessage.chat_id == chat.chat_id)).all()
    for row in rows:
        row.delete_at = now
    db.commit()
    await sweep_due_messages(db, chat.token, chat_id=chat.chat_id, limit=10_000)


# --------------------------------------------------------------------------- evidence


def _record_title(record: EvidenceRecord) -> str:
    try:
        return str(open_metadata(record).get("title") or "Evidence")
    except (ValueError, KeyError):
        return "Evidence"


def _recent_records(db: Session, user_id: str, limit: int = 10) -> list[EvidenceRecord]:
    return list(db.scalars(select(EvidenceRecord).where(EvidenceRecord.user_id == user_id)
                           .order_by(EvidenceRecord.created_at.desc()).limit(limit)).all())


async def _cmd_evidence(db: Session, chat: Chat, user_id: str, argument: str) -> None:
    lock_vault(db)
    records = _recent_records(db, user_id)
    for record in records:
        append_event(db, user_id, record.id, Event.ACCESS)
    db.commit()
    if not records:
        await chat.say("Your Evidence Vault is empty. Send a file here to save your first record.")
        return
    lines = []
    for index, record in enumerate(records, start=1):
        created = record.created_at.strftime("%d %b %Y") if record.created_at else ""
        file_note = "" if record.sha256 else " · no file"
        lines.append(f"{index}. {_record_title(record)} — {record.category}, {created}{file_note}")
    buttons = [(f"Verify {index}", f"ev:v:{record.id}") for index, record in enumerate(records, start=1)
               if record.sha256]
    rows = [buttons[i:i + 5] for i in range(0, len(buttons), 5)]
    await chat.say("Your recent Evidence Vault records:\n" + "\n".join(lines) +
                   "\n\nTap Verify to check a file still matches its original fingerprint.",
                   keyboard=_keyboard(rows) if rows else None)


async def _cmd_verify(db: Session, chat: Chat, user_id: str, argument: str) -> None:
    if not argument.isdigit() or not 1 <= int(argument) <= 10:
        await chat.say("Send /verify followed by the record number from /evidence, for example /verify 1.")
        return
    records = _recent_records(db, user_id)
    if int(argument) > len(records):
        await chat.say("There is no record with that number. Send /evidence to see your records.")
        return
    await _verify_record(db, chat, user_id, records[int(argument) - 1].id)


async def _verify_record(db: Session, chat: Chat, user_id: str, evidence_id: str) -> None:
    lock_vault(db)
    record = db.scalar(select(EvidenceRecord).where(EvidenceRecord.id == evidence_id,
                                                    EvidenceRecord.user_id == user_id))
    if not record:
        append_event(db, user_id, "unavailable", Event.FAILED_ACCESS, OperationResult.FAILURE)
        db.commit()
        await chat.say("That record is no longer available.")
        return
    title = _record_title(record)
    if not record.sha256 or not record.stored_filename:
        db.commit()
        await chat.say(f"\"{title}\" has no stored file to verify.")
        return
    try:
        verified_original(record)
        intact = True
    except (ValueError, OSError):
        intact = False
    append_event(db, user_id, record.id, Event.VERIFICATION,
                 OperationResult.SUCCESS if intact else OperationResult.FAILURE)
    append_audit(db, event_type="evidence.verified", user_id=user_id, resource_type="evidence",
                 resource_id=record.id, details={"matches": intact, "source": "telegram"})
    db.commit()
    if intact:
        await chat.say(f"✅ \"{title}\" is intact. The stored file still matches its SHA-256 fingerprint:\n"
                       f"{record.sha256}\n\nA matching hash shows the file has not changed in Galini; it does not "
                       "by itself prove who created it or when.")
    else:
        await chat.say(f"⚠️ \"{title}\" could not be verified. The stored file is missing or no longer matches its "
                       "original fingerprint. Open Galini in your browser to review its custody history.")


def _attachment(message: dict) -> dict | None:
    """Describe the file in a message, choosing the largest photo size."""
    if document := message.get("document"):
        return {"file_id": document.get("file_id"), "file_size": document.get("file_size"),
                "file_name": document.get("file_name"), "mime_type": document.get("mime_type")}
    if photos := message.get("photo"):
        photo = max(photos, key=lambda p: (p.get("file_size") or 0, (p.get("width") or 0) * (p.get("height") or 0)))
        stamp = datetime.fromtimestamp(message.get("date") or 0).strftime("%Y%m%d-%H%M%S")
        return {"file_id": photo.get("file_id"), "file_size": photo.get("file_size"),
                "file_name": f"telegram-photo-{stamp}.jpg", "mime_type": "image/jpeg"}
    for key in ("video", "audio"):
        if media := message.get(key):
            mime = media.get("mime_type")
            extension = next((ext for ext, value in MIME_BY_EXTENSION.items() if value == mime), ".bin")
            return {"file_id": media.get("file_id"), "file_size": media.get("file_size"),
                    "file_name": media.get("file_name") or f"telegram-{key}{extension}", "mime_type": mime}
    return None


def _category(extension: str) -> str:
    category = (
        "image" if extension in {".png", ".jpg", ".jpeg", ".gif", ".webp"}
        else "audio" if extension in {".mp3", ".wav", ".m4a"}
        else "video" if extension in {".mp4", ".mov"}
        else "email" if extension == ".eml"
        else "message" if extension in {".txt", ".csv", ".json"}
        else "note"
    )
    return category if category in CATEGORIES else "note"


async def _receive_media(request: Request, db: Session, chat: Chat, user_id: str, message: dict) -> None:
    settings = chat.settings
    removal = f"For your privacy, your file and these messages will be removed from this chat in {_ttl_label(chat.ttl)}."
    attachment = _attachment(message)
    if not attachment or not attachment.get("file_id"):
        await chat.say("Galini can't save voice notes, stickers or animations. Send a supported image, PDF, text, "
                       f"audio, video, email or ZIP file instead.\n\n{removal}")
        return
    limit = min(settings.max_upload_bytes, TELEGRAM_DOWNLOAD_LIMIT)
    size = attachment.get("file_size")
    if isinstance(size, int) and (size <= 0 or size > limit):
        await chat.say(f"This file is larger than the {limit // (1024 * 1024)} MB Telegram import limit. "
                       f"Upload it on the Galini website instead.\n\n{removal}")
        return
    try:
        data = await _download(chat.token, attachment["file_id"])
    except (TelegramUnavailable, TelegramRejected) as exc:
        log.warning("Telegram file download failed: %s", exc)
        await chat.say("Galini could not retrieve that file from Telegram. Please send it again.")
        return
    if (isinstance(size, int) and len(data) != size) or len(data) > limit:
        await chat.say(f"That file could not be safely imported. Please try another file.\n\n{removal}")
        return

    original = str(attachment.get("file_name") or "telegram-upload.bin").replace("\\", "/").rsplit("/", 1)[-1]
    original = re.sub(r"[\x00-\x1f\x7f]", "_", original)[:255]
    try:
        filename = validate_evidence_file(original, data, FileValidationConfig(settings.max_upload_bytes,
                                                                               frozenset(MIME_BY_EXTENSION)))
    except InvalidEvidenceFile:
        await chat.say("Galini does not support this file type. Try an image, PDF, text, audio, video, email or "
                       f"ZIP file.\n\n{removal}")
        return
    extension = Path(filename).suffix.lower()
    mime = MIME_BY_EXTENSION[extension]
    compatible = {"text/csv": {"text/plain"}, "application/json": {"text/plain"},
                  "audio/mp4": {"video/mp4"}}.get(mime, {mime})
    # The type Telegram reports is guessed by the sender's app, which often uses aliases. The bytes are
    # checked against the extension above, so accept the common aliases rather than refusing real files.
    declared = attachment.get("mime_type")
    accepted_declared = {None, "application/octet-stream", mime, *compatible, *DECLARED_MIME_ALIASES.get(mime, ())}
    valid_json = True
    if mime == "application/json":
        try:
            json.loads(data)
        except (ValueError, RecursionError):
            valid_json = False
    if infer_content_type(data) not in compatible or declared not in accepted_declared or not valid_json:
        log.info("Telegram import refused: extension %s, declared %s", extension, declared)
        await chat.say(f"The file content does not match its file type, so Galini did not save it.\n\n{removal}")
        return

    caption = re.sub(r"\s+", " ", str(message.get("caption") or "")).strip()
    title = (caption or original)[:160]
    category = _category(extension)
    record = EvidenceRecord(id=str(uuid4()), user_id=user_id, category=category,
                            sha256=sha256_bytes(data), mime_type=mime, byte_size=len(data))
    seal_metadata(record, {"title": title, "notes": "Received via the Galini Telegram bot.",
                           "user_provided_date": None, "source_url": None, "original_filename": original,
                           "description": caption[:2000] or None, "source_reference": None, "source": "telegram"})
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
        db.commit()
    except Exception as exc:
        db.rollback()
        if stored_filename:
            try:
                delete_blob(stored_filename)
            except OSError:
                pass
        if isinstance(exc, EvidenceStorageUnavailable):
            await chat.say("Galini could not store this file right now, so it was NOT saved. Please try again later, "
                           f"or keep your own copy for now.\n\n{removal}")
            return
        raise
    await chat.say(f"Saved to your Evidence Vault: {title}\nCategory: {category}\nSHA-256: {record.sha256}\n\n"
                   "You can see it now under Evidence Vault on the Galini website (it is marked \"Telegram\").\n\n"
                   f"{removal} Galini keeps the encrypted copy.")


# --------------------------------------------------------------------------- safety plan


def _plan_marks(db: Session, user_id: str) -> dict[str, str]:
    return {row.item_id: row.status for row in
            db.scalars(select(SafetyPlanProgress).where(SafetyPlanProgress.user_id == user_id))}


def _plan_counts(db: Session, user_id: str) -> tuple[int, int]:
    marks = _plan_marks(db, user_id)
    applicable = sum(1 for item in ITEMS if marks.get(item["id"]) != "not_applicable")
    done = sum(1 for item in ITEMS if marks.get(item["id"]) == "complete")
    return done, applicable


def _plan_view(db: Session, user_id: str, after: str | None = None, lang: str = "en") -> tuple[str, dict]:
    """The next unmarked step (after `after`, wrapping around), with buttons to mark it."""
    marks = _plan_marks(db, user_id)
    done, applicable = _plan_counts(db, user_id)
    header = _tr("plan_header", lang, done=done, total=applicable)
    ids = [item["id"] for item in ITEMS]
    start = ids.index(after) + 1 if after in ids else 0
    order = ITEMS[start:] + ITEMS[:start]
    item = next((candidate for candidate in order if candidate["id"] not in marks), None)
    if item is None:
        return (header + "\n\n" + _tr("all_marked", lang), _keyboard([[(_tr("all_steps", lang), "plan:list")]]))
    group = next(g["title"].get(lang, g["title"]["en"]) for g in GROUPS if g["id"] == item["group"])
    title = item["title"].get(lang, item["title"]["en"])
    lines = [header, "", group, f"{_tr('step', lang, step=ids.index(item['id']) + 1, total=len(ITEMS))}: {title}",
             "", f"{_tr('why', lang)}: {item['why'].get(lang, item['why']['en'])}"]
    if item.get("caution"):
        lines += ["", f"{_tr('caution', lang)}: {item['caution'].get(lang, item['caution']['en'])}"]
    lines += ["", _tr("safe_choice", lang)]
    return "\n".join(lines), _keyboard([
        [(_tr("done", lang), f"plan:c:{item['id']}"), (_tr("not_for_me", lang), f"plan:n:{item['id']}")],
        [(_tr("skip", lang), f"plan:s:{item['id']}"), (_tr("all_steps", lang), "plan:list")],
    ])


def _plan_list(db: Session, user_id: str, lang: str = "en") -> str:
    marks = _plan_marks(db, user_id)
    symbol = {"complete": "✅", "not_applicable": "➖"}
    lines = []
    for group in GROUPS:
        lines.append(group["title"].get(lang, group["title"]["en"]))
        lines += [f"{symbol.get(marks.get(item['id']), '⬜')} {item['title'].get(lang, item['title']['en'])}"
                  for item in ITEMS if item["group"] == group["id"]]
        lines.append("")
    done, applicable = _plan_counts(db, user_id)
    return _tr("plan_header", lang, done=done, total=applicable) + "\n\n" + "\n".join(lines).rstrip()

async def _cmd_plan(db: Session, chat: Chat, user_id: str, argument: str) -> None:
    lang = _linked_language(db, user_id)
    if argument.lower() in {"list", "all"}:
        await chat.say(_plan_list(db, user_id, lang), keyboard=_keyboard([ [(_tr("continue", lang), "plan:next")] ]))
        return
    text, keyboard = _plan_view(db, user_id, lang=lang)
    await chat.say(text, keyboard=keyboard)


def _set_plan_status(db: Session, user_id: str, item_id: str, status: str) -> None:
    row = db.get(SafetyPlanProgress, (user_id, item_id))
    if row:
        row.status, row.updated_at = status, utcnow()
    else:
        db.add(SafetyPlanProgress(user_id=user_id, item_id=item_id, status=status, updated_at=utcnow()))
    db.commit()


# --------------------------------------------------------------------------- support and guidance


async def _cmd_support(db: Session, chat: Chat, user_id: str, argument: str) -> None:
    rows = db.scalars(select(Provider).order_by(Provider.name.asc())).all()
    if argument:
        needle = argument.lower()
        rows = [row for row in rows if any(needle in (value or "").lower() for value in
                (row.name, row.description, row.service_area, row.service_type, row.languages))]
    if not rows:
        await chat.say("No support organizations matched. Try /support with a different word, or /support alone.")
        return
    blocks = []
    for row in rows[:8]:
        labels = " · demonstration listing" if row.demonstration else (" · verified" if row.verified else "")
        blocks.append(
            f"{row.name}{labels}\n{row.service_type.replace('_', ' ')} — {row.service_area}\n"
            f"{row.description}\nContact: {row.contact_method}\nAvailable: {row.availability}\n"
            f"Languages: {row.languages}"
        )
    more = f"\n\nShowing 8 of {len(rows)}. Add a word to narrow the list, e.g. /support legal." if len(rows) > 8 else ""
    await chat.say("Support organizations\n\n" + "\n\n".join(blocks) + more +
                   "\n\nDemonstration listings are sample data, not real referrals. To send a consultation request "
                   "with your consent, use Support Network on the Galini website.")


async def _cmd_guide(db: Session, chat: Chat, user_id: str, argument: str) -> None:
    lang = _linked_language(db, user_id)
    if argument:
        await _answer(db, chat, user_id, argument[:4000], None, chat.settings.chat_key)
        return
    scenarios = load_knowledge()["scenarios"]
    await chat.say(_tr("choose_scenario", lang),
                   keyboard=_keyboard([[(s.get(f"title_{lang}", s["title"])[:60], f"guide:{s['id']}")] for s in scenarios]))


async def _answer(db: Session, chat: Chat, user_id: str, text: str, scenario_id: str | None, key: bytes) -> None:
    session_link = db.get(TelegramAssistantSession, user_id)
    session = db.get(AssistantSession, session_link.session_id) if session_link else None
    if not session or session.user_id != user_id:
        if session_link:
            db.delete(session_link)
            db.flush()
        session = AssistantSession(user_id=user_id, title="Telegram guidance")
        db.add(session)
        db.flush()
        db.add(TelegramAssistantSession(user_id=user_id, session_id=session.id))
    history_rows = list(db.scalars(
        select(AssistantMessage)
        .where(AssistantMessage.session_id == session.id, AssistantMessage.role == "user")
        .order_by(AssistantMessage.created_at.asc())
    ).all())[-3:]
    history = [decrypt_private_text(row.content, key=key, context=f"assistant:{row.id}") for row in history_rows]
    lang = _linked_language(db, user_id)
    result = build_response(text, scenario_id, lang=lang, history=history)
    import uuid
    user_message_id, answer_id = str(uuid.uuid4()), str(uuid.uuid4())
    db.add(AssistantMessage(id=user_message_id, session_id=session.id, role="user",
                            content=encrypt_private_text(text, key=key, context=f"assistant:{user_message_id}")))
    db.add(AssistantMessage(id=answer_id, session_id=session.id, role="assistant",
                            content=encrypt_private_text(result["content"], key=key, context=f"assistant:{answer_id}"),
                            sources=json.dumps({"refs": result["sources"], "sections": result["sections"],
                                                "intro": result["intro"]})))
    db.commit()
    await chat.say(result["content"], keyboard=_keyboard([[(_tr("menu_plan", lang), "menu:plan"),
                                                           (_tr("menu_support", lang), "menu:support")]]))


# --------------------------------------------------------------------------- button taps


async def _handle_callback(request: Request, db: Session, query: dict) -> Chat | None:
    message = query.get("message") or {}
    chat_id = _private_chat_id(message)
    token = request.app.state.settings.telegram_bot_token
    try:
        await _call(token, "answerCallbackQuery", payload={"callback_query_id": query.get("id")})
    except (TelegramUnavailable, TelegramRejected):
        pass
    if chat_id is None:
        return None
    chat = Chat(request, db, chat_id)
    user_id = _linked_user(db, chat_id)
    if not user_id:
        await chat.say("This chat is not linked to a Galini account. Send /help for how to link it.")
        return chat
    data = str(query.get("data") or "")
    message_id = message.get("message_id")
    kind, _, rest = data.partition(":")

    if kind == "lang":
        if rest == "menu":
            keyboard = _keyboard([[(LANGUAGE_NAMES[code], f"lang:set:{code}")] for code in BOT_LANGUAGES])
            await chat.say(_tr("choose_language", _linked_language(db, user_id)), keyboard=keyboard)
        elif rest.startswith("set:"):
            language = rest.split(":", 1)[1]
            if language in BOT_LANGUAGES:
                link = db.get(TelegramLink, user_id)
                if link:
                    link.language = language
                    db.commit()
                await chat.say(_tr("language_saved", language, language=LANGUAGE_NAMES[language]),
                               keyboard=_menu_keyboard(language))
        return chat

    if kind == "menu":
        handler = {"evidence": _cmd_evidence, "plan": _cmd_plan, "guide": _cmd_guide,
                   "support": _cmd_support, "clear": _cmd_clear}.get(rest)
        if handler:
            await handler(db, chat, user_id, "")
    elif kind == "ev" and rest.startswith("v:"):
        await _verify_record(db, chat, user_id, rest[2:])
    elif kind == "guide":
        scenario = next((s for s in load_knowledge()["scenarios"] if s["id"] == rest), None)
        if scenario:
            await _answer(db, chat, user_id, scenario["title"], scenario["id"], request.app.state.settings.chat_key)
    elif kind == "plan":
        action, _, item_id = rest.partition(":")
        known = {item["id"] for item in ITEMS}
        if action in {"c", "n"} and item_id in known:
            _set_plan_status(db, user_id, item_id, "complete" if action == "c" else "not_applicable")
        lang = _linked_language(db, user_id)
        if action == "list":
            text, keyboard = _plan_list(db, user_id, lang), _keyboard([ [(_tr("continue", lang), "plan:next")] ])
        else:
            text, keyboard = _plan_view(db, user_id, after=item_id if item_id in known else None, lang=lang)
        if isinstance(message_id, int):
            await chat.edit(message_id, text, keyboard=keyboard)
        else:
            await chat.say(text, keyboard=keyboard)
    return chat


# --------------------------------------------------------------------------- web → Telegram delivery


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
    if (record.byte_size or 0) > TELEGRAM_UPLOAD_LIMIT:
        raise HTTPException(status_code=413, detail="TELEGRAM_FILE_TOO_LARGE")
    data = verified_original(record)
    metadata = open_metadata(record)
    filename = metadata.get("original_filename") or "evidence.bin"
    chat = Chat(request, db, link.chat_id)
    caption = (f"Evidence file from your Galini account: {metadata.get('title', 'Evidence')}\n"
               f"This file will be removed from this chat in {_ttl_label(chat.ttl)}. Save it now if you need a copy.")
    try:
        result = await _call(token, "sendDocument", timeout=90,
                             data={"chat_id": link.chat_id, "caption": caption[:1024]},
                             files={"document": (filename, data, record.mime_type or "application/octet-stream")})
    except (TelegramUnavailable, TelegramRejected) as exc:
        log.warning("Telegram sendDocument failed: %s", exc)
        raise HTTPException(status_code=502, detail="TELEGRAM_SEND_FAILED") from None
    chat.track(result.get("message_id") if isinstance(result, dict) else None, delete_after=chat.ttl)
    lock_vault(db)
    append_event(db, ctx.user.id, record.id, Event.DOWNLOAD)
    append_audit(db, event_type="evidence.telegram_sent", user_id=ctx.user.id,
                 resource_type="evidence", resource_id=record.id, details={"destination": "linked_private_chat"})
    db.commit()
    return {"data": {"sent": True, "removed_after_seconds": chat.ttl}}
