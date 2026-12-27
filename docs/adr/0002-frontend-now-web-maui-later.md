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
now, installable as a PWA so it lives on the phone home screen like a native
app. The owner has **only a phone, no computer** (2026-12-27), so a MAUI build
cannot be produced or tested by them either; MAUI stays deferred until a
computer/SDK exists. If built later, it consumes the identical API.

## Consequences
- Vertical slice is real and deployable today, phone-first (PWA).
- MAUI remains deferred; listed as manual work only if a computer appears.
