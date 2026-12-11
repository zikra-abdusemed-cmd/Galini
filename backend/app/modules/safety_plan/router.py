"""Module E: Personalized Digital Safety Plan, under /api/v1/safety-plan."""
from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, ConfigDict
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.auth import User, current_user, require_csrf_header
from app.core.database import get_db, iso, utcnow
from app.modules.safety_plan.content import GROUPS, ITEM_IDS, ITEMS, TRANSLATION_REVIEW
from app.modules.safety_plan.models import SafetyPlanProgress
from app.shared import audit
from app.shared.errors import AppError

router = APIRouter(prefix="/api/v1/safety-plan", tags=["safety plan"], dependencies=[Depends(require_csrf_header)])
public_router = APIRouter(prefix="/api/v1/public/safety-plan", tags=["public safety"])


class ItemPatch(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: Literal["complete", "incomplete", "not_applicable"]


@public_router.get("")
def get_general_safety():
    groups = [
        {
            "id": group["id"],
            "title": group["title"],
            "items": [
                {key: item[key] for key in ("id", "title", "why", "caution")}
                for item in ITEMS if item["group"] == group["id"]
            ],
        }
        for group in GROUPS
    ]
    return {"data": {"groups": groups, "translation_review": TRANSLATION_REVIEW}}


def _plan(db: Session, user: User) -> dict:
    marks = {r.item_id: r.status for r in db.scalars(select(SafetyPlanProgress).where(SafetyPlanProgress.user_id == user.id))}
    groups = []
    for g in GROUPS:
        items = [{**{k: v for k, v in i.items() if k != "group"}, "status": marks.get(i["id"], "incomplete")} for i in ITEMS if i["group"] == g["id"]]
        groups.append({"id": g["id"], "title": g["title"], "items": items})
    applicable = sum(1 for i in ITEMS if marks.get(i["id"]) != "not_applicable")
    done = sum(1 for i in ITEMS if marks.get(i["id"]) == "complete")
    items = [item for group in groups for item in group["items"]]
    return {"groups": groups, "items": items, "translation_review": TRANSLATION_REVIEW, "summary": {"applicable": applicable, "complete": done},
            "status": "complete" if done > 0 else "in_progress"}


@router.get("")
def get_plan(user: User = Depends(current_user), db: Session = Depends(get_db)):
    return {"data": _plan(db, user)}


@router.patch("/items/{item_id}")
def patch_item(item_id: str, body: ItemPatch, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if item_id not in ITEM_IDS:
        raise AppError(404, "NOT_FOUND", "Step not found.")
    row = db.get(SafetyPlanProgress, (user.id, item_id))
    if body.status == "incomplete":
        if row:
            db.delete(row)
    elif row:
        row.status, row.updated_at = body.status, utcnow()
    else:
        db.add(SafetyPlanProgress(user_id=user.id, item_id=item_id, status=body.status, updated_at=utcnow()))
    db.commit()
    return {"data": _plan(db, user)}


@router.delete("/progress")
def reset_progress(user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Survivor-controlled reset: removes every mark for this user."""
    db.execute(delete(SafetyPlanProgress).where(SafetyPlanProgress.user_id == user.id))
    audit.record(db, user.id, "safety_plan.reset")
    db.commit()
    return {"data": _plan(db, user)}
