from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.auth import AuthContext, require_unlocked
from app.core.database import get_db
from app.core.models import SafetyPlanDefinition, SafetyPlanProgress
from app.core.security import utcnow

router = APIRouter(prefix="/safety-plan", tags=["safety-plan"])
ALLOWED_STATUS = {"complete", "incomplete", "not_applicable"}


class ProgressBody(BaseModel):
    status: str = Field(pattern="^(complete|incomplete|not_applicable)$")


@router.get("")
def get_plan(ctx: AuthContext = Depends(require_unlocked), db: Session = Depends(get_db)):
    definitions = db.scalars(select(SafetyPlanDefinition).order_by(SafetyPlanDefinition.sort_order)).all()
    progress_rows = db.scalars(
        select(SafetyPlanProgress).where(SafetyPlanProgress.user_id == ctx.user.id)
    ).all()
    progress_map = {row.item_id: row for row in progress_rows}
    items = []
    for definition in definitions:
        progress = progress_map.get(definition.id)
        items.append(
            {
                "id": definition.id,
                "group_name": definition.group_name,
                "title": definition.title,
                "why_it_helps": definition.why_it_helps,
                "caution": definition.caution,
                "related_route": definition.related_route,
                "status": progress.status if progress else "incomplete",
            }
        )
    return {
        "data": {
            "items": items,
            "note": "You do not have to complete every step. Some changes may be visible to someone who already has access to an account.",
        }
    }


@router.patch("/items/{item_id}")
def update_item(
    item_id: str,
    body: ProgressBody,
    ctx: AuthContext = Depends(require_unlocked),
    db: Session = Depends(get_db),
):
    definition = db.get(SafetyPlanDefinition, item_id)
    if not definition:
        raise HTTPException(status_code=404, detail="NOT_FOUND")
    row = db.scalar(
        select(SafetyPlanProgress).where(
            SafetyPlanProgress.user_id == ctx.user.id, SafetyPlanProgress.item_id == item_id
        )
    )
    if row is None:
        row = SafetyPlanProgress(user_id=ctx.user.id, item_id=item_id, status=body.status)
        db.add(row)
    else:
        row.status = body.status
        row.updated_at = utcnow()
    db.commit()
    return {"data": {"id": item_id, "status": body.status}}


@router.delete("/progress")
def reset_progress(ctx: AuthContext = Depends(require_unlocked), db: Session = Depends(get_db)):
    rows = db.scalars(select(SafetyPlanProgress).where(SafetyPlanProgress.user_id == ctx.user.id)).all()
    for row in rows:
        db.delete(row)
    db.commit()
    return {"data": {"reset": True}}
