"""Vercel Python entrypoint for Domain's AI coaching service.

Routes (via vercel.json rewrites):
  GET  /api/v1/ai/health
  POST /api/v1/ai/grade
  POST /api/v1/ai/insight
  POST /api/v1/ai/plan
"""

from __future__ import annotations

import json
import os
import sys
from http.server import BaseHTTPRequestHandler
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend_py import __version__  # noqa: E402
from backend_py.auth import verify_bearer  # noqa: E402
from backend_py.insights import build_insight, build_plan  # noqa: E402
from backend_py.semantic import grade_answer  # noqa: E402

MAX_BODY_BYTES = 256 * 1024


def _action_from_request(handler: BaseHTTPRequestHandler) -> str:
    parsed = urlparse(handler.path)
    query = parse_qs(parsed.query)
    if query.get("action"):
        return query["action"][0].strip().lower()
    segments = [segment for segment in parsed.path.split("/") if segment]
    if segments:
        return segments[-1].lower()
    return ""


class handler(BaseHTTPRequestHandler):
    server_version = "DomainAI/1.0"
    sys_version = ""

    def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
        # Keep Vercel logs clean; unexpected errors are logged explicitly.
        return

    def _send_json(self, status: int, payload: dict[str, Any]) -> None:
        body = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _read_json(self) -> dict[str, Any]:
        raw_length = self.headers.get("Content-Length")
        try:
            length = int(raw_length or "0")
        except ValueError as exc:
            raise ValueError("Content-Length tidak valid") from exc
        if length < 0:
            raise ValueError("Content-Length tidak valid")
        if length > MAX_BODY_BYTES:
            raise ValueError("Payload terlalu besar")
        raw = self.rfile.read(length) if length else b"{}"
        try:
            parsed = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise ValueError("Body harus berupa JSON yang valid") from exc
        if not isinstance(parsed, dict):
            raise ValueError("Body harus berupa objek JSON")
        return parsed

    def do_GET(self) -> None:  # noqa: N802
        action = _action_from_request(self)
        if action == "health":
            self._send_json(
                200,
                {
                    "status": "ok",
                    "service": "domain-ai",
                    "version": __version__,
                    "runtime": "python",
                    "endpoints": ["grade", "insight", "plan"],
                    "mode": "deterministic-formative",
                },
            )
            return
        self._send_json(404, {"error": "Unknown AI action"})

    def _is_authorized(self) -> bool:
        secret = os.environ.get("JWT_SECRET", "").strip()
        if not secret:
            # Fail closed on Vercel production/preview; allow local dev only.
            return os.environ.get("VERCEL_ENV", "").lower() not in {"production", "preview"}
        return verify_bearer(self.headers.get("Authorization"), secret) is not None

    def do_POST(self) -> None:  # noqa: N802
        action = _action_from_request(self)
        if not self._is_authorized():
            self._send_json(401, {"error": "authentication required"})
            return
        try:
            payload = self._read_json()
            if action == "grade":
                result = grade_answer(payload)
            elif action == "insight":
                result = build_insight(payload)
            elif action == "plan":
                result = build_plan(payload)
            else:
                self._send_json(404, {"error": "Unknown AI action"})
                return
            self._send_json(200, result)
        except ValueError as exc:
            self._send_json(422, {"error": str(exc)})
        except Exception as exc:  # defensive: never leak stack traces to clients
            print(f"ai handler error: {exc}", file=sys.stderr, flush=True)
            self._send_json(500, {"error": "Terjadi kesalahan pada layanan AI"})
