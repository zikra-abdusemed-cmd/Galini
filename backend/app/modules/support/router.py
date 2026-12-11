import base64
from datetime import date, timedelta
from typing import Literal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.auth import AuthContext, require_admin, require_csrf_header, require_session_csrf, require_unlocked
from app.core.database import get_db
from app.core.models import ConsultationRequest, Provider
from app.core.security import MessageCipher
from app.modules.support.directory import EMERGENCY_CONTACTS
from app.shared.audit import append_audit
from app.shared.errors import AppError

router = APIRouter(tags=["support"], dependencies=[Depends(require_csrf_header)])


def _serialize_provider(row: Provider, *, include_pending_contacts: bool = False) -> dict:
    phone_visible = row.phone_verification_status in {"SOURCE_CHECKED", "DIRECTLY_VERIFIED"} and row.verification_status != "INACTIVE"
    email_visible = row.email_verification_status in {"SOURCE_CHECKED", "DIRECTLY_VERIFIED"} and row.verification_status != "INACTIVE"
    due = date.fromisoformat(row.review_due) if row.review_due else None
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
        "verified": row.verification_status == "DIRECTLY_VERIFIED",
        "demonstration": False,
        "phone_number": row.phone_number if phone_visible or include_pending_contacts else None,
        "phone_pending_verification": bool(row.phone_number and not phone_visible and row.verification_status != "INACTIVE"),
        "phone_verification_status": row.phone_verification_status,
        "email": row.email if email_visible or include_pending_contacts else None,
        "email_pending_verification": bool(row.email and not email_visible and row.verification_status != "INACTIVE"),
        "email_verification_status": row.email_verification_status,
        "website": row.website,
        "eligibility_information": row.eligibility_information,
        "verification_source": row.verification_source,
        "last_verified": row.last_verified,
        "verification_status": row.verification_status,
        "source_publication_date": row.source_publication_date,
        "verification_method": row.verification_method,
        "direct_verification_date": row.direct_verification_date,
        "needs_review": bool(due and due <= date.today()),
        "review_due": row.review_due,
        "trust_note": (
            "This service has been confirmed inactive."
            if row.verification_status == "INACTIVE"
            else "Current information was confirmed directly with the organization."
            if row.verification_status == "DIRECTLY_VERIFIED"
            else "This listing is supported by the cited source. Contact details or service availability may still need direct confirmation."
            if row.verification_status == "SOURCE_CHECKED"
            else "Important details are pending verification. Unconfirmed contact details are withheld."
        ),
    }


@router.get("/providers")
def list_providers(
    service_type: str | None = None,
    q: str | None = None,
    db: Session = Depends(get_db),
):
    query = select(Provider).where(Provider.demonstration.is_(False))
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
    provider_id: str, db: Session = Depends(get_db)
):
    row = db.get(Provider, provider_id)
    if not row or row.demonstration:
        raise HTTPException(status_code=404, detail="NOT_FOUND")
    return {"data": _serialize_provider(row)}


class ProviderAdminBody(BaseModel):
    model_config = {"extra": "forbid"}
    name: str = Field(min_length=2, max_length=160)
    service_type: str = Field(min_length=2, max_length=40)
    description: str = Field(min_length=5, max_length=5000)
    service_area: str = Field(min_length=2, max_length=160)
    languages: str = Field(min_length=2, max_length=160)
    contact_method: str = Field(max_length=160)
    availability: str = Field(max_length=160)
    accessibility: str = Field(default="Not published by source", max_length=500)
    phone_number: str | None = Field(default=None, max_length=80)
    email: str | None = Field(default=None, max_length=254)
    website: str | None = Field(default=None, max_length=500)
    eligibility_information: str | None = Field(default=None, max_length=2000)
    verification_source: str = Field(min_length=10, max_length=500)
    source_publication_date: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    verification_status: Literal["SOURCE_CHECKED", "DIRECTLY_VERIFIED", "PENDING_VERIFICATION", "INACTIVE"]
    verification_method: str = Field(min_length=5, max_length=200)
    direct_verification_date: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    last_verified: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    phone_verification_status: Literal["SOURCE_CHECKED", "DIRECTLY_VERIFIED", "PENDING_VERIFICATION", "INACTIVE"] = "PENDING_VERIFICATION"
    email_verification_status: Literal["SOURCE_CHECKED", "DIRECTLY_VERIFIED", "PENDING_VERIFICATION", "INACTIVE"] = "PENDING_VERIFICATION"

    @field_validator("verification_source", "website")
    @classmethod
    def require_https_source(cls, value: str | None) -> str | None:
        if value is not None and not value.startswith("https://"):
            raise ValueError("Provider sources and websites must use HTTPS.")
        return value

    @model_validator(mode="after")
    def direct_status_requires_date(self):
        if self.verification_status == "DIRECTLY_VERIFIED" and not self.direct_verification_date:
            raise ValueError("Direct verification requires a direct verification date.")
        if date.fromisoformat(self.last_verified) > date.max - timedelta(days=90):
            raise ValueError("The review due date would be outside the supported date range.")
        return self

    @field_validator("last_verified", "source_publication_date", "direct_verification_date")
    @classmethod
    def valid_calendar_date(cls, value: str | None) -> str | None:
        if value is not None:
            date.fromisoformat(value)
        return value


def _admin_provider_values(body: ProviderAdminBody) -> dict:
    value = body.model_dump()
    value["verified"] = body.verification_status == "DIRECTLY_VERIFIED"
    value["demonstration"] = False
    value["review_due"] = (date.fromisoformat(body.last_verified) + timedelta(days=90)).isoformat()
    return value


@router.get("/admin/providers/review-due")
def review_due_providers(_: AuthContext = Depends(require_admin), db: Session = Depends(get_db)):
    today = date.today().isoformat()
    rows = db.scalars(select(Provider).where(Provider.demonstration.is_(False), Provider.review_due <= today).order_by(Provider.review_due)).all()
    return {"data": {"items": [_serialize_provider(row, include_pending_contacts=True) for row in rows]}}


@router.get("/admin/providers")
def admin_providers(_: AuthContext = Depends(require_admin), db: Session = Depends(get_db)):
    rows = db.scalars(select(Provider).where(Provider.demonstration.is_(False)).order_by(Provider.name.asc())).all()
    return {"data": {"items": [_serialize_provider(row, include_pending_contacts=True) for row in rows]}}


@router.post("/admin/providers", status_code=201, dependencies=[Depends(require_session_csrf)])
def add_provider(body: ProviderAdminBody, ctx: AuthContext = Depends(require_admin), db: Session = Depends(get_db)):
    row = Provider(id=f"provider_{uuid4().hex}", **_admin_provider_values(body))
    db.add(row)
    append_audit(db, event_type="support.provider_added", user_id=ctx.user.id, resource_type="provider",
                 resource_id=row.id, details={"verification_status": row.verification_status})
    db.commit()
    db.refresh(row)
    return {"data": _serialize_provider(row, include_pending_contacts=True)}


@router.patch("/admin/providers/{provider_id}", dependencies=[Depends(require_session_csrf)])
def update_provider(provider_id: str, body: ProviderAdminBody, ctx: AuthContext = Depends(require_admin), db: Session = Depends(get_db)):
    row = db.get(Provider, provider_id)
    if row is None or row.demonstration:
        raise HTTPException(status_code=404, detail="NOT_FOUND")
    for key, value in _admin_provider_values(body).items():
        setattr(row, key, value)
    append_audit(db, event_type="support.provider_updated", user_id=ctx.user.id, resource_type="provider",
                 resource_id=row.id, details={"verification_status": row.verification_status})
    db.commit()
    db.refresh(row)
    return {"data": _serialize_provider(row, include_pending_contacts=True)}


class ConsultationBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    provider_id: str
    contact_preference: str = Field(min_length=3, max_length=80)
    message: str = Field(min_length=1, max_length=2000)
    share_incident_summary: bool = False
    consent_acknowledged: bool = False


@router.post("/consultation-requests")
def create_consultation(
    body: ConsultationBody,
    request: Request,
    ctx: AuthContext = Depends(require_unlocked),
    db: Session = Depends(get_db),
):
    if ctx.user.role != "survivor":
        raise AppError(403, "FORBIDDEN", "Only people seeking support can make a consultation request.")
    if not body.consent_acknowledged:
        raise HTTPException(status_code=422, detail="CONSENT_REQUIRED")
    provider = db.get(Provider, body.provider_id)
    if not provider or provider.verification_status == "INACTIVE" or provider.demonstration:
        raise HTTPException(status_code=404, detail="NOT_FOUND")
    row_id = str(__import__("uuid").uuid4())
    cipher = MessageCipher(request.app.state.settings.chat_key)
    encrypted = base64.urlsafe_b64encode(cipher.encrypt(body.message, f"consultation:{row_id}")).decode()
    encrypted_contact = base64.urlsafe_b64encode(cipher.encrypt(body.contact_preference, f"consultation-contact:{row_id}")).decode()
    request_row = ConsultationRequest(
        id=row_id,
        user_id=ctx.user.id,
        provider_id=provider.id,
        message="[encrypted]",
        encrypted_message=encrypted,
        encrypted_contact_preference=encrypted_contact,
        contact_preference="[encrypted]",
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
                else "Saved privately in Galini only. No information was transmitted to the provider."
            ),
        }
    }


@router.get("/emergency-contacts")
def emergency_contacts():
    return {"data": {"items": EMERGENCY_CONTACTS}}
