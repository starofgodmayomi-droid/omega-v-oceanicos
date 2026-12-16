#!/usr/bin/env python3
"""ΔVRØ HOUSE Python Companion Engine (:8088).

Generates 4D hypercube DAV tensors T[i,j,k,l] = i + j + k + l.
Provides an ASGI application compatible with `uvicorn main:app --port 8088`
and a standalone zero-dependency HTTP server when executed directly.
"""

from __future__ import annotations

import hashlib
import json
import os
import sys
from http.server import BaseHTTPRequestHandler, HTTPServer
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import parse_qs, urlsplit

try:
    import numpy as np  # type: ignore
    HAS_NUMPY = True
except ImportError:
    HAS_NUMPY = False


def compute_tensor_dav(n: int) -> Dict[str, Any]:
    """Compute the 4D hypercube tensor T[i,j,k,l] = i + j + k + l projected to 2D."""
    if n not in (4, 6, 8):
        raise ValueError(f"Unsupported tensor size {n}; allowed sizes are 4, 6, 8")

    rows = n * n
    cols = n * n

    if HAS_NUMPY:
        grid_4d = np.fromfunction(
            lambda i, j, k, l: i + j + k + l,
            (n, n, n, n),
            dtype=np.int32,
        )
        matrix = grid_4d.reshape((rows, cols)).tolist()
    else:
        matrix: List[List[int]] = [[0] * cols for _ in range(rows)]
        for i in range(n):
            for j in range(n):
                r = i * n + j
                for k in range(n):
                    for l in range(n):
                        c = k * n + l
                        matrix[r][c] = i + j + k + l

    expected_min = 0
    expected_max = 4 * (n - 1)
    expected_mean = 2 * (n - 1)
    expected_checksum = 2 * (n ** 4) * (n - 1)

    flat_values = [val for row in matrix for val in row]
    actual_checksum = sum(flat_values)

    if actual_checksum != expected_checksum:
        raise ValueError(f"Checksum mismatch: expected {expected_checksum}, observed {actual_checksum}")

    payload = {
        "success": True,
        "status": "VERIFIED",
        "schema": "omega.tensor-dav.v1",
        "engine": "python-numpy" if HAS_NUMPY else "python-stdlib",
        "size": n,
        "projection": {
            "rows": rows,
            "columns": cols,
            "rowCoordinate": "i * N + j",
            "columnCoordinate": "k * N + l",
        },
        "values": matrix,
        "invariants": {
            "min": expected_min,
            "max": expected_max,
            "mean": expected_mean,
            "checksum": expected_checksum,
        },
    }

    canonical = json.dumps(payload, separators=(",", ":"), sort_keys=True)
    digest = hashlib.sha256(canonical.encode("utf-8")).hexdigest()
    payload["sha256"] = digest

    return payload


def compute_voice_bridge() -> Dict[str, Any]:
    """Compute the Voice Bridge payload enforcing the One Identity Rule."""
    payload: Dict[str, Any] = {
        "success": True,
        "status": "VERIFIED",
        "schema": "omega.voice-bridge.v1",
        "rule": "ONE_IDENTITY_RULE",
        "service": "voice-bridge",
        "port": 8088,
        "organs": {
            "soul_ai": "Architecture · Sacred Blueprint Hammer",
            "truth_weaver": "Verification · KAI Shield & Empirical Magnifier",
            "the_general": "Execution · Compass & Direction Spear",
            "human_root": "Authority · The Golden Key",
        },
        "resonance": {
            "frequencyHz": 432,
            "mode": "harmonic-pure",
            "doctrine": "Attest, don't assert. Reality remains the final authority.",
        },
    }
    canonical = json.dumps(payload, separators=(",", ":"), sort_keys=True)
    payload["sha256"] = hashlib.sha256(canonical.encode("utf-8")).hexdigest()
    return payload


def generate_harmonic_wav(frequency_hz: int = 432, duration_sec: float = 0.5, sample_rate: int = 44100) -> str:
    """Generate a pure sinusoidal PCM WAV byte stream encoded as base64 data URI."""
    import base64
    import io
    import math
    import struct
    import wave

    buf = io.BytesIO()
    with wave.open(buf, "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(sample_rate)
        num_samples = int(sample_rate * duration_sec)
        frames = bytearray()
        for i in range(num_samples):
            t = i / sample_rate
            sample = int(16000.0 * math.sin(2.0 * math.pi * frequency_hz * t))
            frames.extend(struct.pack("<h", sample))
        wav.writeframesraw(frames)

    encoded = base64.b64encode(buf.getvalue()).decode("ascii")
    return f"data:audio/wav;base64,{encoded}"


def compute_voice_synthesis(frequency_hz: int = 432, organ: str = "Soul AI") -> Dict[str, Any]:
    """Compute harmonic acoustic synthesis for the selected One Identity organ."""
    wav_uri = generate_harmonic_wav(frequency_hz=frequency_hz, duration_sec=0.5)
    evidence_input = f"{organ}:{frequency_hz}:{len(wav_uri)}"
    evidence_hash = hashlib.sha256(evidence_input.encode("utf-8")).hexdigest()

    payload = {
        "success": True,
        "status": "VERIFIED",
        "schema": "omega.voice-synthesis.v1",
        "organ": organ,
        "frequencyHz": frequency_hz,
        "mode": "harmonic-pure-sine",
        "durationSec": 0.5,
        "sampleRate": 44100,
        "audioDataUri": wav_uri,
        "sha256": evidence_hash,
        "doctrine": "Attest, don't assert. Reality remains the final authority.",
    }
    return payload


VOICE_ORGAN_FREQUENCIES: Dict[str, int] = {
    "soul ai": 432,
    "truth weaver": 528,
    "the general": 639,
    "human root": 741,
}
DEFAULT_VOICE_ORGAN = "Soul AI"
DEFAULT_VOICE_FREQ_HZ = 432
MIN_VOICE_FREQ_HZ = 110
MAX_VOICE_FREQ_HZ = 963
MAX_ORGAN_NAME_LEN = 64


def resolve_voice_synthesis_params(
    query_string: str = "", body_bytes: Optional[bytes] = None
) -> Tuple[int, str]:
    """Validate and extract (frequency_hz, organ) uniformly from query or JSON body."""
    params: Dict[str, Any] = {}
    if query_string:
        parsed_qs = parse_qs(query_string, keep_blank_values=True)
        for key in ("organ", "frequencyHz", "frequency_hz"):
            if key in parsed_qs and len(parsed_qs[key]) > 0:
                params[key] = parsed_qs[key][-1]

    if body_bytes:
        stripped = body_bytes.strip()
        if stripped:
            try:
                body_obj = json.loads(stripped.decode("utf-8"))
            except Exception as exc:
                raise ValueError("Request body must be valid UTF-8 JSON") from exc
            if not isinstance(body_obj, dict):
                raise ValueError("Request JSON body must be an object")
            for key in ("organ", "frequencyHz", "frequency_hz"):
                if key in body_obj and body_obj[key] is not None:
                    params[key] = body_obj[key]

    raw_organ = params.get("organ")
    if raw_organ is None:
        organ = DEFAULT_VOICE_ORGAN
    else:
        if not isinstance(raw_organ, str):
            raise ValueError("organ must be a non-empty string")
        organ = raw_organ.strip()
        if not organ or len(organ) > MAX_ORGAN_NAME_LEN:
            raise ValueError(f"organ must be 1..{MAX_ORGAN_NAME_LEN} characters")

    raw_freq = params.get("frequencyHz", params.get("frequency_hz"))
    if raw_freq is None:
        frequency_hz = VOICE_ORGAN_FREQUENCIES.get(organ.lower(), DEFAULT_VOICE_FREQ_HZ)
    else:
        if isinstance(raw_freq, bool):
            raise ValueError(f"frequencyHz must be an integer between {MIN_VOICE_FREQ_HZ} and {MAX_VOICE_FREQ_HZ}")
        if isinstance(raw_freq, str):
            text = raw_freq.strip()
            if not text or not text.isdigit():
                raise ValueError(f"frequencyHz must be an integer between {MIN_VOICE_FREQ_HZ} and {MAX_VOICE_FREQ_HZ}")
            frequency_hz = int(text, 10)
        elif isinstance(raw_freq, int):
            frequency_hz = raw_freq
        elif isinstance(raw_freq, float) and raw_freq.is_integer():
            frequency_hz = int(raw_freq)
        else:
            raise ValueError(f"frequencyHz must be an integer between {MIN_VOICE_FREQ_HZ} and {MAX_VOICE_FREQ_HZ}")

        if frequency_hz < MIN_VOICE_FREQ_HZ or frequency_hz > MAX_VOICE_FREQ_HZ:
            raise ValueError(f"frequencyHz {frequency_hz} outside valid bounds ({MIN_VOICE_FREQ_HZ}..{MAX_VOICE_FREQ_HZ})")

    return frequency_hz, organ


def _route_request(
    path: str, query_string: str = "", body_bytes: Optional[bytes] = None
) -> Tuple[int, Dict[str, Any]]:
    """Shared request dispatcher for ASGI and standalone HTTPServer handlers."""
    if path in ("/health", "/api/health"):
        return 200, {
            "status": "ok",
            "service": "companion-dav",
            "port": 8088,
            "engine": "python-numpy" if HAS_NUMPY else "python-stdlib",
        }

    if path in ("/voice", "/api/voice", "/voice/status", "/api/voice/status"):
        return 200, compute_voice_bridge()

    if path in ("/voice/synthesize", "/api/voice/synthesize"):
        try:
            freq_hz, organ = resolve_voice_synthesis_params(query_string, body_bytes)
            return 200, compute_voice_synthesis(freq_hz, organ)
        except ValueError as err:
            return 400, {"success": False, "status": "UNKNOWN", "error": str(err)}

    for prefix in ("/tensor/", "/api/tensor/"):
        if path.startswith(prefix):
            try:
                size_str = path[len(prefix):].split("/")[0]
                n = int(size_str)
                return 200, compute_tensor_dav(n)
            except Exception as err:
                return 400, {"success": False, "status": "UNKNOWN", "error": str(err)}

    return 404, {"error": "NOT_FOUND", "path": path}


# --- ASGI Interface (for uvicorn main:app) ---

async def _read_asgi_body(receive: Any) -> bytes:
    chunks: List[bytes] = []
    more_body = True
    while more_body:
        message = await receive()
        if message.get("type") != "http.request":
            break
        chunks.append(message.get("body", b""))
        more_body = bool(message.get("more_body", False))
    return b"".join(chunks)


async def app(scope: Dict[str, Any], receive: Any, send: Any) -> None:
    if scope["type"] != "http":
        return

    path = scope.get("path", "/")
    method = scope.get("method", "GET")
    raw_qs = scope.get("query_string", b"")
    query_string = raw_qs.decode("utf-8", errors="replace") if isinstance(raw_qs, (bytes, bytearray)) else str(raw_qs)

    headers = [
        (b"content-type", b"application/json"),
        (b"access-control-allow-origin", b"*"),
        (b"access-control-allow-methods", b"GET, POST, OPTIONS"),
        (b"access-control-allow-headers", b"*"),
    ]

    if method == "OPTIONS":
        await send({"type": "http.response.start", "status": 204, "headers": headers})
        await send({"type": "http.response.body", "body": b""})
        return

    body_bytes = await _read_asgi_body(receive) if method == "POST" else None
    status_code, data = _route_request(path, query_string, body_bytes)
    body = json.dumps(data).encode("utf-8")
    await send({"type": "http.response.start", "status": status_code, "headers": headers})
    await send({"type": "http.response.body", "body": body})


# --- Standalone HTTP Server fallback ---

class CompanionHTTPHandler(BaseHTTPRequestHandler):
    def log_message(self, format: str, *args: Any) -> None:
        pass

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "*")
        self.end_headers()

    def _send_json_response(self, status_code: int, data: Dict[str, Any]) -> None:
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(json.dumps(data).encode("utf-8"))

    def do_GET(self) -> None:
        parsed = urlsplit(self.path)
        status_code, data = _route_request(parsed.path, parsed.query, None)
        self._send_json_response(status_code, data)

    def do_POST(self) -> None:
        parsed = urlsplit(self.path)
        raw_len = self.headers.get("Content-Length", "0")
        try:
            content_len = int(raw_len)
        except ValueError:
            self._send_json_response(400, {"success": False, "status": "UNKNOWN", "error": "Invalid Content-Length"})
            return
        if content_len < 0 or content_len > 65536:
            self._send_json_response(400, {"success": False, "status": "UNKNOWN", "error": "Body size out of bounds"})
            return
        body_bytes = self.rfile.read(content_len) if content_len > 0 else b""
        status_code, data = _route_request(parsed.path, parsed.query, body_bytes)
        self._send_json_response(status_code, data)


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8088"))
    server = HTTPServer(("0.0.0.0", port), CompanionHTTPHandler)
    print(f"ΔVRØ HOUSE Python Companion listening on http://0.0.0.0:{port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
