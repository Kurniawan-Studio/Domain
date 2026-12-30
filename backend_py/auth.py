"""Minimal HS256 bearer verification shared with the TypeScript auth service."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import time
from typing import Any


def _b64decode(segment: str) -> bytes:
    padding = "=" * (-len(segment) % 4)
    return base64.urlsafe_b64decode(segment + padding)


def verify_bearer(authorization: str | None, secret: str, now: int | None = None) -> dict[str, Any] | None:
    """Return the JWT payload when the token is a valid, unexpired HS256 JWT."""
    if not authorization or not secret:
        return None
    parts = authorization.strip().split(None, 1)
    if len(parts) != 2 or parts[0].lower() != "bearer":
        return None
    token = parts[1].strip()
    segments = token.split(".")
    if len(segments) != 3:
        return None
    header_b64, payload_b64, signature_b64 = segments

    try:
        header = json.loads(_b64decode(header_b64).decode("utf-8"))
        if not isinstance(header, dict) or header.get("alg") != "HS256":
            return None
        expected = hmac.new(
            secret.encode("utf-8"),
            f"{header_b64}.{payload_b64}".encode("ascii"),
            hashlib.sha256,
        ).digest()
        actual = _b64decode(signature_b64)
        if not hmac.compare_digest(actual, expected):
            return None
        payload = json.loads(_b64decode(payload_b64).decode("utf-8"))
    except Exception:
        return None

    if not isinstance(payload, dict) or not isinstance(payload.get("sub"), str):
        return None
    current = int(time.time()) if now is None else now
    exp = payload.get("exp")
    if isinstance(exp, (int, float)) and exp <= current:
        return None
    nbf = payload.get("nbf")
    if isinstance(nbf, (int, float)) and nbf > current + 60:
        return None
    return payload
