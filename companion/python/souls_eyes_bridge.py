#!/usr/bin/env python3
"""∆VRØ HOUSE Souls Eyes bridge — stdlib-only, execution-free.

Bounded HTTP surface on :8088 (SOULS_EYES_HOST / SOULS_EYES_PORT):

  GET  /health  -> liveness, execution NOT_EXECUTED
  POST /verify  -> verifies a delta record: DAV tensor 2N^4(N-1) math and
                   SHA-256 KAI receipt (expected == observed)

The bridge never calls Ollama, runs shell commands, or mutates files. A
VERIFIED receipt proves the record's digest matched; it does not prove the
observation is true.
"""

from __future__ import annotations

import hashlib
import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

MAX_BODY_BYTES = 64 * 1024
MIN_N = 2
MAX_N = 64


def dav_tensor_count(n: int) -> int:
    """2N^4(N-1) — the D7 shield tensor count for dimension N."""
    if not isinstance(n, int) or isinstance(n, bool) or n < MIN_N or n > MAX_N:
        raise ValueError("N must be an integer between 2 and 64")
    return 2 * (n ** 4) * (n - 1)


def _canonical(value: Any) -> str:
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def compute_kai_hash(record: dict) -> str:
    content = {key: value for key, value in record.items() if key != "kaiHash"}
    return hashlib.sha256(_canonical(content).encode("utf-8")).hexdigest()


def verify_record(record: Any) -> dict:
    if not isinstance(record, dict):
        return {
            "status": "UNKNOWN",
            "reason": "record must be an object",
            "execution": "NOT_EXECUTED",
        }
    try:
        count = dav_tensor_count(record.get("N"))
    except ValueError as error:
        return {"status": "UNKNOWN", "reason": str(error), "execution": "NOT_EXECUTED"}
    supplied = record.get("kaiHash")
    if not isinstance(supplied, str) or len(supplied) != 64:
        return {
            "status": "UNKNOWN",
            "reason": "kaiHash missing or malformed",
            "davTensorCount": count,
            "execution": "NOT_EXECUTED",
        }
    observed = compute_kai_hash(record)
    if observed != supplied:
        return {
            "status": "DIVERGENT",
            "reason": "expected != observed",
            "davTensorCount": count,
            "evidenceHash": observed,
            "execution": "NOT_EXECUTED",
        }
    return {
        "status": "VERIFIED",
        "reason": "expected == observed",
        "davTensorCount": count,
        "evidenceHash": observed,
        "execution": "NOT_EXECUTED",
    }


class BridgeHandler(BaseHTTPRequestHandler):
    server_version = "SoulsEyesBridge/1.0"

    def _send(self, code: int, payload: dict) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:  # noqa: N802
        if self.path.split("?")[0] == "/health":
            self._send(
                200,
                {"status": "ok", "service": "souls-eyes-bridge", "execution": "NOT_EXECUTED"},
            )
        else:
            self._send(404, {"status": "UNKNOWN", "error": "NOT_FOUND", "execution": "NOT_EXECUTED"})

    def do_POST(self) -> None:  # noqa: N802
        if self.path.split("?")[0] != "/verify":
            self._send(404, {"status": "UNKNOWN", "error": "NOT_FOUND", "execution": "NOT_EXECUTED"})
            return
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = 0
        if length <= 0 or length > MAX_BODY_BYTES:
            self._send(
                503,
                {"status": "UNKNOWN", "reason": "body missing or too large", "execution": "NOT_EXECUTED"},
            )
            return
        try:
            record = json.loads(self.rfile.read(length).decode("utf-8"))
        except (ValueError, UnicodeDecodeError):
            self._send(
                503,
                {"status": "UNKNOWN", "reason": "invalid JSON", "execution": "NOT_EXECUTED"},
            )
            return
        result = verify_record(record)
        code = {"VERIFIED": 200, "DIVERGENT": 422}.get(result["status"], 503)
        self._send(code, result)

    def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
        return


def serve() -> None:
    host = os.environ.get("SOULS_EYES_HOST", "127.0.0.1")
    port = int(os.environ.get("SOULS_EYES_PORT", "8088"))
    server = ThreadingHTTPServer((host, port), BridgeHandler)
    print(f"[souls-eyes] listening on http://{host}:{port} (execution: NOT_EXECUTED)", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    serve()
