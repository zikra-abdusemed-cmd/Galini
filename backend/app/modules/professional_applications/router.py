from typing import Annotated, Literal

from fastapi import APIRouter, BackgroundTasks, Depends, Query, Request
from pydantic import BaseModel, ConfigDict, StringConstraints
from sqlalchemy import delete, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.auth import AuthContext, AuthSession, User, require_admin, require_session_csrf, require_unlocked
from app.core.database import get_db, iso, utcnow
from app.core.private_text import decrypt_private_text, encrypt_private_text
from app.core.security import new_id
from app.modules.professional_applications.models import ProfessionalApplication as Application
from app.shared import audit
from app.shared.errors import AppError

router = APIRouter(tags=["professional applications"], dependencies=[Depends(require_session_csrf)])
OWN = "/professional-applications"
ADMIN = "/admin/professional-applications"
Role = Literal["lawyer", "psychologist", "counselor"]
Status = Literal["pending", "approved", "rejected", "withdrawn"]
PrivateText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=4000)]


class Submission(BaseModel):
    model_config = ConfigDict(extra="forbid")
    requested_role: Role
    credential_summary: PrivateText


class Approval(BaseModel):
    model_config = ConfigDict(extra="forbid")
    credentials_verified: Literal[True]
    reason: PrivateText | None = None


class Rejection(BaseModel):
    model_config = ConfigDict(extra="forbid")
    reason: PrivateText


def _account(ctx: AuthContext = Depends(require_unlocked)) -> AuthContext:
    if ctx.user.is_demo:
        raise AppError(403, "FORBIDDEN", "Professional applications require a personal account.")
    return ctx


def _summary(row: Application) -> dict:
    return {
        "id": row.id, "requested_role": row.requested_role, "status": row.status,
        "created_at": iso(row.created_at), "resolved_at": iso(row.resolved_at),
    }


def _latest(db: Session, user_id: str) -> Application | None:
    return db.scalar(select(Application).where(Application.user_id == user_id)
                     .order_by(Application.created_at.desc(), Application.id.desc()).limit(1))


def _find(db: Session, application_id: str) -> Application:
    row = db.get(Application, application_id)
    if row is None:
        raise AppError(404, "NOT_FOUND", "Professional application not found.")
    return row


def _eligible_account(user_id: str):
    return update(User).where(User.id == user_id, User.role == "survivor", User.is_demo.is_(False))


def _resolve(db: Session, row: Application, status: Status, **values) -> None:
    changed = db.execute(update(Application).where(Application.id == row.id, Application.status == "pending")
                         .values(status=status, resolved_at=utcnow(), **values))
    if changed.rowcount != 1:
        raise AppError(409, "APPLICATION_RESOLVED", "This application is no longer pending.")
    db.refresh(row)


def _encrypt(request: Request, row_id: str, field: str, value: str) -> str:
    return encrypt_private_text(value, key=request.app.state.settings.chat_key,
                                context=f"professional-application:{row_id}:{field}")


def _decrypt(request: Request, row_id: str, field: str, value: str) -> str:
    return decrypt_private_text(value, key=request.app.state.settings.chat_key,
                                context=f"professional-application:{row_id}:{field}")


@router.post(OWN, status_code=201)
def submit(body: Submission, request: Request, ctx: AuthContext = Depends(_account), db: Session = Depends(get_db)):
    # Serialize account eligibility with approval before attempting the unique pending insert.
    locked = db.execute(_eligible_account(ctx.user.id).values(role=User.role))
    if locked.rowcount != 1:
        raise AppError(403, "FORBIDDEN", "Only survivor accounts can submit a professional application.")
    row_id = new_id("app")
    row = Application(
        id=row_id, user_id=ctx.user.id, requested_role=body.requested_role, status="pending", created_at=utcnow(),
        credential_summary=_encrypt(request, row_id, "credentials", body.credential_summary),
    )
    db.add(row)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        pending = db.scalar(select(Application.id).where(Application.user_id == ctx.user.id,
                                                         Application.status == "pending").limit(1))
        if pending:
            raise AppError(409, "APPLICATION_PENDING", "An application is already pending.") from None
        raise
    audit.record(db, ctx.user.id, "professional_application.submitted", row.id)
    db.commit()
    return {"data": _summary(row)}


@router.get(f"{OWN}/me")
def personal_status(ctx: AuthContext = Depends(_account), db: Session = Depends(get_db)):
    row = _latest(db, ctx.user.id)
    return {"data": _summary(row) if row else None}


@router.delete(f"{OWN}/me")
def withdraw(ctx: AuthContext = Depends(_account), db: Session = Depends(get_db)):
    row = _latest(db, ctx.user.id)
    if row is None:
        return {"data": None}
    _resolve(db, row, "withdrawn")
    audit.record(db, ctx.user.id, "professional_application.withdrawn", row.id)
    db.commit()
    return {"data": _summary(row)}


@router.get(ADMIN)
def list_applications(
    status: Status | None = None, limit: int = Query(25, ge=1, le=100), offset: int = Query(0, ge=0),
    _: AuthContext = Depends(require_admin), db: Session = Depends(get_db),
):
    query = select(Application)
    if status:
        query = query.where(Application.status == status)
    rows = db.scalars(query.order_by(Application.created_at.desc(), Application.id.desc())
                      .offset(offset).limit(limit + 1)).all()
    return {"data": {"items": [_summary(row) for row in rows[:limit]], "has_more": len(rows) > limit}}


@router.get(f"{ADMIN}/{{application_id}}")
def detail(application_id: str, request: Request, _: AuthContext = Depends(require_admin),
           db: Session = Depends(get_db)):
    row = _find(db, application_id)
    user = db.get(User, row.user_id)
    return {"data": {
        **_summary(row), "applicant": {"id": row.user_id, "alias": user.alias, "email": user.email} if user else None,
        "credential_summary": _decrypt(request, row.id, "credentials", row.credential_summary),
        "review_reason": _decrypt(request, row.id, "reason", row.review_reason) if row.review_reason else None,
    }}


def _decide(db: Session, ctx: AuthContext, request: Request, application_id: str,
            status: Literal["approved", "rejected"], reason: str | None) -> tuple[dict, list[str]]:
    row = _find(db, application_id)
    if row.user_id == ctx.user.id:
        raise AppError(403, "FORBIDDEN", "You cannot review your own application.")
    if row.status != "pending":
        raise AppError(409, "APPLICATION_RESOLVED", "This application is no longer pending.")

    session_keys = []
    if status == "approved":
        changed = db.execute(_eligible_account(row.user_id)
                             .values(role=row.requested_role, verified_professional_role=row.requested_role))
        if changed.rowcount != 1:
            raise AppError(409, "APPLICANT_INELIGIBLE", "The applicant is no longer eligible for approval.")
        session_keys = list(db.scalars(select(AuthSession.token_hash).where(AuthSession.user_id == row.user_id)))
        db.execute(delete(AuthSession).where(AuthSession.user_id == row.user_id))

    encrypted_reason = _encrypt(request, row.id, "reason", reason) if reason else None
    _resolve(db, row, status, reviewer_id=ctx.user.id, review_reason=encrypted_reason)
    audit.record(db, ctx.user.id, f"professional_application.{status}", row.id)
    db.commit()
    return {"data": _summary(row)}, session_keys


@router.post(f"{ADMIN}/{{application_id}}/approve")
def approve(application_id: str, body: Approval, request: Request, tasks: BackgroundTasks,
            ctx: AuthContext = Depends(require_admin), db: Session = Depends(get_db)):
    result, session_keys = _decide(db, ctx, request, application_id, "approved", body.reason)
    for key in session_keys:
        tasks.add_task(request.app.state.hub.close_session, key, 4401)
    return result


@router.post(f"{ADMIN}/{{application_id}}/reject")
def reject(application_id: str, body: Rejection, request: Request,
           ctx: AuthContext = Depends(require_admin), db: Session = Depends(get_db)):
    result, _ = _decide(db, ctx, request, application_id, "rejected", body.reason)
    return result
