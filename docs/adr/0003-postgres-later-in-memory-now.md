# ADR-0003 — PostgreSQL via SQLx next; in-memory repository for v1

Date: 2026-12-27
Status: accepted

## Context
Attempts must eventually persist per user. The vertical slice's goal is to
prove the learning loop (goal → recall → grade → state → next) end to end.
Wiring SQLx + migrations before the loop is proven adds schema churn risk.

## Decision
v1 keeps progress in an in-memory store behind the Learning Engine API.
Next step: PostgreSQL (Neon) via SQLx with parameterized queries, behind the
same engine trait-shaped functions. `/api/v1/health` reports persistence
status honestly (`in_memory` vs `configured_not_wired`).

## Consequences
- Restarting the process loses learning evidence (documented limitation).
- Migration to Postgres touches only the repository layer.
