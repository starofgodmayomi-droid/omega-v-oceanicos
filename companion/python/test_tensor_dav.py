import unittest

from main import ChecksumDivergence, compute_tensor_dav, verify_observed_checksum


class TensorDavCompanionTests(unittest.TestCase):
    def test_verified_checksums(self):
        expected = {4: 1536, 6: 12960, 8: 57344}
        for size, checksum in expected.items():
            payload = compute_tensor_dav(size)
            self.assertEqual(payload["status"], "VERIFIED")
            self.assertEqual(payload["invariants"]["checksum"], checksum)
            self.assertEqual(verify_observed_checksum(payload["values"], size), checksum)
            self.assertEqual(len(payload["values"]), size * size)
            self.assertEqual(len(payload["values"][0]), size * size)

    def test_tampered_matrix_is_divergent(self):
        payload = compute_tensor_dav(8)
        payload["values"][0][0] = 99
        with self.assertRaises(ChecksumDivergence) as caught:
            verify_observed_checksum(payload["values"], 8)
        self.assertEqual(caught.exception.expected, 57344)
        self.assertNotEqual(caught.exception.observed, 57344)


if __name__ == "__main__":
    unittest.main()
