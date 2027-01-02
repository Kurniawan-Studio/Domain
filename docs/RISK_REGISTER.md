# Risk Register: Domain

| # | Risk | Cause | Impact | Likelihood | Severity | Mitigation | Status | Evidence | Residual |
|---|------|-------|--------|-----------|----------|------------|--------|----------|----------|
| R1 | Learning evidence lost on restart | In-memory repository (v1) | High | High | High | Persist to PostgreSQL via SQLx next (ADR-0003); health reports `in_memory` | Open | `/api/v1/health` → `persistence: in_memory` | Attempts reset until persistence lands |
| R2 | No authentication; `?user=` is spoofable | Placeholder identity for v1 slice | High | High | High | Real auth before multi-user release; server-side authorization | Open | API takes `user` query param | Anyone can read/write any user's progress in v1 |
| R3 | False mastery from keyword grading | Rubric matches terms, not understanding | Medium | Medium | Medium | Require 2 passes + strong best score; transparent rubric; add Feynman/code tasks later | Mitigating | Unit tests: mastery + review transitions | Keyword stuffing can still pass |
| R4 | Rubric leaked to clients | Keywords in frontend | Medium | Low | Medium | Keywords server-only; API never returns them | Mitigated | Concept detail response has no keywords | None |
| R5 | API abuse / DoS | Public endpoints | Medium | Medium | Medium | Rate limiting + body limit + timeout (security.rs) | Mitigated | Security unit tests (limiter, headers) | Distributed abuse still possible |
| R6 | Secret leakage | Env values in repo/logs | High | Low | High | Secrets only via env; `.env.example` has no values; health/config expose booleans only | Mitigated | Config reads env server-side | Vercel env must be set correctly |
| R7 | SQL injection (future persistence) | String-built queries | High | Medium | High | Parameterized SQLx queries only; no string concatenation | Planned | ADR-0003 | Applies when Postgres lands |
| R8 | MAUI client untested | No .NET SDK in build environment; owner has phone only | Medium | High | Medium | PWA web frontend ships first (ADR-0002); MAUI deferred until a computer exists | Open | `dotnet` not found in env; owner confirmed phone-only | MAUI not applicable until then |
| R9 | Stale/wrong learning content | Uncurated material | Medium | Medium | Medium | Rubric in spec; sources required per material (Phase 5 rules) | Open | Specs require references | Content quality process pending |

References: OWASP ASVS, OWASP API Security Top 10.
