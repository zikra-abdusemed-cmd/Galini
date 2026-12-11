# Galini architecture

Galini is a **modular monolith**: one FastAPI process and one Next.js app, with feature folders that do not import each other’s internals.

```
Browser (Next.js app shell, theme, navigation)
        |
        | same-origin /api/v1/*  (rewritten to FastAPI)
        v
FastAPI gateway
  auth / sessions / CSRF / audit
        |
  assistant | evidence | support | safety_plan | privacy_mode
        |
SQLite (default) or PostgreSQL + encrypted local file store
```

## Ownership

| Area | Owner |
| --- | --- |
| App shell, tokens, shared UI, API client | Shared |
| Authentication, cookies, CSRF, session lock | Shared security |
| Guidance, knowledge JSON, assistant routes | Module A |
| Evidence records, hashing, encryption, export | Module B |
| Provider listings, consultation requests | Module C |
| Quick exit copy, PIN hashing, lock endpoints | Module D |
| Checklist definitions and progress | Module E |

Modules may **link** to another feature’s route. They must not query another feature’s tables.

## Default local stack

- Frontend: Next.js App Router, TypeScript, Tailwind, design tokens in `frontend/styles/tokens.css`
- Backend: FastAPI, SQLAlchemy, scrypt password/PIN hashes, AES-GCM private text encryption, Fernet evidence encryption, SHA-256 integrity
- Database: SQLite file under `backend/data/` unless `DATABASE_URL` points at PostgreSQL
