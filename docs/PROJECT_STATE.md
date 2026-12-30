# Project State — Domain

Last updated: 2026-12-30

## Current architecture
Rust + TypeScript + Python on **Vercel + Neon PostgreSQL** only. Laravel, C#,
Go, Koyeb/Render, Redis, and external AI keys are not part of the product.

| Component | Location | Role |
|-----------|----------|------|
| Rust core | `backend/`, `api/learning.rs`, `api/health.rs` | Mastery engine, SM-2, review queue, graph, analytics |
| TypeScript auth/platform | `api/auth.ts`, `api/platform.ts`, `backend-ts/` | JWT auth, refresh rotation, sessions, profile, admin analytics |
| Python AI coach | `api/ai.py`, `backend_py/` | Formative semantic grading, readiness insight, 7-day plan |
| Frontend | `index.html`, `src/` | Vite PWA: onboarding, dashboard, map, recall, reviews, coach |
| Database | `migrations/` | Idempotent schema + SM-2 upgrade |

## Done
- Rust SM-2 scheduler, deterministic grading, knowledge graph, learning path, analytics, due/upcoming review queues.
- JWT HS256 verified by Rust and Python; `?user=` fallback removed.
- TypeScript auth with scrypt, refresh-token rotation, session revoke, password change, profile/onboarding sync.
- TypeScript admin overview/users/detail gated by `ADMIN_EMAILS`.
- Python deterministic semantic coach and 7-day planner (stdlib only).
- Frontend repaired: missing dashboard map/lesson/concept/recall panels restored, review queue + AI coach rendered, token refresh fixed.
- SM-2 column upgrade migration for existing Neon databases (`000001`) and durable auth rate-limit table (`000002`).
- Security hardening: refresh tokens hashed in DB with reuse detection, DB-backed login/register/refresh/password throttle, JWT expiry/issuer/alg enforced in all three runtimes, raw database errors no longer returned to clients, admin/track rendering avoids HTML injection, CSP tightened.
- CI for frontend/TS/Python/Rust.

## Free deployment constraints
- Vercel Hobby + Neon Free, no credit card.
- Only required env: `DATABASE_URL`, `JWT_SECRET` (optional `ADMIN_EMAILS`, `JWT_TTL`).
- User does not need Termux, Docker, or any extra host.

## Live verification (2026-12-30)
- Smoke-tested against the real Neon project `Domain` (migrations 0/1/2 applied via sqlx).
- Verified live: register, login, refresh rotation + reuse rejection, sessions,
  revoke session, change password, verify, admin platform overview/users/detail,
  rate limiter blocking, Rust auth rejection, tracks, concepts, concept detail,
  grading/attempt persistence, analytics, due reviews, progress, graph, goal,
  track selection; Python health/grade/insight/plan with JWT enforcement.
- Bugs found and fixed by the live run:
  - Postgres enum cast on `user_concept_progress.state` insert (`$3::knowledge_state`).
  - Column alias on enum select prevented reading progress (`state::text AS state`).
  - Wrong table alias in admin users list (`p.mastered` instead of `a.mastered`).
  - Persistence errors were wrapped as `Validation` (400 + raw DB text); now `Database` (generic 500).
- Stale `_sqlx_migrations` row from an older migration set was removed from the Neon DB.
- Test users and throttle rows created during smoke testing were deleted.

## Open follow-ups
- Optional: add admin UI page for platform analytics (API already available).
