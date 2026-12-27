# ADR-0002 — Frontend starts as web; .NET MAUI Blazor Hybrid later

Date: 2026-12-27
Status: accepted (with deviation note)

## Context
The product brief asks for a single .NET MAUI Blazor Hybrid frontend. The
working environment has **no .NET SDK** (`dotnet: command not found`), so a
MAUI app cannot be built or verified here. Shipping unbuilt scaffold code as
"the frontend" would be dishonest.

## Decision
Ship a static web frontend (TypeScript) against the same `/api/v1` contract
now. Create the MAUI Blazor Hybrid app in a follow-up where the .NET SDK is
available; it consumes the identical API, so no backend change is needed.

## Consequences
- Vertical slice is real and deployable today.
- MAUI remains a manual/user-environment task (listed in README).
