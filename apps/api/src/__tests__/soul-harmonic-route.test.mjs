import assert from 'node:assert/strict';
import test from 'node:test';
import Fastify from 'fastify';
import { registerSoulHarmonicRoute } from '../../dist/soul-harmonic-route.js';

const safeBody = {
  actionId: 'D11-D12-civic-test',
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

test('D13 SOUL route fails closed and never executes', async () => {
  const fastify = Fastify();
  registerSoulHarmonicRoute(fastify);

  const allowed = await fastify.inject({
    method: 'POST',
    url: '/v1/house/soul/preflight',
    payload: safeBody,
  });
  assert.equal(allowed.statusCode, 200);
  assert.equal(allowed.json().status, 'UNKNOWN');
  assert.deepEqual(allowed.json().reasons, ['CALLER_DECLARED_NOT_SOUL_EVIDENCE']);
  assert.equal(allowed.json().execution, 'NOT_EXECUTED');
  assert.equal(allowed.json().ledgerMutation, false);

  const divergent = await fastify.inject({
    method: 'POST',
    url: '/v1/house/soul/preflight',
    payload: { ...safeBody, harmRisk: 0.9 },
  });
  assert.equal(divergent.statusCode, 422);
  assert.equal(divergent.json().status, 'DIVERGENT');

  const unknown = await fastify.inject({
    method: 'POST',
    url: '/v1/house/soul/preflight',
    payload: { ...safeBody, soulEvidenceObserved: null },
  });
  assert.equal(unknown.statusCode, 503);
  assert.equal(unknown.json().status, 'UNKNOWN');

  await fastify.close();
});
