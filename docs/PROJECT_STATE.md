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

## Open follow-ups
- Run end-to-end smoke against a live Neon database before announcing production.
- Optional: add admin UI page for platform analytics (API already available).
