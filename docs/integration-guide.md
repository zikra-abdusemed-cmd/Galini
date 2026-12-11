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

## Role-based dashboards Phase 2 professional applications

Ordinary registration still creates a survivor account. A signed-in, unlocked, non-demo survivor can request `lawyer`, `psychologist`, or `counselor` status at `/professional-application`. Non-demo accounts can check their own latest application on that page after approval. Legacy therapists keep their Phase 1 role and credentials.

| Method | Path relative to `/api/v1` | Contract |
| --- | --- | --- |
| POST | `/professional-applications` | Accepts `{requested_role, credential_summary}`. Returns 201 and a pending application summary. Only one pending application per account. |
| GET | `/professional-applications/me` | Returns the latest own summary or `{"data": null}`. |
| DELETE | `/professional-applications/me` | Withdraws the latest own pending application and returns its summary. Returns null when there is no application and 409 when the latest application is resolved. |
| GET | `/admin/professional-applications` | Returns `{items, has_more}`. Filter by optional `status`, paginate with `limit` and `offset`. |
| GET | `/admin/professional-applications/{id}` | Returns one application, its applicant identity, credential summary, and private review reason. |
| POST | `/admin/professional-applications/{id}/approve` | Requires `{credentials_verified: true, reason?}` after independent credential review. |
| POST | `/admin/professional-applications/{id}/reject` | Requires `{reason}`. The reason stays private to reviewers. Rejected and withdrawn applicants can reapply while eligible. |

Admin routes and the review page at `/admin/professional-applications` require a non-demo administrator. API requests require an unlocked session; writes require the session CSRF token. Decisions return summaries with the ID, requested role, status, and UTC timestamps. Duplicate submissions and conflicting decisions return 409. Reviewers cannot decide their own applications. The workflow records human credential verification and performs no registry lookup or document submission.

Approval changes the applicant's role, role-specific verification, application state, audit event and session revocations in one transaction. The applicant signs in again to use professional access. Existing WebSockets in the approving process close after commit and chat continues checking session validity on inbound and outbound traffic. Ownership of existing records stays with the original account. The credential summary and review reason use row- and field-bound encryption with `GALINI_CHAT_KEY`. List responses and audit events omit them. Set an operational retention policy for application history and keep the key available for existing records.

## Role-based dashboards Phase 3 consultation workflow

All paths below are relative to `/api/v1`. Every endpoint requires an unlocked Galini session. Mutations require the session-bound CSRF header; use `X-CSRF-Token` with the `galini_csrf` cookie value. Responses are `Cache-Control: no-store`. Directory requests still use `POST /consultation-requests`; they remain separate from the in-app workflow because their original consent did not authorize sharing with an assigned professional. No request sends information outside Galini.

### Routes and request bodies

| Role | Method and path | JSON body | Success |
| --- | --- | --- | --- |
| Survivor | `POST /consultations` | `{"category":"lawyer","description":"Fictional request","contact":null,"consent":{"granted":true}}` | 201 survivor detail |
| Survivor | `GET /consultations/mine` | None | 200 page of survivor summaries |
| Survivor | `GET /consultations/{id}` | None | 200 survivor detail |
| Survivor | `PATCH /consultations/{id}/cancel` | `{"version":1}` | 200 survivor summary |
| Survivor | `PATCH /consultations/{id}/consent` | `{"version":2,"consent":{"granted":true,"share_description":true,"share_contact":false,"share_identity":false}}` | 200 survivor summary |
| Professional | `GET /professional/consultations` | None | 200 page of workflow summaries |
| Professional | `GET /professional/consultations/{id}` | None | 200 professional detail |
| Professional | `PATCH /professional/consultations/{id}/status` | `{"version":3,"status":"accepted"}` | 200 workflow summary |
| Professional | `GET /professional/consultations/{id}/notes` | None | 200 page of notes |
| Professional | `POST /professional/consultations/{id}/notes` | `{"version":4,"body":"Fictional private note"}` | 201 note |
| Professional | `GET /professional/profile` | None | 200 professional profile |
| Professional | `PATCH /professional/profile` | `{"active":true}` | 200 professional profile |
| Admin | `GET /admin/consultations` | None | 200 page of admin summaries |
| Admin | `GET /admin/consultations/{id}` | None | 200 admin detail |
| Admin | `POST /admin/consultations/{id}/assign` | `{"version":1,"professional_id":"usr_example"}` | 200 admin summary |
| Admin | `PATCH /admin/consultations/{id}/reassign` | `{"version":4,"professional_id":"usr_other"}` | 200 admin summary |

Categories are `lawyer`, `psychologist`, and `counselor`. Verified legacy therapists retain their chat role. Consultation professionals must hold the matching verified credential, be non-demo, and opt in using their profile. Profiles default to inactive; `active` is the only writable field. Turning it off blocks new assignments and existing workflow access while inactive. An administrator can reassign those cases. An applicant's professional identity is never a writable profile field.

`description` and note `body` are trimmed text of 1–4,000 characters. `contact` is optional and defaults to null; when present it is 1–320 trimmed characters. `granted` is required. The three optional sharing booleans default to false. Scope updates replace all three values. To withdraw, submit `{"version":4,"consent":{"granted":false}}`. Withdrawal blocks professional reads, status changes, and notes immediately for requests authorized after the change. All bodies reject unknown fields.

### Exact response shapes

Each single result is wrapped as `{"data": <result>}`. Every page is wrapped as `{"data":{"items":[<result>],"has_more":false}}`. The keys below are always present in their respective shape. Fields marked as additions are merged at the same object level as the base. IDs are opaque and times are UTC ISO 8601.

**Workflow summary**

```json
{"id":"con_example","category":"lawyer","status":"assigned","version":2,"created_at":"2026-12-11T10:00:00Z","updated_at":"2026-12-11T10:01:00Z"}
```

**Survivor summary** adds the following to the workflow summary. **Survivor detail** also adds `"description":"Fictional request"`, `"contact":null` and `"professional_alias":"Fictional professional"` to the survivor summary. The alias is null before assignment. The owner sees their own content and can identify the assigned professional before consenting.

```json
{"professional_id":"usr_example","consent":{"granted":true,"share_description":false,"share_contact":false,"share_identity":false,"updated_at":"2026-12-11T10:00:00Z"}}
```

**Professional detail** adds the following to the workflow summary. Each sensitive field is null unless its own scope permits disclosure. Identity sharing reveals only the account alias. The server never includes survivor user IDs, email addresses, evidence, or chat history as identity fields.

```json
{"description":null,"contact":null,"survivor_alias":null,"consent":{"granted":true,"share_description":false,"share_contact":false,"share_identity":false,"updated_at":"2026-12-11T10:00:00Z"}}
```

**Admin summary** adds the following to the workflow summary. In both admin and survivor summaries `professional_id` is null before first assignment. **Admin detail** also adds `"eligible_professionals":{"items":[{"id":"usr_other","alias":"Fictional professional"}],"has_more":false}`. Admins receive workflow metadata and eligible staff choices only.

```json
{"professional_id":"usr_example","consent_granted":true,"consent_updated_at":"2026-12-11T10:00:00Z"}
```

**Note** and **professional profile**, respectively:

```json
{"id":"not_example","body":"Fictional private note","created_at":"2026-12-11T10:02:00Z"}
```

```json
{"professional_id":"usr_example","category":"lawyer","active":true}
```

All list routes accept `limit` (default 25, range 1–100) and `offset` (default 0, nonnegative). Consultation and note lists sort newest first, breaking ties by descending ID. Consultation lists accept optional `status`; the admin list also accepts optional `category`. Admin detail paginates staff independently using `professional_limit` and `professional_offset`, with the same defaults and bounds. Staff choices sort by alias then ID, and exclude the survivor and current assignee.

### Transitions, access, and errors

| Actor and action | Allowed transition |
| --- | --- |
| Survivor creates with explicit consent | New → `submitted` |
| Administrator assigns an eligible professional with current consent | `submitted` → `assigned` |
| Assigned professional | `assigned` → `accepted`, `declined`, or `reassignment_required` |
| Assigned professional | `accepted` → `in_progress` or `reassignment_required` |
| Assigned professional | `in_progress` → `completed` or `reassignment_required` |
| Administrator reassigns to a different eligible professional | `assigned`, `accepted`, `in_progress`, `declined`, or `reassignment_required` → `assigned`; clears consent and scopes |
| Survivor cancels | Any state except `completed` or `cancelled` → `cancelled`; clears consent and scopes |

Only an active, verified, current assignee with current consent can read an `assigned`, `accepted`, `in_progress`, or `completed` consultation. Following reassignment, the new professional must wait for fresh consent; the previous professional loses access. Notes are scoped to their author and the current assignment. Even a returning professional cannot see notes from a previous assignment. Notes can be written while `accepted` or `in_progress`. Consent withdrawal does not change workflow status. A completed consultation allows withdrawal only; a cancelled consultation allows no consent change. Scheduling is deferred.

Pass the last observed integer `version` on each workflow mutation and note creation. Workflow mutations increment it; note creation checks it without incrementing it. Refresh after a conflict and review the current state before retrying. Note creation does not deduplicate requests.

Errors use `{"error":{"code":"VERSION_CONFLICT","message":"The consultation has changed. Refresh and try again.","request_id":"example"}}`. The code is stable; the message is display text.

| HTTP | Codes |
| --- | --- |
| 401 | `UNAUTHENTICATED` |
| 403 | `CSRF_REJECTED`, `SURVIVOR_REQUIRED`, `PROFESSIONAL_REQUIRED`, `ADMIN_REQUIRED` |
| 404 | `NOT_FOUND` for missing, unowned, unassigned, or otherwise inaccessible consultation |
| 409 | `VERSION_CONFLICT`, `INVALID_TRANSITION`, `PROFESSIONAL_INELIGIBLE`, `CONSENT_REQUIRED` for initial assignment after withdrawal |
| 422 | `VALIDATION_ERROR`, `CONSENT_REQUIRED` for submission without consent, `CONTACT_REQUIRED` |
| 423 | `SESSION_LOCKED` |
| 500 | `INTERNAL_ERROR`, including unreadable encrypted content |

## Role-based dashboards Phase 4 administration

The administrator workspace starts at `/admin`, with separate pages for users, professional applications, consultations, provider listings, and administrative activity. The frontend route guard and all supporting APIs require an unlocked, non-demo administrator account. State-changing requests use the session-bound CSRF token.

| Method and path relative to `/api/v1` | Contract |
| --- | --- |
| GET `/admin/overview` | Returns `users_by_role` and `providers_by_verification` count maps, numeric `pending_professional_applications` and `approved_professionals`, `consultations` rows with `{category,status,count}`, and up to six `recent_activity` entries. Counts come from the database. Approved professionals are non-demo accounts whose professional credential matches their current role. Provider counts exclude demo listings; direct verification is distinct from source checking. |
| GET `/admin/users` | Returns `{items,has_more}`. Items contain `{id,alias,role,is_demo,verified,created_at,session_status}`. Filters are `q` (alias substring or exact ID, max 80 characters), `role`, and `session_status` (`active`, `locked`, or `signed_out`). Sort is newest account first, then highest ID. An unexpired unlocked session takes precedence over locked sessions. |
| GET `/admin/activity` | Returns `{items,has_more}`. Each item contains exactly `{id,at,action}`, newest audit event first. Allowlisted actions are professional application approval/rejection, consultation assignment/reassignment, and provider creation/update. The API leaves out actor and resource identifiers, free text, stored metadata and hashes. |
| GET `/admin/consultations` | Phase 3 filters also accept `assignment=assigned` or `assignment=unassigned` based on the presence of an assignee. The lifecycle status filter remains independent. |

User and activity lists default to `limit=25` and `offset=0`. Limits run from 1 to 100. User administration is a read-only account directory; session status is not an account suspension state. Administrative grants stay operationally provisioned, while professional promotion follows Phase 2 approval. The dashboard offers no direct mutations of roles, credentials, or user accounts.

The dashboard reuses Phase 2 credential review, Phase 3 metadata-only consultations and assignment controls, and provider listing APIs. Provider create/edit uses the existing directory write contracts and source-verification rules; demo listings stay outside this workflow.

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
- Public and personal Safety Plan strings contain `en`, `am`, `om`, and `ti`. Both return a locale map under `translation_review`. Amharic, Afaan Oromo, and Tigrinya safety translations currently require review. The frontend uses a labeled English checklist when the requested locale is incomplete. Checklist identifiers and private progress behavior are unchanged. The separate consent-based chat translation API accepts English, Amharic, Afaan Oromo, and Tigrinya targets; see `docs/ai-chat-translation.md`.
- Provider and emergency contracts report item language and verification provenance. The interface preference carries no user identity or incident data.

## Assumptions

- Local demo uses SQLite and a generated Fernet key in `backend/data/.evidence_key` if `EVIDENCE_ENCRYPTION_KEY` is empty.
- The public directory excludes demo providers and publishes per-listing source/status metadata. Unconfirmed phone and email details are withheld. Provider management requires an administrator role; see `docs/security-and-privacy.md`.
- Assistant retrieval is keyword matching against `backend/app/modules/assistant/knowledge/sources.json` (no third-party LLM).
