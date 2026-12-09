import unittest

from main import compute_tensor_dav


class TensorDavObserverTests(unittest.TestCase):
    def test_supported_sizes_match_projection_and_invariants(self):
        expected_checksums = {4: 1536, 6: 12960, 8: 57344}

        for size, checksum in expected_checksums.items():
            with self.subTest(size=size):
                payload = compute_tensor_dav(size)
                self.assertTrue(payload["success"])
                self.assertEqual(payload["status"], "VERIFIED")
                self.assertEqual(payload["size"], size)
                self.assertEqual(payload["projection"]["rows"], size * size)
                self.assertEqual(payload["projection"]["columns"], size * size)
                self.assertEqual(payload["invariants"]["min"], 0)
                self.assertEqual(payload["invariants"]["max"], 4 * (size - 1))
                self.assertEqual(payload["invariants"]["mean"], 2 * (size - 1))
                self.assertEqual(payload["invariants"]["checksum"], checksum)
                self.assertEqual(len(payload["values"]), size * size)
                self.assertEqual(len(payload["values"][0]), size * size)
                self.assertEqual(payload["values"][0][0], 0)
                self.assertEqual(payload["values"][-1][-1], 4 * (size - 1))
                self.assertRegex(payload["sha256"], r"^[0-9a-f]{64}$")

    def test_unsupported_size_fails_closed(self):
        with self.assertRaises(ValueError):
            compute_tensor_dav(5)


if __name__ == "__main__":
    unittest.main()
