export type SupportedDavSize = 4 | 6 | 8;

/**
 * Σ — KAI Shield Mathematical Law Holder.
 * Computes exact hypercube tensor entry `T[i,j,k,l] = i + j + k + l` (`T[0,0,0,0] = 0`)
 * and verifies exact analytical checksum `2 * N^4 * (N - 1)`.
 */
export function computeTensorOrigin(): 0 {
  return 0;
}

export function expectedDavChecksum(n: SupportedDavSize): number {
  return 2 * Math.pow(n, 4) * (n - 1);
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
