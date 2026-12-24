import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSaosFlow, ease } from '../../apps/api/src/saos-flow-route.ts';

test('SAOS flow is a stored map and does not claim VERIFIED', () => {
  const body = buildSaosFlow('2026-12-24T10:56:00.000Z');
  assert.equal(body.success, true);
  assert.equal(body.status, 'NOT_EXECUTED');
  assert.equal(body.timestamp, '2026-12-24T10:56:00.000Z');
  assert.equal(body.saos.growth.ease, Math.round(ease(0.65) * 1000) / 1000);
  assert.equal(body.saos.equations.davInvariantN8, 57344);
  assert.equal(body.saos.equations.davInvariantSource, 'closed-formula');
  assert.equal(body.saos.topology.environments.length, 6);
  assert.equal(body.saos.housePositioning.length, 10);
  assert.ok(body.saos.topology.environments.every((environment) => environment.status === 'NOT_EXECUTED'));
  assert.ok(body.saos.housePositioning.every((tier) => tier.status === 'NOT_EXECUTED'));
  assert.equal(body.saos.evidenceBoundary.includes('nothing here is VERIFIED'), true);
});
