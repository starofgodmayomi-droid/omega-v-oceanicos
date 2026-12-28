#!/usr/bin/env python3
"""Stdlib unit tests for the Souls Eyes bridge (no network, no server)."""

from __future__ import annotations

import unittest

from souls_eyes_bridge import compute_kai_hash, dav_tensor_count, verify_record


class DavTensorTests(unittest.TestCase):
    def test_tensor_count_formula(self) -> None:
        self.assertEqual(dav_tensor_count(2), 2 * 16 * 1)
        self.assertEqual(dav_tensor_count(3), 2 * 81 * 2)
        self.assertEqual(dav_tensor_count(64), 2 * (64 ** 4) * 63)

    def test_tensor_count_rejects_out_of_range_and_non_int(self) -> None:
        for bad in (1, 0, -3, 65, 2.5, True, "3", None):
            with self.assertRaises(ValueError):
                dav_tensor_count(bad)  # type: ignore[arg-type]


class VerifyRecordTests(unittest.TestCase):
    def _record(self) -> dict:
        record = {"N": 3, "intent": "observe water flow", "observation": "pressure steady"}
        record["kaiHash"] = compute_kai_hash(record)
        return record

    def test_verified_when_hash_matches(self) -> None:
        result = verify_record(self._record())
        self.assertEqual(result["status"], "VERIFIED")
        self.assertEqual(result["davTensorCount"], 324)
        self.assertEqual(result["execution"], "NOT_EXECUTED")

    def test_divergent_when_tampered(self) -> None:
        record = self._record()
        record["observation"] = "pressure spiked"
        result = verify_record(record)
        self.assertEqual(result["status"], "DIVERGENT")
        self.assertEqual(result["execution"], "NOT_EXECUTED")

    def test_unknown_when_hash_or_n_missing(self) -> None:
        self.assertEqual(verify_record({"N": 3})["status"], "UNKNOWN")
        self.assertEqual(verify_record({"N": 1, "kaiHash": "0" * 64})["status"], "UNKNOWN")
        self.assertEqual(verify_record("not-an-object")["status"], "UNKNOWN")


if __name__ == "__main__":
    unittest.main()
