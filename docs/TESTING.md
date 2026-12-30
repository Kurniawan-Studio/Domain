# Testing — Domain

## Automated checks
```bash
npm run typecheck     # frontend + TypeScript API + tests
npm run test:ts       # JWT, password hashing, validation, auth contract
npm run test:py       # semantic grading, insights, planner, Python JWT verification
npm run build         # Vite production build
SQLX_OFFLINE=true DATABASE_URL=postgresql://u:p@localhost/db cargo test --lib
SQLX_OFFLINE=true DATABASE_URL=postgresql://u:p@localhost/db cargo clippy --all-targets -- -D warnings
```

## Coverage
- **Rust (14 unit tests)**: catalog integrity (82 topics, both tracks), grading
  determinism, mastery transitions, SM-2 progression/reset/priority, graph
  path ordering, security rate limiter and headers.
- **TypeScript (9 tests)**: HS256 sign/verify, tamper/expiry/`alg:none` rejection,
  scrypt hash/verify, response contract, admin email matching, request parsing,
  all input validators.
- **Python (19 tests)**: tokenisation/synonyms, semantic grade ordering and
  keyword-stuffing penalty, JSON contract, insight risk/momentum/focus/plan,
  malformed payload handling, HS256 bearer verification.
- **Frontend**: strict `tsc --noEmit`, Vite build, DOM ID consistency checked
  during development; no browser test runner yet.

## Manual smoke after deploy
1. Register → onboarding saves profile + goal.
2. Reload page → session persists; access token refresh works.
3. Open track → map/lesson/recall render.
4. Submit recall → score/state update, AI Coach feedback appears.
5. Dashboard → streak, review queue, readiness, 7-day plan render.
6. With `ADMIN_EMAILS` set: `/api/v1/platform/overview` returns overview; non-admin gets 403.
