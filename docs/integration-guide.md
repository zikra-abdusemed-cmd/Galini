# Integration guide

Base URL: `/api/v1`  
Envelope: `{ "data": ... }` on success, `{ "error": { "code", "message", "request_id" } }` on failure.  
Timestamps: ISO 8601 UTC.  
Auth: HttpOnly session cookie `galini_session`. State-changing requests must send `X-CSRF-Token` matching cookie `galini_csrf`.

## Endpoints

| Module | Method | Path |
| --- | --- | --- |
| Auth | POST | `/auth/register` `/auth/login` `/auth/logout` `/auth/reauthenticate` |
| Auth | POST | `/auth/verify-email` `/auth/resend-verification` (public; pending accounts) |
| Auth | GET | `/auth/me` |
| Assistant | GET | `/assistant/scenarios` (public) |
| Assistant | POST | `/assistant/guidance` (public, does not persist input) |
| Assistant | POST | `/assistant/sessions` |
| Assistant | GET | `/assistant/sessions` `/assistant/sessions/{id}` |
| Assistant | POST | `/assistant/sessions/{id}/messages` |
| Evidence | GET/POST | `/evidence` |
| Evidence | GET | `/evidence/{id}` |
| Evidence | POST | `/evidence/{id}/verify` |
| Evidence | GET | `/evidence/export/manifest` |
| Evidence | DELETE | `/evidence/{id}` |
| Support | GET | `/providers` `/providers/{id}` |
| Support | GET | `/emergency-contacts` |
| Support | POST | `/consultation-requests` |
| Support admin | GET | `/admin/providers` `/admin/providers/review-due` |
| Support admin | POST/PATCH | `/admin/providers` `/admin/providers/{id}` |
| Safety plan | GET | `/safety-plan` |
| Safety plan | PATCH | `/safety-plan/items/{id}` |
| Safety plan | DELETE | `/safety-plan/progress` |
| Privacy | GET | `/privacy/status` |
| Privacy | POST | `/privacy/pin` `/privacy/lock` `/privacy/unlock` |

Provider browse/detail and emergency contacts are public. Authenticated provider consultation requests require explicit consent and are stored encrypted in Galini; they are not delivered to a provider. Frontend calls these paths on the Next.js origin. `next.config.mjs` rewrites `/api/:path*` to FastAPI.

Admin support routes require an authenticated account with role `admin` and a CSRF header. Provision that role only through a trusted operations process; there is no self-service admin UI. Create/update operations write audit events.

## Frontend routes

`/`, `/login`, `/register`, `/verify-email`, `/home`, `/assistant`, `/guidance`, `/support`, `/support-directory`, `/emergency`, `/evidence`, `/safety-plan`, `/privacy`

## Assumptions

- Local demo uses SQLite and a generated Fernet key in `backend/data/.evidence_key` if `EVIDENCE_ENCRYPTION_KEY` is empty.
- The public directory excludes demo providers and publishes per-listing source/status metadata. Unconfirmed phone and email details are withheld. Provider management requires an administrator role; see `docs/security-and-privacy.md`.
- Assistant retrieval is keyword matching against `backend/app/modules/assistant/knowledge/sources.json` (no third-party LLM).
