# Architecture — Domain

## Overview
Modular monolith. One Rust backend (Axum) serves a versioned REST/JSON API
under `/api/v1`; the frontend is a static web app today (MAUI Blazor Hybrid is
the planned client once a .NET SDK is available — see ADR-0002). The database
is only ever touched by the backend.

```
Browser / MAUI (future)
        │  HTTPS JSON, /api/v1
        ▼
┌───────────────────────────────┐
│  HTTP layer  (app.rs)         │  routing, JSON, error mapping
│  Learning Engine (learning.rs)│  catalog, grading, state, next concept
│  Domain model (domain.rs)     │  Concept, KnowledgeState, AttemptRecord
│  Security (security.rs)       │  rate limit, headers, timeouts
└───────────────────────────────┘
        │
        ▼  (future: PostgreSQL via SQLx — ADR-0003)
   In-memory repository (current)
```

## Modules
- `backend/src/app.rs` — HTTP handlers and routing; maps engine errors to
  400/404 with a stable `{ "error": "..." }` body.
- `backend/src/learning.rs` — the Learning Engine: concept catalog,
  deterministic grading, knowledge-state transitions, next-concept choice.
- `backend/src/domain.rs` — shared types (Concept, KnowledgeState,
  AttemptRecord, ConceptProgress).
- `backend/src/security.rs` — carried over from the previous implementation:
  per-client rate limiting, response hardening headers, request timeout and
  body-size limit.
- `backend/src/config.rs` — environment reads; secrets never leave the backend.
- `api/health.rs`, `api/learning.rs` — Vercel serverless entrypoints (same
  routers). `backend/src/bin/local_server.rs` runs everything locally.

## API contract (v1)
- `GET  /api/v1/health`
- `GET  /api/v1/tracks?user=<id>`
- `GET  /api/v1/tracks/{track}?user=<id>`
- `GET  /api/v1/tracks/{track}/topics/{topic}?user=<id>`
- `POST /api/v1/tracks/{track}/select?user=<id>`   body `{ "track": "..." }`
- `GET  /api/v1/concepts?user=<id>`
- `GET  /api/v1/concepts/{id}?user=<id>`
- `POST /api/v1/concepts/{id}/introduce?user=<id>`
- `POST /api/v1/concepts/{id}/attempts?user=<id>`  body `{ "answer": "..." }`
- `POST /api/v1/goal?user=<id>`                    body `{ "objective": "..." }`
- `GET  /api/v1/progress?user=<id>`

Errors: `{ "error": "<message>" }` with 400 (validation) or 404 (unknown
concept). No internal details leak.

## Deployment
Vercel: static frontend from `dist/` (`npm run build`), Rust functions from
`api/*.rs`. See `vercel.json`.
