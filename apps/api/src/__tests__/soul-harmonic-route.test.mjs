import assert from 'node:assert/strict';
import test from 'node:test';
import Fastify from 'fastify';
import { registerSoulHarmonicRoute } from '../../dist/soul-harmonic-route.js';

const safe = {
  actionId: 'd11-d12-sgi-test',
  humanAuthorityVerified: true,
  humanConsentVerified: true,
  bodyEvidenceObserved: true,
  spiritEvidenceObserved: true,
  soulEvidenceObserved: true,
  presenceImpact: 0.9,
  mentalWellbeingImpact: 0.9,
  culturalVitalityImpact: 0.9,
  harmRisk: 0.05,
};

test('Soul harmonic gate preserves verified, divergent, unknown, and no-execution states', async () => {
  const app = Fastify();
  registerSoulHarmonicRoute(app);

  const verified = await app.inject({
    method: 'POST',
    url: '/v1/house/soul/preflight',
    payload: safe,
  });
  assert.equal(verified.statusCode, 200);
  assert.equal(verified.json().status, 'VERIFIED');
  assert.equal(verified.json().execution, 'NOT_EXECUTED');
  assert.equal(verified.json().ledgerMutation, false);

  const divergent = await app.inject({
    method: 'POST',
    url: '/api/v1/house/soul/preflight',
    payload: { ...safe, harmRisk: 0.9 },
  });
  assert.equal(divergent.statusCode, 422);
  assert.equal(divergent.json().status, 'DIVERGENT');

  const unknown = await app.inject({
    method: 'POST',
    url: '/v1/house/soul/preflight',
    payload: { ...safe, soulEvidenceObserved: null },
  });
  assert.equal(unknown.statusCode, 503);
  assert.equal(unknown.json().status, 'UNKNOWN');

  await app.close();
});
