import assert from 'node:assert/strict';
import test from 'node:test';
import { createTensorDav, verifyTensorDav, type TensorDavPayload } from '../../packages/verification/src/tensor-dav.ts';
import { DavDivergenceError, verifyAndAttestDav } from '../../packages/verification/src/kaiShield.ts';

const checksums = new Map([[4, 1536], [6, 12960], [8, 57344]]);
const SIGNING_KEY = 'omega-dav-test-signing-key-32chars-min';

function projection(size: 4 | 6 | 8, tamper = false): number[][] {
  const values = Array.from({ length: size * size }, (_, row) =>
    Array.from({ length: size * size }, (_, column) => {
      const i = Math.floor(row / size);
      const j = row % size;
      const k = Math.floor(column / size);
      const l = column % size;
      return i + j + k + l;
    }),
  );
  if (tamper) values[0]![0] = 99;
  return values;
}

function companionResponse(size: 4 | 6 | 8, tamper = false): Response {
  return new Response(JSON.stringify({
    success: true,
    status: 'VERIFIED',
    size,
    values: projection(size, tamper),
    invariants: { checksum: tamper ? 1 : checksums.get(size) },
  }), { status: 200, headers: { 'content-type': 'application/json' } });
}

for (const size of [4, 6, 8] as const) {
  test(`tensor DAV ${size} produces verified ${size ** 2}×${size ** 2} projection`, () => {
    const result = createTensorDav(size);
    assert.equal(result.status, 'VERIFIED');
    if (result.status !== 'VERIFIED') return;
    assert.equal(result.payload.values.length, size ** 2);
    assert.ok(result.payload.values.every((row) => row.length === size ** 2));
    assert.deepEqual(result.payload.invariants, {
      min: 0,
      max: 4 * (size - 1),
      mean: 2 * (size - 1),
      checksum: checksums.get(size),
    });
    assert.match(result.sha256, /^[a-f0-9]{64}$/);
    assert.equal(verifyTensorDav(result.payload).status, 'VERIFIED');
  });
}

test('tensor DAV rejects a divergent cell without issuing a verified receipt', () => {
  const result = createTensorDav(4);
  assert.equal(result.status, 'VERIFIED');
  if (result.status !== 'VERIFIED') return;
  const candidate: TensorDavPayload = structuredClone(result.payload);
  candidate.values[0]![0] = 99;
  const verification = verifyTensorDav(candidate);
  assert.equal(verification.status, 'DIVERGENT');
  if (verification.status === 'DIVERGENT') {
    assert.ok(verification.issues.includes('tensor values diverge from i + j + k + l'));
  }
});

test('tensor DAV rejects a divergent invariant', () => {
  const result = createTensorDav(6);
  assert.equal(result.status, 'VERIFIED');
  if (result.status !== 'VERIFIED') return;
  const candidate: TensorDavPayload = structuredClone(result.payload);
  candidate.invariants.checksum += 1;
  assert.equal(verifyTensorDav(candidate).status, 'DIVERGENT');
});

test('KAI shield attests N=4,6,8 and rejects a tampered matrix without writing the ledger', () => {
  for (const size of [4, 6, 8] as const) {
    const receipt = verifyAndAttestDav({
      n: size,
      values: projection(size),
      signingKey: SIGNING_KEY,
      now: new Date('2026-11-20T21:00:00.000Z'),
    });
    assert.equal(receipt.status, 'VERIFIED');
    assert.equal(receipt.checksum, checksums.get(size));
    assert.match(receipt.hash, /^[a-f0-9]{64}$/);
  }
  assert.throws(
    () => verifyAndAttestDav({ n: 8, values: projection(8, true), signingKey: SIGNING_KEY }),
    (error: unknown) => error instanceof DavDivergenceError && error.statusCode === 422,
  );
});

test('Fastify serves both read-only tensor paths and preserves kai_ledger.json', async () => {
  const { mkdtempSync, readFileSync, rmSync } = await import('node:fs');
  const { join } = await import('node:path');
  const { tmpdir } = await import('node:os');
  const { createApp } = await import('../../apps/api/dist/index.js');
  const directory = mkdtempSync(join(tmpdir(), 'tensor-dav-api-'));
  const ledgerPath = join(process.cwd(), 'kai_ledger.json');
  const before = readFileSync(ledgerPath, 'utf8');
  const companionFetch: typeof fetch = async (input) => {
    const size = Number(String(input).split('/').at(-1));
    assert.ok(size === 4 || size === 6 || size === 8);
    return companionResponse(size);
  };
  const app = createApp(join(directory, 'api.db'), false, {
    tensorCompanionFetch: companionFetch,
    tensorCompanionUrl: 'http://127.0.0.1:8088',
    tensorSigningKey: SIGNING_KEY,
  });
  try {
    await app.ready();
    const requests = ['/tensor/4', '/api/tensor/4', '/api/tensor/6', '/api/tensor/8'];
    for (const path of requests) {
      const response = await app.inject({ method: 'GET', url: path });
      assert.equal(response.statusCode, 200, `${path} should return 200`);
      const body = response.json() as {
        status: string;
        sha256: string;
        invariants: { checksum: number };
        receipt: { checksum: number; status: string; hash: string };
        ledgerAppend: string;
      };
      const size = Number(path.split('/').at(-1));
      assert.equal(body.status, 'VERIFIED');
      assert.match(body.sha256, /^[a-f0-9]{64}$/);
      assert.equal(body.invariants.checksum, checksums.get(size));
      assert.equal(body.receipt.checksum, checksums.get(size));
      assert.equal(body.receipt.status, 'VERIFIED');
      assert.equal(body.receipt.hash, body.sha256);
      assert.equal(body.ledgerAppend, 'NOT_EXECUTED');
    }
    const invalid = await app.inject({ method: 'GET', url: '/tensor/5' });
    assert.equal(invalid.statusCode, 400);
    assert.equal(invalid.json().status, 'UNKNOWN');
    assert.equal(readFileSync(ledgerPath, 'utf8'), before, 'ordinary GET requests must not mutate the KAI ledger');
  } finally {
    await app.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('Fastify returns 422 for a tampered companion matrix and 503 when the companion is offline', async () => {
  const { mkdtempSync, readFileSync, rmSync } = await import('node:fs');
  const { join } = await import('node:path');
  const { tmpdir } = await import('node:os');
  const { createApp } = await import('../../apps/api/dist/index.js');
  const directory = mkdtempSync(join(tmpdir(), 'tensor-dav-fail-'));
  const ledgerPath = join(process.cwd(), 'kai_ledger.json');
  const before = readFileSync(ledgerPath, 'utf8');
  const tampered = createApp(join(directory, 'tampered.db'), false, {
    tensorCompanionFetch: async () => companionResponse(8, true),
    tensorSigningKey: SIGNING_KEY,
  });
  const offline = createApp(join(directory, 'offline.db'), false, {
    tensorCompanionFetch: async () => {
      throw new Error('connect ECONNREFUSED 127.0.0.1:8088');
    },
    tensorSigningKey: SIGNING_KEY,
  });
  try {
    const divergent = await tampered.inject({ method: 'GET', url: '/api/tensor/8' });
    assert.equal(divergent.statusCode, 422);
    assert.equal(divergent.json().status, 'DIVERGENT');
    const unknown = await offline.inject({ method: 'GET', url: '/api/tensor/8' });
    assert.equal(unknown.statusCode, 503);
    assert.equal(unknown.json().status, 'UNKNOWN');
    assert.equal(unknown.json().error, 'COMPANION_OFFLINE');
    assert.equal(readFileSync(ledgerPath, 'utf8'), before, 'failed reads must not mutate the KAI ledger');
  } finally {
    await tampered.close();
    await offline.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
