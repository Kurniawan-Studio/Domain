# ADR-0001 — Modular monolith backend (Rust/Axum)

Date: 2026-12-27
Status: accepted

## Context
Domain needs one backend serving a learning API. The previous implementation
already used Rust/Axum with a security layer (rate limiting, hardening
headers). A greenfield rewrite of that layer would add risk without benefit.

## Decision
Keep a modular monolith: HTTP layer (`app.rs`), Learning Engine
(`learning.rs`), domain types (`domain.rs`), security (`security.rs`),
config (`config.rs`). API prefix `/api/v1`.

## Consequences
- One deployable backend; modules can be split later if load requires it.
- Reused, tested security code stays in place.
