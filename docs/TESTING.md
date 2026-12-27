# Testing — Domain

## Strategy
- Backend unit tests: catalog integrity, deterministic grading, state
  transitions, user isolation, validation errors.
- Backend HTTP tests (in-process Axum): health, unknown routes, full
  learning flow (goal → attempt → progress), 400/404 mapping, security
  headers, rate limiting.
- Frontend: `tsc --noEmit` + `vite build` (no DOM test harness in v1).

## Commands
```bash
export PATH="/root/.cargo/bin:$PATH"
cargo fmt --all -- --check
cargo clippy --all-targets -- -D warnings
cargo test --all-targets
npm ci && npx tsc --noEmit && npm run build
```

## Latest run (2026-12-27)
- `cargo test --all-targets`: 14 passed (learning engine, HTTP flow, security).
- Frontend build: see session report.
