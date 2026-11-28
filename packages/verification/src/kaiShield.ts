import { createHmac } from 'node:crypto';

export const DAV_TENSOR_SIZES = [4, 6, 8] as const;
export type DavTensorSize = (typeof DAV_TENSOR_SIZES)[number];

export type DavAttestationReceipt = {
  timestamp: string;
  n: DavTensorSize;
  checksum: number;
  status: 'VERIFIED';
  hash: string;
};

export class DavDivergenceError extends Error {
  readonly statusCode = 422;
  readonly code = 'DIVERGENT';
  readonly expected: number;
  readonly observed: number;

  constructor(expected: number, observed: number) {
    super(`checksum ${observed} !== ${expected}`);
    this.name = 'DavDivergenceError';
    this.expected = expected;
    this.observed = observed;
  }
}

export class DavAttestationUnavailable extends Error {
  readonly statusCode = 503;
  readonly code = 'UNKNOWN';

  constructor(message: string) {
    super(message);
    this.name = 'DavAttestationUnavailable';
  }
}

export function expectedDavChecksum(n: DavTensorSize): number {
  return 2 * n ** 4 * (n - 1);
}

function isSize(value: number): value is DavTensorSize {
  return value === 4 || value === 6 || value === 8;
}

/**
 * Independently recomputes the received 2D projection.
 * A checksum or cell mismatch throws 422 DIVERGENT.
 * This function does not read or write kai_ledger.json.
 */
export function verifyAndAttestDav(input: {
  n: number;
  values: unknown;
  signingKey?: string;
  now?: Date;
}): DavAttestationReceipt {
  if (!isSize(input.n)) {
    throw new DavAttestationUnavailable('UNKNOWN_TENSOR_SIZE');
  }
  const n = input.n;
  const width = n * n;
  if (!Array.isArray(input.values) || input.values.length !== width) {
    throw new DavDivergenceError(expectedDavChecksum(n), Number.NaN);
  }

  let observed = 0;
  for (let row = 0; row < width; row += 1) {
    const line = input.values[row];
    if (!Array.isArray(line) || line.length !== width) {
      throw new DavDivergenceError(expectedDavChecksum(n), observed);
    }
    const i = Math.floor(row / n);
    const j = row % n;
    for (let column = 0; column < width; column += 1) {
      const cell = line[column];
      const k = Math.floor(column / n);
      const l = column % n;
      const expectedCell = i + j + k + l;
      if (typeof cell !== 'number' || !Number.isInteger(cell) || cell !== expectedCell) {
        const partial = Number.isFinite(observed) ? observed : 0;
        throw new DavDivergenceError(expectedDavChecksum(n), partial + (typeof cell === 'number' ? cell : 0));
      }
      observed += cell;
    }
  }

  const expected = expectedDavChecksum(n);
  if (observed !== expected) throw new DavDivergenceError(expected, observed);

  const signingKey = input.signingKey ?? process.env.OMEGA_SIGNING_KEY ?? '';
  if (signingKey.trim().length < 32) {
    throw new DavAttestationUnavailable('ATTESTATION_KEY_UNAVAILABLE');
  }

  const timestamp = (input.now ?? new Date()).toISOString();
  const attested = JSON.stringify({ checksum: expected, n, status: 'VERIFIED', timestamp });
  const hash = createHmac('sha256', signingKey).update(attested).digest('hex');
  return { timestamp, n, checksum: expected, status: 'VERIFIED', hash };
}
