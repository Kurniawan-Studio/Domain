# AI Code Editor

A lightweight, mobile-first AI-assisted frontend development environment where the user always retains final control over every change.

## Stack

### Frontend

- Vite
- TypeScript
- Vanilla DOM/CSS
- Vitest
- IndexedDB with a localStorage fallback

### Backend

- Rust 2024 edition
- Axum
- Vercel's official Rust runtime
- Neon Postgres through `sqlx`
- Secure server-only environment variables

The frontend currently has no runtime dependencies.

## Current implementation: Phase 2

Phase 2 adds the hidden engine and the security hardening while keeping the interface simple: tap **Preview** to see the app run, tap **Code** to edit, and typing saves itself.

### The hidden engine (`src/core/engine/`)

- Typed event bus with listener isolation and an audit log of every applied, rejected, and failed mutation.
- Undo/redo history with typing-burst coalescing; snapshots are only recorded after a successful write.
- A validation pipeline that rejects oversized files, unsafe names, and unsupported types before anything touches storage.
- A debounced, retrying autosave engine that fails fast on validation errors and flushes when the tab is backgrounded.
- A bundler that flattens HTML/CSS/JS into one self-contained preview document with a size budget and cycle guards.
- Local-only telemetry for durations and counters; no data ever leaves the device.
- Sandboxed live preview: `sandbox="allow-scripts"` without `allow-same-origin` (opaque origin) plus a `default-src 'none'` CSP, so user code cannot reach the network or the app.

### Security hardening

- Backend: security headers on every response, per-IP sliding-window rate limiting, 64 KB body limit, and a 10 s request timeout.
- Frontend: production CSP, `nosniff`, `X-Frame-Options: DENY`, referrer and permissions policies via `vercel.json`.
- All project content reaches the DOM through `textContent`; inlined `<script>`/`<style>` bodies are escaped so they cannot break out of their tags.
- No CORS endpoints, no credentials in client-visible responses, no `VITE_`-prefixed secrets.

The AI integration, execution plans, diff review, and ZIP export are intentionally deferred to later phases.

## Information-first Feed & Buku (`?view=feed`)

DomainZ opens directly on the social learning experience: a **Feed** of
useful posts and a **Book** library for structured learning, matched to
the reader's level (Pemula / Pelajar / Lanjutan) and interests. The code
editor is one tap away at `?view=editor`. Ranking is done by a deterministic Rust
engine (`backend/src/recommendation/`) — transparent weighted scoring over
relevance, quality, freshness, learning value, credibility, and explicit
feedback, with spam/bait penalties, diversity reranking, and a fair chance
for new creators. Likes/popularity never count as quality. Every item
shows *why* it was recommended, and weak-evidence items say so honestly.

- API: `GET /api/feed`, `POST /api/feed`, `GET /api/books`
- Schema: `backend/migrations/0002_social_feed.sql`
- Architecture + evaluation baseline: [`docs/RECOMMENDATION.md`](./docs/RECOMMENDATION.md)

The feed is the default landing page; the editor remains available at `?view=editor`.

## Project structure

```text
api/                         # Vercel Rust function entrypoints
backend/
├── migrations/              # Neon Postgres schema
└── src/                     # Shared Rust backend modules
src/
├── core/                    # Domain model, path rules, and project state
│   └── engine/              # Hidden machinery: history, validation, autosave, bundler, sandbox
├── data/                    # IndexedDB/local persistence adapters
├── features/
│   ├── editor/              # Code editor with autosave status
│   ├── files/               # File explorer and Code/Preview workspace shell
│   └── preview/             # Sandboxed live preview controller
├── services/                # Frontend/backend API client
├── ui/                      # Small DOM helpers
├── app.ts                   # Application composition
├── main.ts                  # Browser entrypoint
└── styles.css               # Mobile-first green-and-white interface
```

## Local development

### Prerequisites

- Node.js 22 or newer
- Rust stable toolchain with Cargo
- Optional: a Neon `DATABASE_URL`

Install dependencies:

```bash
npm install
```

Run the frontend and backend in separate terminals:

```bash
npm run dev
npm run backend:dev
```

Open `http://127.0.0.1:5173`. Vite proxies `/api/*` to the Rust backend at `http://127.0.0.1:8787`.

Copy `.env.example` to `.env` for local credentials. The Rust local server loads `.env` automatically. Never commit real credentials.

## Verification

```bash
npm run check
npm test
npm run backend:check
npm run backend:test
npm run build
```

Or run the combined static/unit verification:

```bash
npm run verify
```

## Deployment

The project is prepared for GitHub-connected Vercel deployments with Neon Postgres. See [`DEPLOYMENT.md`](./DEPLOYMENT.md) for the complete setup, environment-variable, migration, and verification workflow.
