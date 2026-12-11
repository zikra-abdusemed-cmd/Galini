from datetime import timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session

from app.core.auth import AuthSession, require_admin
from app.core.database import get_db, iso, utcnow
from app.core.models import Provider, User
from app.core.roles import PRO_ROLES
from app.modules.professional_applications.models import ProfessionalApplication
from app.modules.support.consultation_models import Consultation
from app.shared.audit import AuditEvent

router = APIRouter(prefix="/admin", tags=["admin dashboard"], dependencies=[Depends(require_admin)])
DB = Annotated[Session, Depends(get_db)]
Limit = Annotated[int, Query(ge=1, le=100)]
Offset = Annotated[int, Query(ge=0)]
Role = Literal["admin", "survivor", "lawyer", "psychologist", "counselor", "therapist"]
SessionState = Literal["active", "locked", "signed_out"]
ADMIN_ACTIONS = (
    "professional_application.approved", "professional_application.rejected",
    "consultation.assigned", "consultation.reassigned", "support.provider_added", "support.provider_updated",
)


def _activity(db: Session, limit: int, offset: int = 0) -> dict:
    rows = db.execute(
        select(AuditEvent.seq, AuditEvent.ts, AuditEvent.action)
        .where(AuditEvent.action.in_(ADMIN_ACTIONS)).order_by(AuditEvent.seq.desc())
        .offset(offset).limit(limit + 1)
    ).all()
    return {
        "items": [{"id": row.seq, "at": iso(row.ts), "action": row.action} for row in rows[:limit]],
        "has_more": len(rows) > limit,
    }


@router.get("/overview")
def overview(db: DB):
    users = dict(db.execute(select(User.role, func.count()).group_by(User.role)).all())
    providers = dict(db.execute(select(Provider.verification_status, func.count())
                               .where(Provider.demonstration.is_(False)).group_by(Provider.verification_status)).all())
    pending = db.scalar(select(func.count()).select_from(ProfessionalApplication)
                        .where(ProfessionalApplication.status == "pending"))
    approved = db.scalar(select(func.count()).select_from(User).where(
        User.is_demo.is_(False), User.role.in_(PRO_ROLES), User.verified_professional_role == User.role,
    ))
    consultations = db.execute(select(Consultation.category, Consultation.status, func.count())
                               .group_by(Consultation.category, Consultation.status)
                               .order_by(Consultation.category, Consultation.status)).all()
    return {"data": {
        "users_by_role": users,
        "pending_professional_applications": pending,
        "approved_professionals": approved,
        "consultations": [{"category": category, "status": status, "count": count}
                          for category, status, count in consultations],
        "providers_by_verification": providers,
        "recent_activity": _activity(db, 6)["items"],
    }}


@router.get("/activity")
def activity(db: DB, limit: Limit = 25, offset: Offset = 0):
    return {"data": _activity(db, limit, offset)}


@router.get("/users")
def users(request: Request, db: DB, q: Annotated[str, Query(max_length=80)] = "", role: Role | None = None,
          session_status: SessionState | None = None, limit: Limit = 25, offset: Offset = 0):
    settings = request.app.state.settings
    now = utcnow()
    valid_sessions = (
        select(AuthSession.user_id, func.max(case((AuthSession.locked.is_(False), 2), else_=1)).label("state"))
        .where(
            or_(AuthSession.expires_at.is_(None), AuthSession.expires_at >= now),
            AuthSession.last_seen >= now - timedelta(minutes=settings.idle_timeout_minutes),
            AuthSession.created_at >= now - timedelta(hours=settings.absolute_session_hours),
        )
        .group_by(AuthSession.user_id).subquery()
    )
    state = func.coalesce(valid_sessions.c.state, 0)
    if not settings.demo_auth:
        state = case((User.is_demo.is_(True), 0), else_=state)
    query = select(
        User.id, User.alias, User.role, User.is_demo, User.created_at, state.label("session_state"),
        case((User.role.in_(PRO_ROLES), User.verified_professional_role == User.role),
             else_=User.verified).label("verified"),
    ).outerjoin(valid_sessions, valid_sessions.c.user_id == User.id)
    if q.strip():
        query = query.where(or_(User.alias.icontains(q.strip(), autoescape=True), User.id == q.strip()))
    if role is not None:
        query = query.where(User.role == role)
    states = ("signed_out", "locked", "active")
    if session_status is not None:
        query = query.where(state == states.index(session_status))
    rows = db.execute(query.order_by(User.created_at.desc(), User.id.desc()).offset(offset).limit(limit + 1)).all()
    return {"data": {
        "items": [{"id": row.id, "alias": row.alias, "role": row.role, "is_demo": row.is_demo,
                   "verified": bool(row.verified), "created_at": iso(row.created_at),
                   "session_status": states[row.session_state]} for row in rows[:limit]],
        "has_more": len(rows) > limit,
    }}
