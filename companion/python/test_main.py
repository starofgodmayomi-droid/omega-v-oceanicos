import asyncio
import json
import unittest

import main


class TensorOnlyHttpCompanionTests(unittest.TestCase):
    def test_tensor_checksums_and_receipts(self):
        expected = {4: 1536, 6: 12960, 8: 57344}
        for size, checksum in expected.items():
            payload = main.compute_tensor_dav(size)
            self.assertEqual(payload["status"], "VERIFIED")
            self.assertEqual(payload["invariants"]["checksum"], checksum)
            self.assertRegex(payload["sha256"], r"^[0-9a-f]{64}$")

    def test_http_surface_is_tensor_only(self):
        async def call(path):
            events = []

            async def receive():
                return {"type": "http.request", "body": b"", "more_body": False}

            async def send(event):
                events.append(event)

            await main.app({"type": "http", "method": "GET", "path": path}, receive, send)
            return events

        health = asyncio.run(call("/health"))
        self.assertEqual(health[0]["status"], 200)
        self.assertIn(b'"surface": "tensor-only"', health[1]["body"])

        voice = asyncio.run(call("/voice"))
        self.assertEqual(voice[0]["status"], 404)
        self.assertIn(b"NOT_FOUND", voice[1]["body"])


if __name__ == "__main__":
    unittest.main()
