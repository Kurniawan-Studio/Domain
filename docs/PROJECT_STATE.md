# Project State — Domain

Last updated: 2026-12-27

## Current phase
Replacement complete: the AI Code Editor implementation has been removed from
this repository and replaced with the Domain learning platform (v0.1.0).
History is preserved in `.git`; the old editor code is archived at
`/root/domain-editor-4d2a339.tar.gz` and GitHub branch `pre-replacement-backup`
(local only at replacement time) plus `backup-mixed-a27fd73`.

## Done
- Backend: Rust/Axum modular monolith under `/api/v1`
  (`health`, `concepts`, `goal`, `attempts`, `progress`).
- Learning Engine v1: 8-concept Web Developer chain, deterministic Active
  Recall grading (keyword rubric), knowledge-state transitions, next-concept
  recommendation. Unit + HTTP-flow tests green.
- Security layer carried over: rate limiting, hardening headers, request
  timeout/body limits.
- Frontend (web replacement for MAUI): goal setting, concept path with locked
  prerequisites, Active Recall form with score/state/next feedback, backend
  health badge. Green/white design tokens, dark terminal theme.
- Docs: architecture, ADRs, learning-engine spec, risk register, testing.

## In progress / next engineering step
Persist attempts in PostgreSQL (SQLx) behind the same engine API
(see ADR-0003), then Deep Learning content pages per concept.

## Open issues
- Persistence is in-memory: attempts reset when the process restarts.
- No authentication yet: `?user=` is a placeholder identity, not security.
- .NET MAUI / Blazor Hybrid app is **not** built (no .NET SDK in this
  environment) — see "Manual work for the user" in README.
- AI grading is intentionally absent; keyword rubric is the only evidence.
