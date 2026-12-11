"""Opt-in AI translation for chat. /api/v1/chat/translation*, /api/v1/chat/translate, per-message translate."""
from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from app.core.auth import User, current_user, require_chat_user, require_csrf_header
from app.core.database import get_db, utcnow
from app.modules.chat.models import TranslationConsent
from app.modules.chat.service import ChatService
from app.modules.chat.translate import (
    MAX_CHARS,
    GoogleCloudTranslationNMT,
    TranslationError,
    Translator,
    SUPPORTED_TARGETS,
    is_probably_amharic_script,
)
from app.shared import audit
from app.shared.errors import AppError

router = APIRouter(prefix="/api/v1/chat", tags=["chat translation"], dependencies=[Depends(require_csrf_header)])
Target = Literal["en", "am", "om", "ti"]


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class TranslateText(_Strict):
    text: str = Field(min_length=1, max_length=MAX_CHARS)
    target: Target


class TranslateMessage(_Strict):
    target: Target


def _translator(request: Request) -> Translator | None:
    return request.app.state.translator


def _require_ready(request: Request, db: Session, user: User) -> Translator:
    # app.state.translator is the Google Cloud NMT instance when enabled,
    # otherwise the legacy Gemini/Anthropic fallback (see create_app).
    tr = _translator(request)
    if tr is None:
        raise AppError(503, "TRANSLATION_UNAVAILABLE", "Translation is not available right now.")
    if db.get(TranslationConsent, user.id) is None:
        raise AppError(403, "TRANSLATION_CONSENT_REQUIRED", "Please review and accept how translation works first.")
    request.app.state.limiters["translate"].check(user.id)
    return tr


async def _run(tr: Translator, text: str, target: str) -> dict:
    # Skip when the message is already in the target language (heuristic for Amharic script;
    # Google Cloud NMT also detects source and skips when source == target internally).
    if target == "am" and is_probably_amharic_script(text):
        return {"translation": text, "target": target, "ai_generated": False}
    try:
        out = await tr.translate(text, target)
    except TranslationError:
        raise AppError(502, "TRANSLATION_FAILED", "Translation did not work. Please try again.") from None
    return {"translation": out, "target": target, "ai_generated": True}


@router.get("/translation")
def status(request: Request, user: User = Depends(require_chat_user), db: Session = Depends(get_db)):
    return {"data": {"available": _translator(request) is not None, "consented": db.get(TranslationConsent, user.id) is not None}}


@router.post("/translation/consent")
def give_consent(user: User = Depends(require_chat_user), db: Session = Depends(get_db)):
    if db.get(TranslationConsent, user.id) is None:
        db.add(TranslationConsent(user_id=user.id, consented_at=utcnow()))
        audit.record(db, user.id, "chat.translation.consent")
        db.commit()
    return {"data": {"consented": True}}


@router.delete("/translation/consent")
def withdraw_consent(user: User = Depends(current_user), db: Session = Depends(get_db)):
    row = db.get(TranslationConsent, user.id)
    if row:
        db.delete(row)
        audit.record(db, user.id, "chat.translation.withdraw")
        db.commit()
    return {"data": {"consented": False}}


# ------------------------------------------------------------------ automatic-translation settings
# Temporary in-memory store keyed by user id. Persisted preferences require a
# profile/settings table and are documented as a coordination item with the
# backend teammate; no DB migration is introduced here.
# target_language is None until the user explicitly picks one; the frontend then
# falls back to the interface language.
_AUTO_TRANSLATION_SETTINGS: dict[str, dict] = {}
_AUTO_DEFAULT = {"enabled": False, "target_language": None}


class AutoTranslationSettings(_Strict):
    enabled: bool = False
    target_language: Target = "en"


@router.get("/translation/automatic")
def automatic_translation_status(user: User = Depends(current_user)) -> dict:
    settings = _AUTO_TRANSLATION_SETTINGS.get(user.id, _AUTO_DEFAULT)
    return {"data": settings}


@router.post("/translation/automatic")
def set_automatic_translation(
    body: AutoTranslationSettings, request: Request, user: User = Depends(current_user), db: Session = Depends(get_db)
) -> dict:
    # Automatic translation requires the same translation consent (the user has
    # already acknowledged that text is sent to a third-party provider).
    if body.enabled and db.get(TranslationConsent, user.id) is None:
        raise AppError(403, "TRANSLATION_CONSENT_REQUIRED", "Please accept how translation works first.")
    if body.target_language not in SUPPORTED_TARGETS:
        raise AppError(422, "VALIDATION_ERROR", "Unsupported target language.")
    _AUTO_TRANSLATION_SETTINGS[user.id] = {"enabled": body.enabled, "target_language": body.target_language}
    audit.record(db, user.id, "chat.translation.auto", None, {"enabled": body.enabled, "target": body.target_language})
    db.commit()
    return {"data": _AUTO_TRANSLATION_SETTINGS[user.id]}


def get_auto_translation(user_id: str) -> dict:
    """Read helper for the chat socket/message flow (no HTTP dependency)."""
    return _AUTO_TRANSLATION_SETTINGS.get(user_id, _AUTO_DEFAULT)


@router.post("/translate")
async def translate_text(body: TranslateText, request: Request, user: User = Depends(require_chat_user), db: Session = Depends(get_db)):
    """Translate a draft the user is writing. Never sends anything on their behalf."""
    tr = _require_ready(request, db, user)
    return {"data": await _run(tr, body.text.strip(), body.target)}


@router.post("/conversations/{conv_id}/messages/{message_id}/translate")
async def translate_message(
    conv_id: str, message_id: str, body: TranslateMessage, request: Request,
    user: User = Depends(current_user), db: Session = Depends(get_db),
):
    svc: ChatService = request.app.state.chat_service
    conv = svc.get_conversation(db, user, conv_id)  # 404 + audit for non-participants
    tr = _require_ready(request, db, user)
    text = svc.get_message_text(db, conv, message_id)
    return {"data": await _run(tr, text, body.target)}
