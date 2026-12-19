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

## Current implementation: Phase 1

Phase 1 establishes the application foundation, local project file management, and deployment-ready backend boundary:

- HTML, CSS, and vanilla JavaScript file support.
- Create, rename, delete, and select project files.
- Project-relative path validation that prevents directory traversal.
- Local persistence using IndexedDB, with a localStorage fallback.
- Read-only source preview.
- Serialized state updates to prevent overlapping persistence operations.
- Stable state preservation when a write fails.
- Responsive, accessible green-and-white interface.
- Rust health and configuration API functions.
- Neon connection health check and initial Postgres schema.
- Vercel deployment configuration for Vite and Rust functions.

The syntax-highlighted editor, live preview, AI integration, execution plans, diff review, and ZIP export are intentionally deferred to later phases.

## Project structure

```text
api/                         # Vercel Rust function entrypoints
backend/
├── migrations/              # Neon Postgres schema
└── src/                     # Shared Rust backend modules
src/
├── core/                    # Domain model, path rules, and project state
├── data/                    # IndexedDB/local persistence adapters
├── features/files/          # File explorer UI
├── services/                # Frontend/backend API client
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
