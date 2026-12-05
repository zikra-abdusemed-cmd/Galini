import json
from typing import Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.auth import AuthContext, require_csrf_header, require_unlocked
from app.core.database import get_db
from app.core.models import AssistantMessage, AssistantSession
from app.modules.assistant.engine import build_response, load_knowledge

router = APIRouter(prefix="/assistant", tags=["assistant"], dependencies=[Depends(require_csrf_header)])


class CreateSessionBody(BaseModel):
    title: str | None = Field(default=None, max_length=120)


class MessageBody(BaseModel):
    content: str = Field(min_length=1, max_length=4000)
    scenario_id: str | None = Field(default=None, max_length=80)
    lang: Literal["en", "am"] = "en"


def _serialize_message(message: AssistantMessage) -> dict:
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
        "content": message.content,
        "sources": sources,
        "sections": sections,
        "intro": intro,
        "created_at": message.created_at.isoformat(),
    }


@router.get("/scenarios")
def list_scenarios(_: AuthContext = Depends(require_unlocked)):
    knowledge = load_knowledge()
    return {
        "data": {
            "disclaimer": knowledge["disclaimer"],
            "disclaimer_am": knowledge.get("disclaimer_am", knowledge["disclaimer"]),
            "scenarios": knowledge["scenarios"],
        }
    }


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
            "messages": [_serialize_message(message) for message in messages],
        }
    }


@router.post("/sessions/{session_id}/messages")
def post_message(
    session_id: str,
    body: MessageBody,
    ctx: AuthContext = Depends(require_unlocked),
    db: Session = Depends(get_db),
):
    session = db.get(AssistantSession, session_id)
    if not session or session.user_id != ctx.user.id:
        from fastapi import HTTPException

        raise HTTPException(status_code=404, detail="NOT_FOUND")
    # Earlier messages in this session let follow-ups ("what about Instagram?") keep their context.
    history = list(db.scalars(
        select(AssistantMessage.content)
        .where(AssistantMessage.session_id == session.id, AssistantMessage.role == "user")
        .order_by(AssistantMessage.created_at.asc())
    ).all())[-3:]
    user_message = AssistantMessage(session_id=session.id, role="user", content=body.content)
    result = build_response(body.content, body.scenario_id, body.lang, history=history)
    assistant_message = AssistantMessage(
        session_id=session.id,
        role="assistant",
        content=result["content"],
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
            "content": assistant_message.content,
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
