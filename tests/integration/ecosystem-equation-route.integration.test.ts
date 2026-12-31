import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../apps/api/dist/index.js';

const outwardSurface = (overrides: Record<string, unknown> = {}) => ({
  id: 'body-law',
  path: 'ECOSYSTEM_BODY.md',
  role: 'contract',
  evidence: 'fixpoint read from the checkout',
  scam: false,
  authority: 1,
  required: 1,
  expected: 'Expected ≡ Observed',
  observed: 'Expected ≡ Observed',
  ...overrides,
});

test('GET /v1/ecosystem/equation attests the in-process law fold through the taproot kernel', async () => {
  const app = createApp(':memory:', false);
  try {
    await app.ready();
    const response = await app.inject({ method: 'GET', url: '/v1/ecosystem/equation' });
    assert.equal(response.statusCode, 200);
    const body = response.json();

    assert.equal(body.compression.status, 'COMPRESSED');
    assert.equal(body.taproot.status, 'VERIFIED');
    assert.equal(body.taproot.halt, null);
    assert.equal(body.taproot.execution, 'NOT_EXECUTED');
    assert.equal(body.taproot.ledgerMutation, false);
    assert.equal(body.taproot.steps.length, 5);
    assert.equal(body.taproot.steps.find((step: any) => step.step === 'EXECUTE').status, 'NOT_EXECUTED');
    assert.match(body.taproot.anchorDigest, /^[0-9a-f]{64}$/);
  } finally {
    await app.close();
  }
});

test('POST /v1/ecosystem/equation attests a compressed ring and reports a halt faithfully', async () => {
  const app = createApp(':memory:', false);
  try {
    await app.ready();
    const compressed = await app.inject({
      method: 'POST',
      url: '/v1/ecosystem/equation',
      payload: { surfaces: [outwardSurface()] },
    });
    assert.equal(compressed.statusCode, 200);
    const compressedBody = compressed.json();
    assert.equal(compressedBody.status, 'COMPRESSED');
    assert.equal(compressedBody.taproot.status, 'VERIFIED');
    assert.equal(compressedBody.taproot.halt, null);
    assert.match(compressedBody.taproot.anchorDigest, /^[0-9a-f]{64}$/);

    // A surface that does not reconcile halts the fold; the record still attests what it read.
    const halted = await app.inject({
      method: 'POST',
      url: '/v1/ecosystem/equation',
      payload: {
        surfaces: [
          outwardSurface(),
          outwardSurface({ id: 'divergent-surface', path: 'docs/DIVERGENT.md', expected: 'a', observed: 'b' }),
        ],
      },
    });
    assert.equal(halted.statusCode, 200);
    const haltedBody = halted.json();
    assert.equal(haltedBody.status, 'HALTED');
    assert.equal(haltedBody.compression.halt.verdict, 'DIVERGENT');
    assert.equal(haltedBody.taproot.status, 'VERIFIED');
    assert.notEqual(haltedBody.taproot.anchorDigest, compressedBody.taproot.anchorDigest);

    // A refused fold has no body to recompute, so the record fails closed at VERIFY.
    const refused = await app.inject({
      method: 'POST',
      url: '/v1/ecosystem/equation',
      payload: { surfaces: [] },
    });
    assert.equal(refused.statusCode, 400);
    const refusedBody = refused.json();
    assert.equal(refusedBody.status, 'INVALID');
    assert.equal(refusedBody.taproot.status, 'UNKNOWN');
    assert.equal(refusedBody.taproot.halt, 'VERIFY');
    assert.equal(refusedBody.taproot.anchorDigest, null);
  } finally {
    await app.close();
  }
});

test('POST /v1/ecosystem/equation/expand attests a restored ring and a refused one', async () => {
  const app = createApp(':memory:', false);
  try {
    await app.ready();
    const compressed = await app.inject({
      method: 'POST',
      url: '/v1/ecosystem/equation',
      payload: { surfaces: [outwardSurface()] },
    });
    const compression = compressed.json().compression;

    const expanded = await app.inject({
      method: 'POST',
      url: '/v1/ecosystem/equation/expand',
      payload: { compression },
    });
    assert.equal(expanded.statusCode, 200);
    const expandedBody = expanded.json();
    assert.equal(expandedBody.status, 'EXPANDED');
    assert.equal(expandedBody.digest, compression.digest);
    assert.equal(expandedBody.taproot.status, 'VERIFIED');
    assert.equal(expandedBody.taproot.halt, null);

    // A body that does not restore itself is DIVERGENT: the record contradicts its claim.
    const tampered = await app.inject({
      method: 'POST',
      url: '/v1/ecosystem/equation/expand',
      payload: { compression: { ...compression, digest: '0'.repeat(64) } },
    });
    assert.equal(tampered.statusCode, 400);
    const tamperedBody = tampered.json();
    assert.equal(tamperedBody.status, 'INVALID');
    assert.equal(tamperedBody.issues[0].code, 'DIGEST_MISMATCH');
    assert.equal(tamperedBody.taproot.status, 'DIVERGENT');
    assert.equal(tamperedBody.taproot.halt, 'VERIFY');
  } finally {
    await app.close();
  }
});
