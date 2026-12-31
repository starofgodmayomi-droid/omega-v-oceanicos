import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import test from 'node:test';
import { createApp } from '../../apps/api/dist/index.js';
import { runTaprootKernel, type TaprootSurface } from '../../packages/mini/src/taproot.ts';

const require = createRequire(import.meta.url);
const {
  attestEcosystemBodyThroughTaproot,
  attestOmiWaveThroughTaproot,
  attestWorkerLeaseThroughTaproot,
  compressOmiWave,
  WORKER_LEASE_HEARTBEAT_WINDOW_MS,
} = require('../../packages/mini/dist/index.js') as {
  attestEcosystemBodyThroughTaproot: typeof import('../../packages/mini/src/single-body.ts').attestEcosystemBodyThroughTaproot;
  attestOmiWaveThroughTaproot: typeof import('../../packages/mini/src/omi-wave.ts').attestOmiWaveThroughTaproot;
  attestWorkerLeaseThroughTaproot: typeof import('../../packages/mini/src/worker-lease.ts').attestWorkerLeaseThroughTaproot;
  compressOmiWave: typeof import('../../packages/mini/src/omi-wave.ts').compressOmiWave;
  WORKER_LEASE_HEARTBEAT_WINDOW_MS: typeof import('../../packages/mini/src/worker-lease.ts').WORKER_LEASE_HEARTBEAT_WINDOW_MS;
};

const sha256 = (value: string) => createHash('sha256').update(value, 'utf8').digest('hex');

const OBSERVED = 'the gate recomputed the digest and met the declared expectation';

function surface(overrides: Partial<TaprootSurface> = {}): TaprootSurface {
  return {
    claim: 'The taproot kernel attests a record',
    observation: { source: 'integration-test', detail: 'fixture observed in process', epistemic: 'FACT' },
    observed: OBSERVED,
    evidence: { kind: 'digest', digest: sha256(OBSERVED) },
    authority: { granted: 'READ_ONLY', required: 'READ_ONLY' },
    action: { declared: 'record the fixture' },
    symbols: ['omi'],
    ...overrides,
  };
}

test('GET /v1/taproot/kernel serves the five-step law and a passing self-check', async () => {
  const app = createApp(':memory:', false);
  try {
    const response = await app.inject({ method: 'GET', url: '/v1/taproot/kernel' });
    const body = response.json();

    assert.equal(response.statusCode, 200);
    assert.equal(body.notation, 'ΔVRØ TAPROOT');
    assert.equal(body.status, 'VERIFIED');
    assert.deepEqual(
      body.order.map((entry: any) => entry.step),
      ['OBSERVE', 'VERIFY', 'AUTHORIZE', 'EXECUTE', 'REMEMBER']
    );
    assert.deepEqual(
      body.anchors.map((anchor: any) => anchor.name),
      ['Ọríṣẹ́ Tó', 'Omi', 'Ìwà', 'Garri-in-Rice']
    );
    assert.deepEqual(
      body.layers.map((layer: any) => layer.id),
      ['soul', 'mind', 'voice', 'spine', 'hands']
    );
    assert.equal(body.selfCheck.status, 'VERIFIED');
    assert.deepEqual(
      body.selfCheck.cases.map((entry: any) => `${entry.id}:${entry.observed}`),
      [
        'verified-record:VERIFIED',
        'digest-mismatch:DIVERGENT',
        'symbol-as-evidence:DIVERGENT',
        'authority-absent:NOT_EXECUTED',
        'no-observation:UNKNOWN',
      ]
    );
    assert.equal(body.execution, 'NOT_EXECUTED');
    assert.equal(body.ledgerMutation, false);
  } finally {
    await app.close();
  }
});

test('POST /v1/taproot/kernel runs OBSERVE → VERIFY → AUTHORIZE → EXECUTE → REMEMBER', async () => {
  const app = createApp(':memory:', false);
  try {
    const response = await app.inject({ method: 'POST', url: '/v1/taproot/kernel', payload: surface() });
    const body = response.json();

    assert.equal(response.statusCode, 200);
    assert.equal(body.status, 'VERIFIED');
    assert.equal(body.halt, null);
    assert.match(body.anchorDigest, /^[0-9a-f]{64}$/);
    assert.deepEqual(
      body.steps.map((step: any) => `${step.step}:${step.layer}:${step.status}`),
      [
        'OBSERVE:mind:VERIFIED',
        'VERIFY:spine:VERIFIED',
        'AUTHORIZE:soul:VERIFIED',
        'EXECUTE:voice:NOT_EXECUTED',
        'REMEMBER:hands:VERIFIED',
      ]
    );
    // The kernel records the declared action; it never performs it.
    assert.equal(body.execution, 'NOT_EXECUTED');
    assert.equal(body.ledgerMutation, false);
    assert.deepEqual(body.meaning.symbols, ['omi']);
    assert.equal(body.meaning.authority, 'CREATIVE_MEANING');

    // The same surface with the same payload keeps the same anchor digest.
    const again = await app.inject({ method: 'POST', url: '/api/v1/taproot/kernel', payload: surface() });
    assert.equal(again.json().anchorDigest, body.anchorDigest);
  } finally {
    await app.close();
  }
});

test('a digest that does not recompute halts DIVERGENT and remembers nothing', async () => {
  const app = createApp(':memory:', false);
  try {
    const response = await app.inject({
      method: 'POST',
      url: '/v1/taproot/kernel',
      payload: surface({ evidence: { kind: 'digest', digest: sha256('a different payload') } }),
    });
    const body = response.json();

    assert.equal(body.status, 'DIVERGENT');
    assert.equal(body.halt, 'VERIFY');
    assert.equal(body.reason, 'DIGEST_MISMATCH');
    assert.equal(body.anchorDigest, null);
    assert.equal(body.steps.at(-1).status, 'NOT_EXECUTED');
  } finally {
    await app.close();
  }
});

test('a symbol offered as evidence is DIVERGENT: creative meaning is not evidence', async () => {
  const app = createApp(':memory:', false);
  try {
    const response = await app.inject({
      method: 'POST',
      url: '/v1/taproot/kernel',
      payload: surface({ evidence: { kind: 'symbol', digest: sha256(OBSERVED) } }),
    });
    const body = response.json();

    assert.equal(body.status, 'DIVERGENT');
    assert.equal(body.reason, 'SYMBOL_IS_NOT_EVIDENCE');
    assert.deepEqual(body.meaning.symbols, ['omi']);
  } finally {
    await app.close();
  }
});

test('authority is never assumed, and a performed action needs AUTONOMOUS', async () => {
  const app = createApp(':memory:', false);
  try {
    const absent = await app.inject({
      method: 'POST',
      url: '/v1/taproot/kernel',
      payload: surface({ authority: null }),
    });
    assert.equal(absent.json().status, 'NOT_EXECUTED');
    assert.equal(absent.json().reason, 'AUTHORITY_REQUIRED');

    const below = await app.inject({
      method: 'POST',
      url: '/v1/taproot/kernel',
      payload: surface({ authority: { granted: 'READ_ONLY' }, action: { declared: 'write', performed: true } }),
    });
    assert.equal(below.json().status, 'NOT_EXECUTED');
    assert.equal(below.json().reason, 'AUTHORITY_INSUFFICIENT');
    assert.equal(below.json().anchorDigest, null);
  } finally {
    await app.close();
  }
});

test('a claim without an observation stays UNKNOWN', async () => {
  const app = createApp(':memory:', false);
  try {
    const response = await app.inject({
      method: 'POST',
      url: '/v1/taproot/kernel',
      payload: surface({ observation: null }),
    });
    assert.equal(response.json().status, 'UNKNOWN');
    assert.equal(response.json().reason, 'OBSERVATION_REQUIRED');
  } finally {
    await app.close();
  }
});

test('POST /v1/taproot/kernel refuses a body that is not a surface', async () => {
  const app = createApp(':memory:', false);
  try {
    const response = await app.inject({ method: 'POST', url: '/v1/taproot/kernel', payload: [] });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error, 'SURFACE_REQUIRED');
  } finally {
    await app.close();
  }
});

test('GET /v1/ecosystem/body carries the same five-step record verdict over its own fold', async () => {
  const app = createApp(':memory:', false);
  try {
    const response = await app.inject({ method: 'GET', url: '/v1/ecosystem/body' });
    const body = response.json();

    assert.equal(response.statusCode, 200);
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

test('an ecosystem body fold with no compression digest halts UNKNOWN and a missing fold halts at OBSERVE', () => {
  const noDigest = attestEcosystemBodyThroughTaproot({
    status: 'VERIFIED',
    fixpoint: { status: 'VERIFIED', halt: false, reason: 'VERIFIED_APPEND' },
    compression: { filled: 7, count: 7 },
    expansion: { appendOnly: true, readOnly: true },
  });
  assert.equal(noDigest.status, 'UNKNOWN');
  assert.equal(noDigest.halt, 'VERIFY');
  assert.equal(noDigest.reason, 'EVIDENCE_REQUIRED');
  assert.equal(noDigest.execution, 'NOT_EXECUTED');

  const missing = attestEcosystemBodyThroughTaproot(null);
  assert.equal(missing.status, 'UNKNOWN');
  assert.equal(missing.halt, 'OBSERVE');
  assert.equal(missing.ledgerMutation, false);

  const invalid = attestEcosystemBodyThroughTaproot({ status: 'VERIFIED', compression: { status: 'INVALID' } });
  assert.equal(invalid.status, 'UNKNOWN');
  assert.equal(invalid.halt, 'VERIFY');
});

test('GET /v1/omega/workers carries the same five-step record over its own lease read', async () => {
  const app = createApp(':memory:', false);
  try {
    const response = await app.inject({ method: 'GET', url: '/v1/omega/workers' });
    const body = response.json();

    assert.equal(response.statusCode, 200);
    assert.deepEqual(body.activeWorkers, []);
    assert.equal(body.taproot.notation, 'ΔVRØ TAPROOT');
    assert.equal(body.taproot.status, 'VERIFIED');
    assert.equal(body.taproot.halt, null);
    assert.deepEqual(
      body.taproot.steps.map((step: any) => step.step),
      ['OBSERVE', 'VERIFY', 'AUTHORIZE', 'EXECUTE', 'REMEMBER']
    );
    assert.equal(body.taproot.steps[3].status, 'NOT_EXECUTED');
    assert.equal(body.taproot.execution, 'NOT_EXECUTED');
    assert.equal(body.taproot.ledgerMutation, false);
    assert.match(body.taproot.anchorDigest, /^[0-9a-f]{64}$/);
  } finally {
    await app.close();
  }
});

test('a worker claiming liveness past its heartbeat window is DIVERGENT, not attested', () => {
  const now = Date.parse('2026-12-31T18:00:00.000Z');
  const fresh = new Date(now - 30_000).toISOString();
  const stale = new Date(now - WORKER_LEASE_HEARTBEAT_WINDOW_MS - 1).toISOString();

  const live = attestWorkerLeaseThroughTaproot(
    { activeWorkers: [{ workerId: 'builder-a', status: 'BUSY', leaseCount: 1, lastHeartbeatAt: fresh }], limitations: [] },
    now
  );
  assert.equal(live.status, 'VERIFIED');
  assert.equal(live.execution, 'NOT_EXECUTED');
  assert.equal(live.ledgerMutation, false);
  assert.match(live.anchorDigest ?? '', /^[0-9a-f]{64}$/);

  const quiet = attestWorkerLeaseThroughTaproot(
    { activeWorkers: [{ workerId: 'builder-a', status: 'IDLE', leaseCount: 0, lastHeartbeatAt: stale }] },
    now
  );
  assert.equal(quiet.status, 'DIVERGENT');
  assert.equal(quiet.halt, 'VERIFY');
  assert.equal(quiet.reason, 'EXPECTATION_MISMATCH');

  const offline = attestWorkerLeaseThroughTaproot(
    { activeWorkers: [{ workerId: 'builder-a', status: 'OFFLINE', leaseCount: 0, lastHeartbeatAt: stale }] },
    now
  );
  assert.equal(offline.status, 'VERIFIED');

  const illegible = attestWorkerLeaseThroughTaproot(
    { activeWorkers: [{ workerId: 'builder-a', status: 'DREAMING', leaseCount: 0, lastHeartbeatAt: fresh }] },
    now
  );
  assert.equal(illegible.status, 'UNKNOWN');
  assert.equal(illegible.halt, 'VERIFY');
  assert.equal(illegible.reason, 'EVIDENCE_REQUIRED');

  const missing = attestWorkerLeaseThroughTaproot(null, now);
  assert.equal(missing.status, 'UNKNOWN');
  assert.equal(missing.halt, 'OBSERVE');
});

test('the kernel always records all five steps, halting ones marked not reached', () => {
  const verdict = runTaprootKernel(surface({ observation: null }));
  assert.equal(verdict.steps.length, 5);
  assert.equal(verdict.steps[0].status, 'UNKNOWN');
  assert.deepEqual(
    verdict.steps.slice(1).map((step) => step.status),
    ['NOT_EXECUTED', 'NOT_EXECUTED', 'NOT_EXECUTED', 'NOT_EXECUTED']
  );
});

const LEGIBLE_AXES = {
  spirit: { status: 'VERIFIED', source: 'ecosystem-fixpoint', detail: 'expected ≡ observed', digest: 'a'.repeat(64) },
  body: { status: 'VERIFIED', source: 'single-body-compression', detail: '7 records in 7/256 cells', digest: 'b'.repeat(64) },
  soul: { status: 'SUPPORTED', source: 'kernel-governance', detail: 'human authorization required', digest: 'c'.repeat(64), delta: null },
};

test('the 8B omi wave compresses spirit ⊗ body ⊗ soul into eight bands', () => {
  const wave = compressOmiWave(LEGIBLE_AXES);
  assert.equal(wave.version, 'omi.wave.v1');
  assert.equal(wave.status, 'FLOWING');
  assert.equal(wave.cells, 24);
  assert.equal(wave.filled, 24);
  assert.equal(wave.bands.length, 8);
  assert.deepEqual(
    wave.bands.map((band) => band.band),
    ['REALITY', 'ATTENTION', 'INTENTION', 'ACTION', 'CONSEQUENCE', 'OBSERVATION', 'LEARNING', 'RETURN']
  );
  assert.deepEqual(wave.axes.map((axis) => axis.state), ['OBSERVED', 'OBSERVED', 'OBSERVED']);
  assert.match(wave.digest, /^[0-9a-f]{64}$/);
  assert.equal(wave.execution, 'NOT_EXECUTED');
  assert.equal(wave.ledgerMutation, false);

  const partial = compressOmiWave({ ...LEGIBLE_AXES, soul: null });
  assert.equal(partial.status, 'UNKNOWN');
  assert.equal(partial.filled, 16);

  const noDigest = compressOmiWave({ ...LEGIBLE_AXES, body: { ...LEGIBLE_AXES.body, digest: 'not-a-digest' } });
  assert.equal(noDigest.axes.find((axis) => axis.id === 'body')?.state, 'UNKNOWN');
  assert.equal(noDigest.status, 'UNKNOWN');

  const decreasing = compressOmiWave({ ...LEGIBLE_AXES, soul: { ...LEGIBLE_AXES.soul, delta: -0.4 } });
  assert.equal(decreasing.status, 'DIVERGENT');
  assert.equal(decreasing.axes.find((axis) => axis.id === 'soul')?.state, 'DIVERGENT');
});

test('the omi wave is attested by the same five-step record and refuses a decreasing soul', () => {
  const verified = attestOmiWaveThroughTaproot(compressOmiWave(LEGIBLE_AXES));
  assert.equal(verified.status, 'VERIFIED');
  assert.equal(verified.halt, null);
  assert.equal(verified.execution, 'NOT_EXECUTED');
  assert.equal(verified.ledgerMutation, false);
  assert.equal(verified.steps.length, 5);
  assert.equal(verified.steps[3].status, 'NOT_EXECUTED');
  assert.match(verified.anchorDigest ?? '', /^[0-9a-f]{64}$/);

  const decreasing = attestOmiWaveThroughTaproot(
    compressOmiWave({ ...LEGIBLE_AXES, soul: { ...LEGIBLE_AXES.soul, delta: -0.4 } })
  );
  assert.equal(decreasing.status, 'DIVERGENT');
  assert.equal(decreasing.halt, 'VERIFY');
  assert.equal(decreasing.reason, 'EXPECTATION_MISMATCH');
  assert.equal(decreasing.execution, 'NOT_EXECUTED');

  const missing = attestOmiWaveThroughTaproot(null);
  assert.equal(missing.status, 'UNKNOWN');
  assert.equal(missing.halt, 'OBSERVE');
  assert.equal(missing.ledgerMutation, false);

  const noDigest = attestOmiWaveThroughTaproot({ ...compressOmiWave(LEGIBLE_AXES), digest: '' });
  assert.equal(noDigest.status, 'UNKNOWN');
  assert.equal(noDigest.halt, 'VERIFY');
  assert.equal(noDigest.reason, 'EVIDENCE_REQUIRED');
});

test('GET /v1/ecosystem/body serves the 8B omi wave with its own taproot record', async () => {
  const app = createApp(':memory:', false);
  try {
    const response = await app.inject({ method: 'GET', url: '/v1/ecosystem/body' });
    const body = response.json();

    assert.equal(response.statusCode, 200);
    assert.equal(body.wave.version, 'omi.wave.v1');
    assert.equal(body.wave.cells, 24);
    assert.equal(body.wave.bands.length, 8);
    assert.deepEqual(
      body.wave.axes.map((axis: any) => axis.id),
      ['spirit', 'body', 'soul']
    );
    // Only legible axes fill cells: no axis is assumed, and no derivative of
    // dignity is claimed when the read carries no time series.
    const legible = body.wave.axes.filter((axis: any) => axis.state !== 'UNKNOWN').length;
    assert.equal(body.wave.filled, legible * 8);
    assert.equal(body.wave.axes.find((axis: any) => axis.id === 'soul').delta, null);
    assert.match(body.wave.digest, /^[0-9a-f]{64}$/);
    assert.equal(body.wave.taproot.status, 'VERIFIED');
    assert.equal(body.wave.taproot.halt, null);
    assert.equal(body.wave.taproot.execution, 'NOT_EXECUTED');
    assert.equal(body.wave.taproot.ledgerMutation, false);
    assert.equal(body.wave.taproot.steps.length, 5);
    assert.match(body.wave.taproot.anchorDigest, /^[0-9a-f]{64}$/);
  } finally {
    await app.close();
  }
});
