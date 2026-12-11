from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.auth import AuthContext, User, require_admin, require_session_csrf, require_unlocked
from app.core.database import get_db, iso, utcnow
from app.core.private_text import decrypt_private_text, encrypt_private_text
from app.core.roles import is_verified_professional
from app.core.security import new_id
from app.modules.support import consultation_schemas as schema
from app.modules.support.consultation_models import Consultation, ConsultationNote, ConsultationProfile
from app.shared import audit
from app.shared.errors import AppError

router = APIRouter(tags=["consultation workflow"], dependencies=[Depends(require_session_csrf)])
OWN = "/consultations"
PRO = "/professional/consultations"
ADMIN = "/admin/consultations"
PROFILE = "/professional/profile"
CATEGORIES = ("lawyer", "psychologist", "counselor")
PRO_VISIBLE = ("assigned", "accepted", "in_progress", "completed")
REASSIGNABLE = ("assigned", "accepted", "in_progress", "declined", "reassignment_required")
NOTE_WRITABLE = ("accepted", "in_progress")
TERMINAL = ("cancelled", "completed")
TRANSITIONS = {
    "assigned": {"accepted", "declined", "reassignment_required"},
    "accepted": {"in_progress", "reassignment_required"},
    "in_progress": {"completed", "reassignment_required"},
}


def _survivor(ctx: AuthContext = Depends(require_unlocked)) -> User:
    if ctx.user.role != "survivor":
        raise AppError(403, "SURVIVOR_REQUIRED", "Survivor access is required.")
    return ctx.user


def _professional(ctx: AuthContext = Depends(require_unlocked)) -> User:
    if ctx.user.is_demo or ctx.user.role not in CATEGORIES or not is_verified_professional(ctx.user):
        raise AppError(403, "PROFESSIONAL_REQUIRED", "A verified consultation professional account is required.")
    return ctx.user


def _eligible_users(category: str):
    return select(User).join(ConsultationProfile, ConsultationProfile.user_id == User.id).where(
        User.role == category, User.verified_professional_role == category, User.is_demo.is_(False),
        ConsultationProfile.active.is_(True),
    )


def _lock_professional(db: Session, user_id: str, category: str, *, must_be_active: bool = True) -> bool:
    # Conditional write locks the account on both supported databases. Profile updates take
    # this same lock, so availability cannot change between eligibility and a workflow write.
    result = db.execute(update(User).where(
        User.id == user_id, User.role == category, User.verified_professional_role == category,
        User.is_demo.is_(False),
    ).values(role=User.role))
    if result.rowcount != 1:
        return False
    profile = db.get(ConsultationProfile, user_id)
    return not must_be_active or bool(profile and profile.active)


def _owned(user: User):
    return select(Consultation).where(Consultation.survivor_id == user.id)


def _assigned(user: User):
    return select(Consultation).where(
        Consultation.professional_id == user.id, Consultation.category == user.role,
        Consultation.consent_granted.is_(True), Consultation.status.in_(PRO_VISIBLE),
        _eligible_users(user.role).where(User.id == user.id).exists(),
    )


def _find(db: Session, query, consultation_id: str) -> Consultation:
    row = db.scalar(query.where(Consultation.id == consultation_id))
    if row is None:
        raise AppError(404, "NOT_FOUND", "Consultation not found.")
    return row


def _paginate(db: Session, query, limit: int, offset: int, project):
    rows = db.scalars(query.offset(offset).limit(limit + 1)).all()
    return {"items": [project(row) for row in rows[:limit]], "has_more": len(rows) > limit}


def _queue(query, status: schema.Status | None, category: schema.Category | None = None):
    if status is not None:
        query = query.where(Consultation.status == status)
    if category is not None:
        query = query.where(Consultation.category == category)
    return query.order_by(Consultation.created_at.desc(), Consultation.id.desc())


def _workflow(row: Consultation) -> dict:
    return {
        "id": row.id, "category": row.category, "status": row.status, "version": row.version,
        "created_at": iso(row.created_at), "updated_at": iso(row.updated_at),
    }


def _consent_values(consent: schema.Consent) -> dict:
    return {
        "consent_granted": consent.granted, "share_description": consent.share_description,
        "share_contact": consent.share_contact, "share_identity": consent.share_identity,
        "consent_updated_at": utcnow(),
    }


def _consent(row: Consultation) -> dict:
    return {
        "granted": row.consent_granted, "share_description": row.share_description,
        "share_contact": row.share_contact, "share_identity": row.share_identity,
        "updated_at": iso(row.consent_updated_at),
    }


def _survivor_summary(row: Consultation) -> dict:
    return {**_workflow(row), "professional_id": row.professional_id, "consent": _consent(row)}


def _encrypt(request: Request, row_id: str, field: str, value: str) -> str:
    return encrypt_private_text(value, key=request.app.state.settings.chat_key,
                                context=f"consultation-workflow:{row_id}:{field}")


def _decrypt(request: Request, row_id: str, field: str, value: str | None) -> str | None:
    if value is None:
        return None
    return decrypt_private_text(value, key=request.app.state.settings.chat_key,
                                context=f"consultation-workflow:{row_id}:{field}")


def _survivor_view(request: Request, db: Session, row: Consultation) -> dict:
    alias = db.scalar(select(User.alias).where(User.id == row.professional_id)) if row.professional_id else None
    return {
        **_survivor_summary(row), "professional_alias": alias,
        "description": _decrypt(request, row.id, "description", row.description),
        "contact": _decrypt(request, row.id, "contact", row.contact),
    }


def _professional_view(request: Request, db: Session, row: Consultation) -> dict:
    alias = None
    if row.share_identity:
        alias = db.scalar(select(User.alias).where(User.id == row.survivor_id))
    return {
        **_workflow(row), "consent": _consent(row), "survivor_alias": alias,
        "description": _decrypt(request, row.id, "description", row.description) if row.share_description else None,
        "contact": _decrypt(request, row.id, "contact", row.contact) if row.share_contact else None,
    }


def _admin_view(row: Consultation) -> dict:
    return {
        **_workflow(row), "professional_id": row.professional_id,
        "consent_granted": row.consent_granted, "consent_updated_at": iso(row.consent_updated_at),
    }


def _require_version(row: Consultation, version: int) -> None:
    if row.version != version:
        raise AppError(409, "VERSION_CONFLICT", "The consultation has changed. Refresh and try again.")


def _transition_error():
    return AppError(409, "INVALID_TRANSITION", "This change is unavailable in the current consultation state.")


def _write(db: Session, row: Consultation, expected_version: int, **values) -> None:
    changed = db.execute(update(Consultation).where(Consultation.id == row.id, Consultation.version == expected_version)
                         .values(**values))
    if changed.rowcount != 1:
        raise AppError(409, "VERSION_CONFLICT", "The consultation has changed. Refresh and try again.")
    db.refresh(row)


def _change(db: Session, row: Consultation, user: User, version: int, event: str, **values) -> None:
    previous_status = row.status
    previous_professional = row.professional_id
    _write(db, row, version, version=version + 1, updated_at=utcnow(), **values)
    meta = {
        "from_status": previous_status, "to_status": row.status, "version": row.version,
    }
    if "professional_id" in values:
        meta.update(from_professional_id=previous_professional, to_professional_id=row.professional_id)
    if "consent_granted" in values:
        meta.update(granted=row.consent_granted, share_description=row.share_description,
                    share_contact=row.share_contact, share_identity=row.share_identity)
    audit.record(db, user.id, f"consultation.{event}", row.id, meta)
    db.commit()


Limit = Annotated[int, Query(ge=1, le=100)]
Offset = Annotated[int, Query(ge=0)]
DB = Annotated[Session, Depends(get_db)]
Survivor = Annotated[User, Depends(_survivor)]
Professional = Annotated[User, Depends(_professional)]
Admin = Annotated[AuthContext, Depends(require_admin)]


@router.post(OWN, status_code=201, response_model=schema.Data[schema.SurvivorView])
def create(body: schema.Create, request: Request, user: Survivor, db: DB):
    if not body.consent.granted:
        raise AppError(422, "CONSENT_REQUIRED", "Consent is required to submit a consultation.")
    if body.consent.share_contact and not body.contact:
        raise AppError(422, "CONTACT_REQUIRED", "Provide contact details before sharing contact.")
    row_id = new_id("con")
    now = utcnow()
    row = Consultation(
        id=row_id, survivor_id=user.id, category=body.category, status="submitted",
        description=_encrypt(request, row_id, "description", body.description),
        contact=_encrypt(request, row_id, "contact", body.contact) if body.contact else None,
        created_at=now, updated_at=now, **_consent_values(body.consent),
    )
    db.add(row)
    db.flush()
    audit.record(db, user.id, "consultation.submitted", row.id, body.consent.model_dump())
    db.commit()
    return {"data": _survivor_view(request, db, row)}


@router.get(f"{OWN}/mine", response_model=schema.Data[schema.Page[schema.SurvivorSummary]])
def mine(user: Survivor, db: DB, status: schema.Status | None = None, limit: Limit = 25, offset: Offset = 0):
    return {"data": _paginate(db, _queue(_owned(user), status), limit, offset, _survivor_summary)}


@router.get(f"{OWN}/{{consultation_id}}", response_model=schema.Data[schema.SurvivorView])
def survivor_detail(consultation_id: str, request: Request, user: Survivor, db: DB):
    return {"data": _survivor_view(request, db, _find(db, _owned(user), consultation_id))}


@router.patch(f"{OWN}/{{consultation_id}}/cancel", response_model=schema.Data[schema.SurvivorSummary])
def cancel(consultation_id: str, body: schema.Version, user: Survivor, db: DB):
    row = _find(db, _owned(user), consultation_id)
    _require_version(row, body.version)
    if row.status in TERMINAL:
        raise _transition_error()
    _change(db, row, user, body.version, "cancelled", status="cancelled",
            **_consent_values(schema.Consent(granted=False)))
    return {"data": _survivor_summary(row)}


@router.patch(f"{OWN}/{{consultation_id}}/consent", response_model=schema.Data[schema.SurvivorSummary])
def update_consent(consultation_id: str, body: schema.SetConsent, user: Survivor, db: DB):
    row = _find(db, _owned(user), consultation_id)
    _require_version(row, body.version)
    if row.status == "cancelled" or (row.status == "completed" and body.consent.granted):
        raise _transition_error()
    if body.consent.share_contact and not row.contact:
        raise AppError(422, "CONTACT_REQUIRED", "Provide contact details before sharing contact.")
    _change(db, row, user, body.version, "consent_updated" if body.consent.granted else "consent_withdrawn",
            **_consent_values(body.consent))
    return {"data": _survivor_summary(row)}


@router.get(PRO, response_model=schema.Data[schema.Page[schema.Workflow]])
def professional_list(user: Professional, db: DB, status: schema.Status | None = None,
                      limit: Limit = 25, offset: Offset = 0):
    return {"data": _paginate(db, _queue(_assigned(user), status), limit, offset, _workflow)}


@router.get(f"{PRO}/{{consultation_id}}", response_model=schema.Data[schema.ProfessionalView])
def professional_detail(consultation_id: str, request: Request, user: Professional, db: DB):
    return {"data": _professional_view(request, db, _find(db, _assigned(user), consultation_id))}


def _professional_write(db: Session, user: User, consultation_id: str, version: int) -> Consultation:
    if not _lock_professional(db, user.id, user.role):
        raise AppError(404, "NOT_FOUND", "Consultation not found.")
    row = _find(db, _assigned(user), consultation_id)
    _require_version(row, version)
    return row


@router.patch(f"{PRO}/{{consultation_id}}/status", response_model=schema.Data[schema.Workflow])
def update_status(consultation_id: str, body: schema.SetStatus, user: Professional, db: DB):
    row = _professional_write(db, user, consultation_id, body.version)
    if body.status not in TRANSITIONS.get(row.status, ()):
        raise _transition_error()
    _change(db, row, user, body.version, "status_updated", status=body.status)
    return {"data": _workflow(row)}


def _note_view(request: Request, note: ConsultationNote) -> dict:
    return {"id": note.id, "created_at": iso(note.created_at),
            "body": _decrypt(request, note.id, "note", note.body)}


@router.get(f"{PRO}/{{consultation_id}}/notes", response_model=schema.Data[schema.Page[schema.NoteView]])
def list_notes(consultation_id: str, request: Request, user: Professional, db: DB,
               limit: Limit = 25, offset: Offset = 0):
    row = _find(db, _assigned(user), consultation_id)
    query = select(ConsultationNote).where(
        ConsultationNote.consultation_id == row.id, ConsultationNote.author_id == user.id,
        ConsultationNote.assignment_generation == row.assignment_generation,
    ).order_by(ConsultationNote.created_at.desc(), ConsultationNote.id.desc())
    return {"data": _paginate(db, query, limit, offset, lambda note: _note_view(request, note))}


@router.post(f"{PRO}/{{consultation_id}}/notes", status_code=201, response_model=schema.Data[schema.NoteView])
def create_note(consultation_id: str, body: schema.NoteInput, request: Request, user: Professional, db: DB):
    row = _professional_write(db, user, consultation_id, body.version)
    if row.status not in NOTE_WRITABLE:
        raise _transition_error()
    # Serialize note writes against withdrawal, cancellation and reassignment.
    _write(db, row, body.version, version=Consultation.version)
    note_id = new_id("not")
    note = ConsultationNote(
        id=note_id, consultation_id=row.id, author_id=user.id, assignment_generation=row.assignment_generation,
        body=_encrypt(request, note_id, "note", body.body), created_at=utcnow(),
    )
    db.add(note)
    audit.record(db, user.id, "consultation.note_created", row.id)
    db.commit()
    return {"data": _note_view(request, note)}


def _profile(db: Session, user: User):
    profile = db.get(ConsultationProfile, user.id)
    return {"professional_id": user.id, "category": user.role, "active": bool(profile and profile.active)}


@router.get(PROFILE, response_model=schema.Data[schema.ProfileView])
def get_profile(user: Professional, db: DB):
    return {"data": _profile(db, user)}


@router.patch(PROFILE, response_model=schema.Data[schema.ProfileView])
def update_profile(body: schema.ProfileInput, user: Professional, db: DB):
    if not _lock_professional(db, user.id, user.role, must_be_active=False):
        raise AppError(403, "PROFESSIONAL_REQUIRED", "A verified consultation professional account is required.")
    profile = db.get(ConsultationProfile, user.id)
    if profile is None:
        db.add(ConsultationProfile(user_id=user.id, active=body.active))
    else:
        profile.active = body.active
    audit.record(db, user.id, "consultation.profile_updated", user.id, {"active": body.active})
    db.commit()
    return {"data": _profile(db, user)}


@router.get(ADMIN, response_model=schema.Data[schema.Page[schema.AdminView]])
def admin_list(_: Admin, db: DB, status: schema.Status | None = None, category: schema.Category | None = None,
               assignment: Literal["assigned", "unassigned"] | None = None, limit: Limit = 25, offset: Offset = 0):
    query = select(Consultation)
    if assignment == "assigned":
        query = query.where(Consultation.professional_id.is_not(None))
    elif assignment == "unassigned":
        query = query.where(Consultation.professional_id.is_(None))
    return {"data": _paginate(db, _queue(query, status, category), limit, offset, _admin_view)}


@router.get(f"{ADMIN}/{{consultation_id}}", response_model=schema.Data[schema.AdminDetail])
def admin_detail(consultation_id: str, _: Admin, db: DB,
                 professional_limit: Limit = 25, professional_offset: Offset = 0):
    row = _find(db, select(Consultation), consultation_id)
    eligible = _eligible_users(row.category).where(User.id != row.survivor_id)
    if row.professional_id is not None:
        eligible = eligible.where(User.id != row.professional_id)
    page = _paginate(db, eligible.order_by(User.alias, User.id), professional_limit, professional_offset,
                     lambda user: {"id": user.id, "alias": user.alias})
    return {"data": {**_admin_view(row), "eligible_professionals": page}}


def _assign(db: Session, user: User, consultation_id: str, body: schema.Assign, *, reassign: bool):
    row = _find(db, select(Consultation), consultation_id)
    _require_version(row, body.version)
    if row.status not in (REASSIGNABLE if reassign else ("submitted",)):
        raise _transition_error()
    if not reassign and not row.consent_granted:
        raise AppError(409, "CONSENT_REQUIRED", "Current consent is required for initial assignment.")
    if body.professional_id in (row.survivor_id, row.professional_id) or not _lock_professional(
        db, body.professional_id, row.category,
    ):
        raise AppError(409, "PROFESSIONAL_INELIGIBLE", "Choose an active professional verified for this category.")
    consent = _consent_values(schema.Consent(granted=False)) if reassign else {}
    _change(db, row, user, body.version, "reassigned" if reassign else "assigned", status="assigned",
            professional_id=body.professional_id, assignment_generation=row.assignment_generation + 1, **consent)
    return {"data": _admin_view(row)}


@router.post(f"{ADMIN}/{{consultation_id}}/assign", response_model=schema.Data[schema.AdminView])
def assign(consultation_id: str, body: schema.Assign, ctx: Admin, db: DB):
    return _assign(db, ctx.user, consultation_id, body, reassign=False)


@router.patch(f"{ADMIN}/{{consultation_id}}/reassign", response_model=schema.Data[schema.AdminView])
def reassign_consultation(consultation_id: str, body: schema.Assign, ctx: Admin, db: DB):
    return _assign(db, ctx.user, consultation_id, body, reassign=True)
