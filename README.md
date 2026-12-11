# Galini

**Protect. Preserve. Respond.**

Privacy-first digital protection for women experiencing technology-facilitated gender-based violence. Galini is **not** an emergency service, law firm, therapist, or guarantee of legal admissibility.

This repository is the hackathon MVP for the BRUH-Enat *Protecting Women Online* track: one product with five modules sharing a pastel pink / beige / ivory theme, session auth, and `/api/v1` contracts.

## Features

### Public (no account required)

1. **Landing & awareness** (`/`, `/landing`, `/welcome`) — product story, sourced Ethiopian GBV statistics, education collection, survivor-safety campaign, optional financial-independence checklists, and learning resources, in four languages.
2. **Guest Guidance** (`/guidance`) — scenario-based answers from a reviewed knowledge base via stateless public API calls (no account, session, or stored text).
3. **General safety instructions** (`/safety`) — public digital-safety checklist content.
4. **Find Support / Emergency** (`/support-directory`, `/emergency`) — source-backed Ethiopian support organizations and emergency numbers with visible verification status; unconfirmed contact details are withheld.
5. **Account flows** (`/login`, `/register`, `/forgot-password`, `/reset-password`, `/auth/callback`) — email/password auth with optional Supabase Auth delegation, password recovery via SMTP, and session cookies.

### Private (session-checked by middleware + server-side guards)

6. **Home & companion** (`/home`) — survivor dashboard with scenario shortcuts, awareness stats, and role-aware links.
7. **Guidance assistant** (`/assistant`) — private saved Q&A sessions over the same reviewed knowledge engine; conversations encrypted at rest.
8. **Evidence Vault** (`/evidence`) — encrypted uploads, SHA-256 hashing and verification, custody history, retention controls, re-authenticated ZIP/PDF export, deletion, and optional Telegram bot linking/channel.
9. **Find Support (signed-in)** (`/support`) — directory view plus entry to professional chat.
10. **Support chat** (`/support/chat`) — consent-based Telegram-style chat between a survivor and a verified professional: pending/accept/decline flow, live WebSocket messaging, typing indicators, read receipts, disappearing messages, block/delete, and end-to-end encrypted-at-rest bodies.
11. **AI chat translator** — opt-in per-message and draft translation plus automatic incoming-message translation via Google Cloud Translation NMT (en/am/om/ti), with disclosure consent, no persistence, and rate limits. See `docs/ai-chat-translation.md`.
12. **Safety Plan** (`/safety-plan`) — grouped digital-safety checklist (complete / not applicable / reset), shared with the Telegram bot.
13. **Privacy & Security** (`/privacy`) — hashed PIN lock, idle auto-lock, quick exit, and honest limitation notices; locking unmounts protected pages.

### Professional & admin roles

14. **Professional application** (`/professional-application`) — survivors request lawyer/psychologist/counselor status; admins review credentials.
15. **Professional dashboards** (`/lawyer/dashboard`, `/psychologist/dashboard`, `/counsellor/dashboard`) — assigned-consultation workflow: view consented requests, accept/decline/progress, private notes, and availability opt-in.
16. **Admin workspace** (`/admin` + `/admin/users`, `/admin/professional-applications`, `/admin/consultations`, `/admin/providers`, `/admin/activity`) — database-backed overview, user directory, credential review, consultation assignment/reassignment, provider-listing management, and allowlisted audit activity.

Consultation requests stay inside Galini (consent-scoped, encrypted); nothing is sent to providers. See `docs/integration-guide.md` for the full API contract.

## Application routes

| Route | Access | Feature |
| --- | --- | --- |
| `/`, `/landing` | Public | Landing & awareness |
| `/welcome` | Public | Legacy public homepage |
| `/guidance`, `/safety` | Public | Guest guidance, safety info |
| `/support-directory`, `/emergency` | Public | Support directory, emergency contacts |
| `/login`, `/register`, `/forgot-password`, `/reset-password`, `/auth/callback` | Public | Authentication & recovery |
| `/home` | Private | Home & companion |
| `/assistant` | Private | Saved guidance sessions |
| `/evidence` | Private | Evidence Vault (+ Telegram) |
| `/support`, `/support/chat` | Private | Support directory & professional chat |
| `/safety-plan` | Private | Digital safety plan |
| `/privacy` | Private | Privacy mode (PIN/lock/quick exit) |
| `/professional-application` | Private, non-demo | Credential application |
| `/lawyer/dashboard`, `/psychologist/dashboard`, `/counsellor/dashboard` | Private (APIs enforce the matching verified role) | Professional dashboards |
| `/admin`, `/admin/*` | Private, non-demo admin | Admin workspace |

Route protection is enforced twice: `frontend/middleware.ts` verifies the session against `/api/v1/auth/me` (and role-gates `/admin` and `/professional-application`), and every backend endpoint re-checks auth, ownership, CSRF, and session lock server-side.

## Backend modules (`backend/app/modules`)

| Module | Responsibility |
| --- | --- |
| `auth` (core) | Sessions, cookies, CSRF, password/PIN hashing, optional Supabase Auth |
| `assistant` | Guidance engine, curated knowledge base, guest + private sessions |
| `evidence` | Vault records, encryption/hashing, custody, export, retention, Telegram bot |
| `support` | Provider & emergency directories, consultation requests, provider admin |
| `safety_plan` | Checklist definitions and per-user progress |
| `privacy_mode` | PIN lock, session lock enforcement, idle timeout |
| `chat` | Conversations, WebSocket hub, message encryption, AI translation |
| `professional_applications` | Credential application + admin review workflow |
| `admin` | Dashboard overview, users, activity, consultation assignment |

## Run locally

### Backend

```bash
cd backend
python3.11 -m venv .venv311
source .venv311/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

API docs: http://127.0.0.1:8000/api/v1/docs

### Frontend

```bash
cd frontend
npm install
npm run dev
```

App: http://localhost:3000

The public landing and awareness page is the homepage at http://localhost:3000. See the [landing and awareness notes](docs/landing-and-awareness.md) for source checks, translations, and privacy details.

The Next.js dev server proxies `/api/*` to `http://127.0.0.1:8000`.

### Tests

```bash
cd backend
python3.11 -m pytest -q
# or: .venv311/bin/python -m pytest -q
```

For the deadline demo, use the [Evidence Vault runbook](backend/app/modules/evidence/DEMO.md) to start both services on loopback with a fresh SQLite database, test ZIP and PDF export, and verify an audit checkpoint. The production frontend needs `API_PROXY_TARGET` at build and startup when the backend uses a non-default address.

## Environment

See `.env.example`. Defaults work for a local demo (SQLite + generated encryption key under `backend/data/`).

For a hosted hackathon deployment, see [DEPLOYMENT.md](DEPLOYMENT.md). Hosted evidence remains encrypted and private when `EVIDENCE_STORAGE_BACKEND=supabase` is configured.

## Safety notes for demos

- Do not use real survivor data.
- The support directory contains source-backed records for EWLA, AWSAD, UNHCR Ethiopia, Menelik II and Gandhi Memorial One-Stop Centres, and Setaweet. A source review is not direct provider confirmation; records disclose pending and inactive status.
- Guest access is available at `/guidance`, `/support-directory`, and `/emergency` without registration.
- Password reset emails use the SMTP settings in `.env.example`; account registration and sign-in do not require email verification.
- Application-level AES-256-GCM encrypts assistant conversation text and consultation request text/contact preference with `GALINI_CHAT_KEY`. Keep this key backed up separately from the database.
- Quick exit opens Wikipedia by default; it does not wipe history.
- Hash verification only shows that file bytes match.
