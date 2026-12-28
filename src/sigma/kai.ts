import crypto from 'node:crypto';

export type SupportedDavSize = 4 | 6 | 8;

export const INVARIANT_N4 = 1536 as const;
export const ORIGIN_T0 = 0 as const;

/**
 * Σ — KAI Shield Mathematical Law Holder.
 * Computes exact hypercube tensor entry `T[i,j,k,l] = i + j + k + l` (`T[0,0,0,0] = 0`)
 * and verifies exact analytical checksum `2 * N^4 * (N - 1)`.
 */
export function computeTensorOrigin(): 0 {
  return ORIGIN_T0;
}

export function tensorDimension(n: number): number {
  return 2 * Math.pow(n, 4) * (n - 1);
}

export function expectedDavChecksum(n: SupportedDavSize): number {
  return tensorDimension(n);
}

export function verifyInvariantLaw(): {
  n4: number;
  n6: number;
  n8: number;
  t0: 0;
  verified: boolean;
} {
  const n4 = tensorDimension(4);
  const n6 = tensorDimension(6);
  const n8 = tensorDimension(8);
  return {
    n4,
    n6,
    n8,
    t0: ORIGIN_T0,
    verified: n4 === 1536 && n6 === 12960 && n8 === 57344 && ORIGIN_T0 === 0,
  };
}

export function validateLedgerEntry(payload: unknown): string {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('KAI_SHIELD: Invalid ledger schema. Raw JSON rejected.');
  }
  return crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

export function verifyDavChecksum(n: SupportedDavSize): {
  size: SupportedDavSize;
  origin: 0;
  checksum: number;
  status: 'VERIFIED';
} {
  let sum = 0;
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      for (let k = 0; k < n; k += 1) {
        for (let l = 0; l < n; l += 1) {
          sum += i + j + k + l;
        }
      }
    }
  }
  const formula = expectedDavChecksum(n);
  if (sum !== formula) {
    throw new Error(`DIVERGENT: DAV checksum ${sum} !== ${formula} for N=${n}`);
  }
  return { size: n, origin: computeTensorOrigin(), checksum: sum, status: 'VERIFIED' };
}
