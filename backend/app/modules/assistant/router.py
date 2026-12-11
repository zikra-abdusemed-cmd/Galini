import json
from typing import Literal

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.auth import AuthContext, require_csrf_header, require_unlocked
from app.core.database import get_db
from app.core.models import AssistantMessage, AssistantSession
from app.modules.assistant.engine import TRANSLATED_LOCALES, build_response, load_knowledge
from app.core.private_text import decrypt_private_text, encrypt_private_text
import uuid

router = APIRouter(prefix="/assistant", tags=["assistant"], dependencies=[Depends(require_csrf_header)])
public_router = APIRouter(prefix="/public/assistant", tags=["public guidance"])


class CreateSessionBody(BaseModel):
    title: str | None = Field(default=None, max_length=120)


class MessageBody(BaseModel):
    content: str = Field(min_length=1, max_length=4000)
    scenario_id: str | None = Field(default=None, max_length=80)
    lang: Literal["en", "am", "om", "ti"] = "en"


class GuestMessageBody(MessageBody):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


def _serialize_message(message: AssistantMessage, key: bytes) -> dict:
    payload = json.loads(message.sources or "[]")
    if isinstance(payload, dict):
        sources = payload.get("refs", [])
        sections = payload.get("sections", [])
        intro = payload.get("intro")
    else:
        sources = payload
        sections = []
        intro = None
    return {
        "id": message.id,
        "role": message.role,
        "content": decrypt_private_text(message.content, key=key, context=f"assistant:{message.id}"),
        "sources": sources,
        "sections": sections,
        "intro": intro,
        "created_at": message.created_at.isoformat(),
    }


def _scenarios() -> dict:
    knowledge = load_knowledge()
    return {
        "data": {
            "disclaimer": knowledge["disclaimer"],
            **{f"disclaimer_{lang}": knowledge[f"disclaimer_{lang}"] for lang in TRANSLATED_LOCALES
               if knowledge.get(f"disclaimer_{lang}")},
            "scenarios": knowledge["scenarios"],
            "translation_review": knowledge.get("translation_review", {}),
        }
    }


@router.get("/scenarios")
def list_scenarios(_: AuthContext = Depends(require_unlocked)):
    return _scenarios()


@public_router.get("/scenarios")
def list_guest_scenarios():
    return _scenarios()


@public_router.post("/answer")
def answer_guest(body: GuestMessageBody):
    # The public operation has no session, database dependency, or conversation history.
    return {"data": build_response(body.content, body.scenario_id, body.lang)}


@router.post("/guidance")
def public_guidance(body: MessageBody):
    """Compatibility guest endpoint. Does not persist user text."""
    result = build_response(body.content, body.scenario_id, body.lang)
    return {"data": {key: result[key] for key in (
        "content", "sections", "sources", "scenario_id", "disclaimer", "intro",
        "scenario_title", "matched", "follow_up", "notices", "highlights",
        "highlights_title", "next_steps", "lang", "requested_lang", "translation_review")}}


@router.post("/sessions")
def create_session(
    body: CreateSessionBody,
    ctx: AuthContext = Depends(require_unlocked),
    db: Session = Depends(get_db),
):
    session = AssistantSession(user_id=ctx.user.id, title=body.title or "Guidance session")
    db.add(session)
    db.commit()
    db.refresh(session)
    return {"data": {"id": session.id, "title": session.title, "created_at": session.created_at.isoformat()}}


@router.get("/sessions")
def list_sessions(ctx: AuthContext = Depends(require_unlocked), db: Session = Depends(get_db)):
    rows = db.scalars(
        select(AssistantSession)
        .where(AssistantSession.user_id == ctx.user.id)
        .order_by(AssistantSession.created_at.desc())
    ).all()
    return {
        "data": {
            "items": [
                {"id": row.id, "title": row.title, "created_at": row.created_at.isoformat()} for row in rows
            ]
        }
    }


@router.get("/sessions/{session_id}")
def get_session(
    session_id: str,
    request: Request,
    ctx: AuthContext = Depends(require_unlocked),
    db: Session = Depends(get_db),
):
    session = db.get(AssistantSession, session_id)
    if not session or session.user_id != ctx.user.id:
        from fastapi import HTTPException

        raise HTTPException(status_code=404, detail="NOT_FOUND")
    messages = db.scalars(
        select(AssistantMessage)
        .where(AssistantMessage.session_id == session.id)
        .order_by(AssistantMessage.created_at.asc())
    ).all()
    return {
        "data": {
            "id": session.id,
            "title": session.title,
            "messages": [_serialize_message(message, request.app.state.settings.chat_key) for message in messages],
        }
    }


@router.post("/sessions/{session_id}/messages")
def post_message(
    session_id: str,
    body: MessageBody,
    request: Request,
    ctx: AuthContext = Depends(require_unlocked),
    db: Session = Depends(get_db),
):
    session = db.get(AssistantSession, session_id)
    if not session or session.user_id != ctx.user.id:
        from fastapi import HTTPException

        raise HTTPException(status_code=404, detail="NOT_FOUND")
    # Earlier messages in this session let follow-ups ("what about Instagram?") keep their context.
    history_rows = list(db.scalars(
        select(AssistantMessage)
        .where(AssistantMessage.session_id == session.id, AssistantMessage.role == "user")
        .order_by(AssistantMessage.created_at.asc())
    ).all())[-3:]
    key = request.app.state.settings.chat_key
    history = [decrypt_private_text(row.content, key=key, context=f"assistant:{row.id}") for row in history_rows]
    user_id, answer_id = str(uuid.uuid4()), str(uuid.uuid4())
    user_message = AssistantMessage(id=user_id, session_id=session.id, role="user",
                                    content=encrypt_private_text(body.content, key=key, context=f"assistant:{user_id}"))
    result = build_response(body.content, body.scenario_id, body.lang, history=history)
    assistant_message = AssistantMessage(
        id=answer_id,
        session_id=session.id,
        role="assistant",
        content=encrypt_private_text(result["content"], key=key, context=f"assistant:{answer_id}"),
        sources=json.dumps(
            {"refs": result["sources"], "sections": result["sections"], "intro": result["intro"]}
        ),
    )
    db.add(user_message)
    db.add(assistant_message)
    db.commit()
    db.refresh(assistant_message)
    return {
        "data": {
            "id": assistant_message.id,
            "role": "assistant",
            "content": result["content"],
            "lang": result["lang"],
            "requested_lang": result["requested_lang"],
            "translation_review": result["translation_review"],
            "sections": result["sections"],
            "sources": result["sources"],
            "scenario_id": result["scenario_id"],
            "disclaimer": result["disclaimer"],
            "intro": result["intro"],
            "scenario_title": result["scenario_title"],
            "matched": result["matched"],
            "follow_up": result["follow_up"],
            "notices": result["notices"],
            "highlights": result["highlights"],
            "highlights_title": result["highlights_title"],
            "next_steps": result["next_steps"],
            "created_at": assistant_message.created_at.isoformat(),
        }
    }
