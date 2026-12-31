import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createApp } from '../../apps/api/dist/index.js';

const require = createRequire(import.meta.url);
const { composeOmiWave } = require('../../packages/mini/dist/index.js') as {
  composeOmiWave: typeof import('../../packages/mini/src/omi-wave.ts').composeOmiWave;
};

const DIGEST = /^[0-9a-f]{64}$/;

const spirit = (overrides: Record<string, unknown> = {}) => ({
  id: 'SPIRIT',
  source: 'taproot/state.json',
  status: 'VERIFIED',
  digest: 'b'.repeat(64),
  holder: 'AGENT',
  detail: 'declared hash recomputes',
  ...overrides,
});

const body = (overrides: Record<string, unknown> = {}) => ({
  id: 'BODY',
  source: 'repo/ecosystem fold',
  status: 'VERIFIED',
  digest: 'c'.repeat(64),
  holder: 'AGENT',
  detail: 'ring read',
  ...overrides,
});

const soul = (overrides: Record<string, unknown> = {}) => ({
  id: 'SOUL',
  source: 'soul-vector.ts (D13)',
  status: 'UNKNOWN',
  digest: null,
  holder: 'HUMAN',
  detail: 'held by a human',
  ...overrides,
});

test('GET /v1/house/wave composes Spirit ⊗ Body ⊗ Soul without verifying the soul', async () => {
  const app = createApp(':memory:', false);
  try {
    const response = await app.inject({ method: 'GET', url: '/v1/house/wave' });
    const wave = response.json();

    assert.equal(response.statusCode, 200);
    assert.equal(wave.name, '8B Omi Wave');
    assert.equal(wave.notation, 'SPIRIT ⊗ BODY ⊗ SOUL');
    assert.deepEqual(
      wave.axes.map((axis: any) => axis.id),
      ['SPIRIT', 'BODY', 'SOUL']
    );
    assert.equal(wave.status, 'UNKNOWN');
    assert.equal(wave.composition, 'VERIFIED');
    assert.equal(wave.reason, 'SOUL_IS_HELD_BY_A_HUMAN');
    assert.equal(wave.soulVerified, false);
    assert.equal(wave.soulHolder, 'HUMAN');
    assert.match(wave.digest, DIGEST);
    assert.equal(wave.execution, 'NOT_EXECUTED');
    assert.equal(wave.ledgerMutation, false);

    // Each axis keeps the verdict its own surface reached; the wave upgrades none.
    const byId = Object.fromEntries(wave.axes.map((axis: any) => [axis.id, axis]));
    assert.equal(byId.SPIRIT.evidence, 'DIGEST_VERIFIED');
    assert.equal(byId.BODY.evidence, 'DIGEST_VERIFIED');
    assert.equal(byId.SOUL.status, 'UNKNOWN');
    assert.equal(byId.SOUL.digest, null);
    assert.equal(byId.SOUL.evidence, 'NO_DIGEST');
    assert.equal(byId.SOUL.holder, 'HUMAN');
  } finally {
    await app.close();
  }
});

test('an axis that claims VERIFIED without a digest makes the wave DIVERGENT', () => {
  const wave = composeOmiWave([spirit({ digest: null }), body(), soul()]);
  assert.equal(wave.status, 'DIVERGENT');
  assert.equal(wave.composition, 'DIVERGENT');
  assert.equal(wave.reason, 'AXIS_WITHOUT_EVIDENCE:SPIRIT');
  assert.equal(wave.digest, null);
  assert.equal(wave.soulVerified, false);
  assert.equal(wave.execution, 'NOT_EXECUTED');
});

test('a soul digest is refused: an agent does not hold the soul', () => {
  const wave = composeOmiWave([spirit(), body(), soul({ digest: 'd'.repeat(64), status: 'VERIFIED' })]);
  assert.equal(wave.status, 'DIVERGENT');
  assert.equal(wave.reason, 'SOUL_EVIDENCE_REFUSED');
  assert.equal(wave.digest, null);

  const agentHeld = composeOmiWave([spirit(), body(), soul({ holder: 'AGENT' })]);
  assert.equal(agentHeld.status, 'DIVERGENT');
  assert.equal(agentHeld.reason, 'SOUL_EVIDENCE_REFUSED');
});

test('a missing or duplicated axis is refused instead of filled in', () => {
  const missing = composeOmiWave([spirit(), body()]);
  assert.equal(missing.status, 'DIVERGENT');
  assert.equal(missing.reason, 'AXIS_MISSING:SOUL');

  const duplicated = composeOmiWave([spirit(), spirit(), body(), soul()]);
  assert.equal(duplicated.status, 'DIVERGENT');
  assert.equal(duplicated.reason, 'AXIS_DUPLICATED:SPIRIT');

  const nothing = composeOmiWave(null);
  assert.equal(nothing.status, 'DIVERGENT');
  assert.equal(nothing.reason, 'AXES_REQUIRED');
});

test('a tampered taproot handoff makes the SPIRIT axis and the wave DIVERGENT', async () => {
  const declared = JSON.parse(readFileSync(new URL('../../taproot/state.json', import.meta.url), 'utf8'));
  const dir = mkdtempSync(join(tmpdir(), 'omega-omi-wave-'));
  const tamperedPath = join(dir, 'state.json');
  writeFileSync(tamperedPath, JSON.stringify({ ...declared, state_hash: 'a'.repeat(64) }, null, 2));

  const previous = process.env.OMEGA_TAPROOT_STATE_PATH;
  process.env.OMEGA_TAPROOT_STATE_PATH = tamperedPath;
  const app = createApp(':memory:', false);
  try {
    const response = await app.inject({ method: 'GET', url: '/api/v1/house/wave' });
    const wave = response.json();

    assert.equal(response.statusCode, 422);
    assert.equal(wave.status, 'DIVERGENT');
    assert.equal(wave.reason, 'AXIS_DIVERGENT:SPIRIT');
    const spiritAxis = wave.axes.find((axis: any) => axis.id === 'SPIRIT');
    assert.equal(spiritAxis.status, 'DIVERGENT');
    assert.equal(spiritAxis.evidence, 'MISMATCH');
    assert.equal(wave.soulVerified, false);
    assert.equal(wave.execution, 'NOT_EXECUTED');
    assert.equal(wave.ledgerMutation, false);
  } finally {
    await app.close();
    if (previous === undefined) delete process.env.OMEGA_TAPROOT_STATE_PATH;
    else process.env.OMEGA_TAPROOT_STATE_PATH = previous;
    rmSync(dir, { recursive: true, force: true });
  }
});
