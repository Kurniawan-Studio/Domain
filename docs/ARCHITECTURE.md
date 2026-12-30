# Architecture — Domain

## Overview
Single deployable unit on Vercel with one shared Neon PostgreSQL database.
Three runtimes split by responsibility instead of infrastructure:

```
Browser (Vite PWA)
  ├─ /api/v1/auth/*      → TypeScript function  (auth, sessions, profile)
  ├─ /api/v1/platform/*  → TypeScript function  (admin analytics, ADMIN_EMAILS)
  ├─ /api/v1/ai/*        → Python function      (formative coach, 7-day plan)
  └─ /api/v1/*           → Rust function        (mastery engine + SM-2)
                                │
                                ▼
                        Neon PostgreSQL (6 tables)
```

## Trust boundaries
- **TypeScript auth** is the only token issuer. It hashes passwords with scrypt
  and stores SHA-256 digests of random 48-byte refresh tokens in
  `refresh_tokens`; each token is rotated on use, and presenting an old rotated
  token (after a 60-second concurrency grace window) revokes every active
  session for that user. Auth endpoints are throttled with a PostgreSQL
  fixed-window counter (`auth_rate_limits`).
- **JWT contract**: HS256 only, `iss=domain-api`, mandatory `exp`, bounded `nbf`;
  enforced identically by TypeScript, Rust, and Python. `JWT_SECRET` must be at
  least 32 characters on Vercel production/preview and missing secrets fail
  closed.
- **Error hygiene**: Rust never returns raw SQLx/driver errors; clients receive
  a generic 500 while details go to server logs.
- **Rust core** verifies HS256 JWT with shared `JWT_SECRET`; rejects `alg:none`,
  expired tokens, and missing bearer. It is the sole authority for mastery,
  scores, and SM-2 scheduling.
- **Python AI** verifies the same JWT when configured; it is stateless and
  formative-only — output never mutates progression.
- **Admin API** requires an authenticated user whose email is in `ADMIN_EMAILS`.

## Failure modes
- Python AI unavailable → frontend hides coach note; Rust learning flow unaffected.
- Access token expired → frontend refreshes once via rotating refresh token.
- Refresh token reuse/expired → 401, frontend clears session.
- Database schema older than SM-2 → `000001_sm2_columns.sql` idempotently adds columns.

## Why no fourth runtime
Laravel/C#/Go were removed: each required an extra host or duplicated the
TypeScript platform layer. Vercel free tier covers all three chosen runtimes.
