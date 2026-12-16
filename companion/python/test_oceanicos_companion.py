import asyncio
import base64
import http.client
import io
import json
import struct
import threading
import unittest
import wave
from http.server import HTTPServer

from main import (
    CompanionHTTPHandler,
    app as asgi_app,
    compute_tensor_dav,
    compute_voice_bridge,
    compute_voice_synthesis,
    resolve_voice_synthesis_params,
)
from oceanicos_companion import GENESIS_HASH, _ledger_hash, inspect_record, verify_ledger_chain


class CompanionContractTests(unittest.TestCase):
    def test_returns_structured_non_executing_recommendation(self):
        decision = inspect_record(
            {
                "decisionSummary": "Review signed evidence",
                "action": "report",
                "reasonCode": "ATTESTATION_REVIEW",
                "evidenceRefs": ["att-1", "obs-1"],
                "confidence": 0.95,
            }
        )
        self.assertEqual(decision.result, "RECOMMENDATION_ONLY")
        self.assertEqual(decision.evidenceRefs, ("att-1", "obs-1"))
        self.assertFalse(decision.executed)
        self.assertTrue(decision.authorizationRequired)
        self.assertIn("no shell or remote execution", decision.limitations)

    def test_rejects_unsupported_action(self):
        with self.assertRaisesRegex(ValueError, "action must be one of"):
            inspect_record({"action": "shell", "decisionSummary": "not allowed"})

    def test_rejects_unbounded_input(self):
        with self.assertRaisesRegex(ValueError, "top-level keys"):
            inspect_record({str(index): index for index in range(65)})

    def test_rejects_invalid_confidence(self):
        with self.assertRaisesRegex(ValueError, "between 0 and 1"):
            inspect_record({"confidence": 2, "decisionSummary": "invalid"})

    def _chain(self):
        entries = []
        previous = GENESIS_HASH
        for index, data in enumerate(
            ({"message": "Ω∞v"}, {"message": "second", "ok": True}), start=1
        ):
            entry = {
                "id": index,
                "type": "OBSERVATION",
                "data": data,
                "recordedAt": f"2026-09-15T17:00:0{index}.000Z",
                "hash": "",
                "previousHash": previous,
            }
            entry["hash"] = _ledger_hash(entry)
            entries.append(entry)
            previous = entry["hash"]
        return entries

    def test_verifies_valid_hash_chain(self):
        self.assertEqual(
            verify_ledger_chain(self._chain()),
            {"valid": True, "checked": 2, "reason": "ledger links and hashes verified"},
        )

    def test_rejects_tampered_data_and_broken_link(self):
        tampered = self._chain()
        tampered[0]["data"]["message"] = "forged"
        result = verify_ledger_chain(tampered)
        self.assertFalse(result["valid"])
        self.assertEqual(result["brokenAt"], 1)
        self.assertIn("hash", result["reason"])

        broken = self._chain()
        broken[1]["previousHash"] = GENESIS_HASH
        result = verify_ledger_chain(broken)
        self.assertFalse(result["valid"])
        self.assertEqual(result["brokenAt"], 2)
        self.assertIn("previousHash", result["reason"])


def _estimate_zero_crossing_hz(audio_data_uri: str) -> float:
    prefix = "data:audio/wav;base64,"
    assert audio_data_uri.startswith(prefix)
    raw = base64.b64decode(audio_data_uri[len(prefix):])
    with wave.open(io.BytesIO(raw), "rb") as wav:
        rate = wav.getframerate()
        frames = wav.readframes(wav.getnframes())
    samples = struct.unpack(f"<{len(frames) // 2}h", frames)
    rising = sum(1 for i in range(1, len(samples)) if samples[i - 1] <= 0 < samples[i])
    return (rising * rate) / len(samples)


class MainEngineTests(unittest.TestCase):
    def test_compute_tensor_dav_invariants_and_invalid_size(self):
        for n, expected_checksum in ((4, 1536), (6, 12960), (8, 57344)):
            res = compute_tensor_dav(n)
            self.assertEqual(res["status"], "VERIFIED")
            self.assertEqual(res["invariants"]["checksum"], expected_checksum)
            self.assertEqual(len(res["sha256"]), 64)
        with self.assertRaisesRegex(ValueError, "Unsupported tensor size"):
            compute_tensor_dav(5)

    def test_voice_synthesis_generates_requested_pitch_and_distinct_hashes(self):
        soul = compute_voice_synthesis(432, "Soul AI")
        weaver = compute_voice_synthesis(528, "Truth Weaver")
        self.assertEqual(soul["frequencyHz"], 432)
        self.assertEqual(weaver["frequencyHz"], 528)
        self.assertEqual(weaver["organ"], "Truth Weaver")
        self.assertNotEqual(soul["sha256"], weaver["sha256"])
        self.assertAlmostEqual(_estimate_zero_crossing_hz(soul["audioDataUri"]), 432.0, delta=3.0)
        self.assertAlmostEqual(_estimate_zero_crossing_hz(weaver["audioDataUri"]), 528.0, delta=3.0)

    def test_resolve_voice_synthesis_params_validates_bounds(self):
        self.assertEqual(resolve_voice_synthesis_params(""), (432, "Soul AI"))
        self.assertEqual(resolve_voice_synthesis_params("organ=Truth%20Weaver"), (528, "Truth Weaver"))
        self.assertEqual(
            resolve_voice_synthesis_params("organ=The%20General&frequencyHz=639"),
            (639, "The General"),
        )
        self.assertEqual(
            resolve_voice_synthesis_params("", b'{"organ":"Human Root","frequencyHz":741}'),
            (741, "Human Root"),
        )
        with self.assertRaisesRegex(ValueError, "outside valid bounds"):
            resolve_voice_synthesis_params("frequencyHz=9999")
        with self.assertRaisesRegex(ValueError, "integer"):
            resolve_voice_synthesis_params("frequencyHz=abc")
        with self.assertRaisesRegex(ValueError, "1..64 characters"):
            resolve_voice_synthesis_params("organ=%20%20")

    def test_asgi_routes_support_get_post_and_fail_closed_400(self):
        async def call_asgi(method: str, path: str, query: str = "", body: bytes = b""):
            sent = []
            scope = {"type": "http", "method": method, "path": path, "query_string": query.encode("utf-8")}
            chunks = [{"type": "http.request", "body": body, "more_body": False}]

            async def receive():
                return chunks.pop(0) if chunks else {"type": "http.disconnect"}

            async def send(msg):
                sent.append(msg)

            await asgi_app(scope, receive, send)
            return sent[0]["status"], json.loads(sent[1]["body"].decode("utf-8"))

        status, payload = asyncio.run(
            call_asgi("GET", "/voice/synthesize", "organ=Truth%20Weaver&frequencyHz=528")
        )
        self.assertEqual(status, 200)
        self.assertEqual(payload["organ"], "Truth Weaver")
        self.assertEqual(payload["frequencyHz"], 528)
        self.assertAlmostEqual(_estimate_zero_crossing_hz(payload["audioDataUri"]), 528.0, delta=3.0)

        status_bad, payload_bad = asyncio.run(
            call_asgi("POST", "/api/voice/synthesize", "", b'{"frequencyHz":50}')
        )
        self.assertEqual(status_bad, 400)
        self.assertEqual(payload_bad["status"], "UNKNOWN")

    def test_standalone_http_server_round_trip(self):
        server = HTTPServer(("127.0.0.1", 0), CompanionHTTPHandler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            port = server.server_address[1]
            conn = http.client.HTTPConnection("127.0.0.1", port, timeout=3)
            try:
                conn.request("GET", "/voice/synthesize?organ=Human%20Root&frequencyHz=741")
                resp = conn.getresponse()
                self.assertEqual(resp.status, 200)
                data = json.loads(resp.read().decode("utf-8"))
                self.assertEqual(data["organ"], "Human Root")
                self.assertEqual(data["frequencyHz"], 741)

                conn.request(
                    "POST",
                    "/api/voice/synthesize",
                    body=b'{"organ":"Truth Weaver","frequencyHz":528}',
                    headers={"Content-Type": "application/json"},
                )
                post_resp = conn.getresponse()
                self.assertEqual(post_resp.status, 200)
                post_data = json.loads(post_resp.read().decode("utf-8"))
                self.assertEqual(post_data["organ"], "Truth Weaver")
                self.assertEqual(post_data["frequencyHz"], 528)
            finally:
                conn.close()

            bridge = compute_voice_bridge()
            self.assertEqual(bridge["status"], "VERIFIED")
        finally:
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    unittest.main()
