/**
 * Σ KAI SHIELD — re-export only.
 * The checksum law lives in ONE_FILE_OS.js. This module does not recompute it.
 * Law: checksum = 2·N⁴·(N-1). T[0,0,0,0] = 0, not 1.
 */
import {
  DAV_SIZES,
  buildTensor,
  expectedChecksum,
  projectTensor,
  verifyTensor,
} from "../../ONE_FILE_OS.js";

export { DAV_SIZES, buildTensor, expectedChecksum, projectTensor, verifyTensor };

export const LAW = "checksum = 2·N⁴·(N-1)";
export const CELL_ORIGIN = 0 as const;

const RECEIPT_STATUSES = new Set(["VERIFIED", "DIVERGENT", "UNKNOWN", "NOT_EXECUTED"]);
const SHA256_HEX = /^[0-9a-f]{64}$/i;

export function verifyInvariantLaw(): {
  n4: number;
  n6: number;
  n8: number;
  t0: 0;
  verified: boolean;
} {
  const n4 = expectedChecksum(4);
  const n6 = expectedChecksum(6);
  const n8 = expectedChecksum(8);
  const tensor4 = buildTensor(4);
  return {
    n4,
    n6,
    n8,
    t0: CELL_ORIGIN,
    verified:
      n4 === 1536 &&
      n6 === 12960 &&
      n8 === 57344 &&
      tensor4.t[0] === 0 &&
      tensor4.checksum === 1536,
  };
}

export function validateLedgerEntry(entry: unknown): boolean {
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) return false;
  const r = entry as Record<string, unknown>;
  return (
    typeof r.timestamp === "string" &&
    Number.isFinite(Date.parse(r.timestamp)) &&
    typeof r.agent_id === "string" &&
    r.agent_id.trim().length > 0 &&
    typeof r.branch === "string" &&
    r.branch.trim().length > 0 &&
    typeof r.status === "string" &&
    RECEIPT_STATUSES.has(r.status) &&
    Array.isArray(r.files_touched) &&
    (r.tests_passed === null || typeof r.tests_passed === "boolean") &&
    (r.evidence_hash === null || (typeof r.evidence_hash === "string" && SHA256_HEX.test(r.evidence_hash))) &&
    typeof r.next_delta === "string"
  );
}
