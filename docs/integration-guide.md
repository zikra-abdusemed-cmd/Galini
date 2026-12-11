# Integration guide

Base URL: `/api/v1`  
Envelope: `{ "data": ... }` on success, `{ "error": { "code", "message", "request_id" } }` on failure.  
Timestamps: ISO 8601 UTC.  
Auth: HttpOnly session cookie `galini_session`. State-changing requests must send `X-CSRF-Token` matching cookie `galini_csrf`.

## Endpoints

| Module | Method | Path |
| --- | --- | --- |
| Auth | POST | `/auth/register` `/auth/login` `/auth/logout` `/auth/reauthenticate` |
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

## Role-based dashboard Phase 1 API permissions

| Account or visitor | Support access |
| --- | --- |
| Guest | Public provider directory, emergency contacts, general safety and stateless Guidance |
| Survivor | Public data, consented consultation submission, and chat with a selected verified professional |
| Lawyer, psychologist, counselor, legacy therapist | Public data and chat in assigned conversations while verified for the current role |
| Admin | Public data and existing provider-directory administration from an unlocked non-demo session. Writes require CSRF and create audit events. |

Private Vault records and saved Guidance remain owner-scoped, including evidence notes. Chat message access requires current participant authorization on HTTP and live delivery. A survivor block ends the professional's access. Consultation submission uses the authenticated survivor as owner, rejects client-supplied ownership fields, and follows the directory's existing listing eligibility and encrypted storage rules. Consultations stay in Galini. The directory's verification status concerns the listing, and professional credentials concern the individual chat account.

Registration provisions the `survivor` role. Operations provisions privileged roles and records reviewed chat credentials. For each role change, clear `users.verified_professional_role` in the same transaction. After credential review, set it to the current professional role. Clear it to revoke access. Legacy therapists continue under `therapist`. A psychologist credential requires a separate review. Email confirmation cannot grant chat credentials. Existing passwordless, email-linked professional accounts need credential review after migration because their legacy verification flag may record email confirmation.

## Frontend routes

`/`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/home`, `/assistant`, `/guidance`, `/support`, `/support-directory`, `/emergency`, `/evidence`, `/safety-plan`, `/privacy`

Public Phase 1 routes are `/` (landing), `/guidance` (guest Guidance), and `/safety` (general instructions). The landing links to `/#find-support` and `/#emergency-help` for availability information until verified data is integrated. Account recovery and sign-in pages are public. `/home`, `/assistant`, `/evidence`, `/support` (including chat), `/safety-plan`, and `/privacy` retain their private access controls.

## Guest API (Phase 1)

| Method | Path relative to `/api/v1` | Contract |
| --- | --- | --- |
| GET | `/public/assistant/scenarios` | Scenario and disclaimer payload with four locale variants and review status by locale |
| POST | `/public/assistant/answer` | JSON `{content, scenario_id?, lang?}`. Trimmed content is 1–4,000 characters. Returns the engine's structured answer, sources, disclaimers, and actual content language without session or message IDs |
| GET | `/public/safety-plan` | General instruction groups with four-language titles and items containing `id`, `title`, `why`, and `caution`, plus review status by locale |

Public handlers use the shared response envelope and `Cache-Control: no-store`. They do not resolve accounts, set cookies, or use the database. Guest answers process text in memory, independently of previous questions. The UI calls public APIs with credentials omitted. Authenticated Guidance and Safety Plan progress retain their private contracts. Member 2's persisted-text changes should stay on the account paths.

## Locale contract (Phase 3)

- The shared interface preference accepts `en`, `am`, `om`, and `ti`. The browser restores a valid `galini.lang` preference, then tries the primary browser locale, then English. The selected code is set on `<html lang>`. Language names and localized Guidance and Safety Plan content carry language tags. The draft interface and sensitive-content translations require qualified linguistic review.
- The first-party `galini_lang` cookie carries only the selected locale so middleware can localize a fail-closed HTTP 503 before the app loads. The browser still uses `galini.lang` for its preference. A request with only the language cookie redirects to sign-in on private routes. Session verification still uses `galini_session` through the existing backend.
- Guest and authenticated Guidance accept the same four lowercase request codes, default to English, and reject unknown codes with 422. `data.requested_lang` is the requested locale and `data.lang` is the actual curated content language. Incomplete translated corpora produce a complete English answer with `lang: "en"`. The UI labels the fallback. Scenario catalogs add `title_om`, `title_ti`, `disclaimer_om`, and `disclaimer_ti` alongside existing fields. New answers carry `translation_review: "review_required"` when the returned locale is a draft and `null` when no such flag is recorded. Saved conversation and Telegram contracts remain compatible.
- Public and personal Safety Plan strings contain `en`, `am`, `om`, and `ti`. Both return a locale map under `translation_review`. Amharic, Afaan Oromo, and Tigrinya safety translations currently require review. The frontend uses a labeled English checklist when the requested locale is incomplete. Checklist identifiers and private progress behavior are unchanged. The separate consent-based chat translation API still accepts English and Amharic targets only.
- Provider and emergency contracts report item language and verification provenance. The interface preference carries no user identity or incident data.

## Assumptions

- Local demo uses SQLite and a generated Fernet key in `backend/data/.evidence_key` if `EVIDENCE_ENCRYPTION_KEY` is empty.
- The public directory excludes demo providers and publishes per-listing source/status metadata. Unconfirmed phone and email details are withheld. Provider management requires an administrator role; see `docs/security-and-privacy.md`.
- Assistant retrieval is keyword matching against `backend/app/modules/assistant/knowledge/sources.json` (no third-party LLM).
