from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.auth import AuthContext, require_csrf_header, require_unlocked
from app.core.database import get_db
from app.core.models import ConsultationRequest, Provider
from app.shared.audit import append_audit

router = APIRouter(tags=["support"], dependencies=[Depends(require_csrf_header)])


def _serialize_provider(row: Provider) -> dict:
    return {
        "id": row.id,
        "name": row.name,
        "service_type": row.service_type,
        "description": row.description,
        "service_area": row.service_area,
        "languages": row.languages,
        "contact_method": row.contact_method,
        "availability": row.availability,
        "accessibility": row.accessibility,
        "verified": row.verified,
        "demonstration": row.demonstration,
        "trust_note": (
            "This listing is demonstration data and is not a verified referral."
            if row.demonstration
            else "Verification status is shown as recorded by Galini."
        ),
    }


@router.get("/providers")
def list_providers(
    service_type: str | None = None,
    q: str | None = None,
    ctx: AuthContext = Depends(require_unlocked),
    db: Session = Depends(get_db),
):
    query = select(Provider)
    if service_type:
        query = query.where(Provider.service_type == service_type)
    rows = db.scalars(query.order_by(Provider.name.asc())).all()
    if q:
        needle = q.lower()
        rows = [
            row
            for row in rows
            if needle in row.name.lower()
            or needle in row.description.lower()
            or needle in row.service_area.lower()
        ]
    return {"data": {"items": [_serialize_provider(row) for row in rows]}}


@router.get("/providers/{provider_id}")
def get_provider(
    provider_id: str, ctx: AuthContext = Depends(require_unlocked), db: Session = Depends(get_db)
):
    row = db.get(Provider, provider_id)
    if not row:
        raise HTTPException(status_code=404, detail="NOT_FOUND")
    return {"data": _serialize_provider(row)}


class ConsultationBody(BaseModel):
    provider_id: str
    contact_preference: str = Field(min_length=3, max_length=80)
    message: str = Field(min_length=1, max_length=2000)
    share_incident_summary: bool = False
    consent_acknowledged: bool = False


@router.post("/consultation-requests")
def create_consultation(
    body: ConsultationBody,
    ctx: AuthContext = Depends(require_unlocked),
    db: Session = Depends(get_db),
):
    if not body.consent_acknowledged:
        raise HTTPException(status_code=422, detail="CONSENT_REQUIRED")
    provider = db.get(Provider, body.provider_id)
    if not provider:
        raise HTTPException(status_code=404, detail="NOT_FOUND")
    request_row = ConsultationRequest(
        user_id=ctx.user.id,
        provider_id=provider.id,
        contact_preference=body.contact_preference,
        message=body.message,
        share_incident_summary=body.share_incident_summary,
        consent_acknowledged=True,
    )
    db.add(request_row)
    append_audit(
        db,
        event_type="support.consultation_requested",
        user_id=ctx.user.id,
        resource_type="provider",
        resource_id=provider.id,
        details={"share_incident_summary": body.share_incident_summary, "demonstration": provider.demonstration},
    )
    db.commit()
    db.refresh(request_row)
    return {
        "data": {
            "id": request_row.id,
            "status": "recorded",
            "demonstration": provider.demonstration,
            "note": (
                "This request was stored in Galini for demonstration. "
                "No real organization was contacted."
                if provider.demonstration
                else "Your request was recorded. What you typed in the message field is what would be shared."
            ),
        }
    }
