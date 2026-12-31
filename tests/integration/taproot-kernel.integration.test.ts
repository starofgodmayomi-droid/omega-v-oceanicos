import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import test from 'node:test';
import { createApp } from '../../apps/api/dist/index.js';
import { runTaprootKernel, type TaprootSurface } from '../../packages/mini/src/taproot.ts';

const require = createRequire(import.meta.url);
const {
  attestEcosystemBodyThroughTaproot,
  attestEcosystemEquationThroughTaproot,
  attestHouseAsyncThroughTaproot,
  attestHousePresenceThroughTaproot,
  attestHouseSyncThroughTaproot,
  attestSoulVectorThroughTaproot,
  attestWaterSyncThroughTaproot,
  readSoulVector,
} = require('../../packages/mini/dist/index.js') as {
  attestEcosystemBodyThroughTaproot: typeof import('../../packages/mini/src/single-body.ts').attestEcosystemBodyThroughTaproot;
  attestEcosystemEquationThroughTaproot: typeof import('../../packages/mini/src/single-body.ts').attestEcosystemEquationThroughTaproot;
  attestHouseAsyncThroughTaproot: typeof import('../../packages/mini/src/single-body.ts').attestHouseAsyncThroughTaproot;
  attestHousePresenceThroughTaproot: typeof import('../../packages/mini/src/single-body.ts').attestHousePresenceThroughTaproot;
  attestHouseSyncThroughTaproot: typeof import('../../packages/mini/src/single-body.ts').attestHouseSyncThroughTaproot;
  attestSoulVectorThroughTaproot: typeof import('../../packages/mini/src/single-body.ts').attestSoulVectorThroughTaproot;
  attestWaterSyncThroughTaproot: typeof import('../../packages/mini/src/single-body.ts').attestWaterSyncThroughTaproot;
  readSoulVector: typeof import('../../packages/mini/src/soul-vector.ts').readSoulVector;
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

test('GET /v1/ecosystem/equation carries the same five-step record verdict over its own law read', async () => {
  const app = createApp(':memory:', false);
  try {
    const response = await app.inject({ method: 'GET', url: '/v1/ecosystem/equation' });
    const body = response.json();

    assert.equal(response.statusCode, 200);
    assert.equal(body.law, 'omega.ecosystem-body.y.v1');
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

test('GET /v1/house/water-sync carries the same five-step record verdict over its own fold', async () => {
  const app = createApp(':memory:', false);
  try {
    const response = await app.inject({ method: 'GET', url: '/v1/house/water-sync' });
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

test('an equation read with no digest halts UNKNOWN at VERIFY, a missing read halts at OBSERVE, and a HALTED fold is reported faithfully', () => {
  const noDigest = attestEcosystemEquationThroughTaproot({
    law: 'omega.ecosystem-body.y.v1',
    reality: 'Expected ≡ Observed',
    evidence: 'IN_PROCESS_CONSTANT',
    compression: { status: 'COMPRESSED', memory: [] },
    upgrade: { execution: 'NOT_EXECUTED' },
    outward: [],
  });
  assert.equal(noDigest.status, 'UNKNOWN');
  assert.equal(noDigest.halt, 'VERIFY');
  assert.equal(noDigest.reason, 'EVIDENCE_REQUIRED');
  assert.equal(noDigest.execution, 'NOT_EXECUTED');

  const missing = attestEcosystemEquationThroughTaproot(null);
  assert.equal(missing.status, 'UNKNOWN');
  assert.equal(missing.halt, 'OBSERVE');
  assert.equal(missing.ledgerMutation, false);

  const invalid = attestEcosystemEquationThroughTaproot({ law: 'omega.ecosystem-body.y.v1', compression: { status: 'INVALID' } });
  assert.equal(invalid.status, 'UNKNOWN');
  assert.equal(invalid.halt, 'VERIFY');

  const halted = attestEcosystemEquationThroughTaproot({
    law: 'omega.ecosystem-body.y.v1',
    reality: 'Expected ≡ Observed',
    evidence: 'IN_PROCESS_CONSTANT',
    compression: {
      status: 'HALTED',
      digest: sha256('halted-fold'),
      memory: [],
      halt: { verdict: 'UNKNOWN', id: 'readme', reason: 'EVIDENCE_REQUIRED' },
    },
    upgrade: { execution: 'NOT_EXECUTED' },
    outward: [{ admission: 'NOT_OBSERVED', verdict: 'UNKNOWN' }],
  });
  assert.equal(halted.status, 'VERIFIED');
  assert.equal(halted.execution, 'NOT_EXECUTED');
  assert.equal(halted.ledgerMutation, false);
});

test('a house sync block with no digest halts UNKNOWN at VERIFY, a missing read halts at OBSERVE, and a DIVERGENT fold is reported faithfully', () => {
  const noDigest = attestHouseSyncThroughTaproot({
    status: 'UNKNOWN',
    phase: 'Build',
    target: 'UNKNOWN_LIMBS:belville',
    nextStrike: 'Re-observe belville',
    bodyDigest: sha256('body'),
    verifiedLimbs: ['web'],
    unknownLimbs: ['belville'],
    ledgerMutation: false,
    execution: 'NOT_EXECUTED',
  });
  assert.equal(noDigest.status, 'UNKNOWN');
  assert.equal(noDigest.halt, 'VERIFY');
  assert.equal(noDigest.reason, 'EVIDENCE_REQUIRED');
  assert.equal(noDigest.execution, 'NOT_EXECUTED');

  const missing = attestHouseSyncThroughTaproot(null);
  assert.equal(missing.status, 'UNKNOWN');
  assert.equal(missing.halt, 'OBSERVE');
  assert.equal(missing.ledgerMutation, false);

  const invalid = attestHouseSyncThroughTaproot({ status: 'SOMETHING', syncDigest: sha256('x') });
  assert.equal(invalid.status, 'UNKNOWN');
  assert.equal(invalid.halt, 'VERIFY');

  const divergent = attestHouseSyncThroughTaproot({
    status: 'DIVERGENT',
    phase: 'Build',
    target: 'DIVERGENT_LIMBS:dav',
    nextStrike: 'Re-observe DIVERGENT_LIMBS:dav',
    syncDigest: sha256('divergent-sync'),
    bodyDigest: sha256('divergent-body'),
    verifiedLimbs: [],
    unknownLimbs: [],
    projection360: { filled: 8, capacity: 256, roundTrip: { status: 'VERIFIED' } },
    ledgerMutation: false,
    execution: 'NOT_EXECUTED',
  });
  assert.equal(divergent.status, 'VERIFIED');
  assert.equal(divergent.execution, 'NOT_EXECUTED');
  assert.equal(divergent.ledgerMutation, false);
  assert.equal(divergent.steps.length, 5);
});

test('a house async sweep with no digest halts UNKNOWN at VERIFY, a missing sweep halts at OBSERVE, and a DIVERGENT sweep is reported faithfully', () => {
  const noDigest = attestHouseAsyncThroughTaproot({
    status: 'UNKNOWN',
    mode: 'WHOLE_HOUSE_ASYNC_CONCURRENT_SWEEP',
    concurrentTasks: 5,
    wallClockMs: 12,
    tasks: [{ id: 'presence', settled: 'fulfilled', status: 'UNKNOWN' }],
    bodyDigest: sha256('body'),
    ledgerMutation: false,
    execution: 'NOT_EXECUTED',
  });
  assert.equal(noDigest.status, 'UNKNOWN');
  assert.equal(noDigest.halt, 'VERIFY');
  assert.equal(noDigest.reason, 'EVIDENCE_REQUIRED');
  assert.equal(noDigest.execution, 'NOT_EXECUTED');

  const missing = attestHouseAsyncThroughTaproot(null);
  assert.equal(missing.status, 'UNKNOWN');
  assert.equal(missing.halt, 'OBSERVE');
  assert.equal(missing.ledgerMutation, false);

  const invalid = attestHouseAsyncThroughTaproot({ status: 'SOMETHING', asyncDigest: sha256('x') });
  assert.equal(invalid.status, 'UNKNOWN');
  assert.equal(invalid.halt, 'VERIFY');

  const divergent = attestHouseAsyncThroughTaproot({
    status: 'DIVERGENT',
    mode: 'WHOLE_HOUSE_ASYNC_CONCURRENT_SWEEP',
    concurrentTasks: 5,
    wallClockMs: 12,
    asyncDigest: sha256('divergent-sweep'),
    tasks: [
      { id: 'voiceBridge', settled: 'fulfilled', status: 'DIVERGENT' },
      { id: 'presence', settled: 'fulfilled', status: 'UNKNOWN' },
    ],
    ledgerMutation: false,
    execution: 'NOT_EXECUTED',
  });
  assert.equal(divergent.status, 'VERIFIED');
  assert.equal(divergent.execution, 'NOT_EXECUTED');
  assert.equal(divergent.ledgerMutation, false);
  assert.equal(divergent.steps.length, 5);
});

test('a water-sync fold with no sync digest halts UNKNOWN and a missing fold halts at OBSERVE', () => {
  const noDigest = attestWaterSyncThroughTaproot({
    status: 'VERIFIED',
    aligned: true,
    organs: [
      { id: 'brain', status: 'VERIFIED' },
      { id: 'mind', status: 'VERIFIED' },
      { id: 'soul', status: 'VERIFIED' },
    ],
    water: { stagesCount: 8 },
    bodyDigest: sha256('body'),
  });
  assert.equal(noDigest.status, 'UNKNOWN');
  assert.equal(noDigest.halt, 'VERIFY');
  assert.equal(noDigest.reason, 'EVIDENCE_REQUIRED');
  assert.equal(noDigest.execution, 'NOT_EXECUTED');

  const missing = attestWaterSyncThroughTaproot(null);
  assert.equal(missing.status, 'UNKNOWN');
  assert.equal(missing.halt, 'OBSERVE');
  assert.equal(missing.ledgerMutation, false);

  const invalid = attestWaterSyncThroughTaproot({ status: 'UNKNOWN', waterSyncDigest: 'not-a-digest' });
  assert.equal(invalid.status, 'UNKNOWN');
  assert.equal(invalid.halt, 'VERIFY');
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

test('GET /v1/presence/state carries the same five-step record verdict over its own presence read', async () => {
  const app = createApp(':memory:', false);
  try {
    const response = await app.inject({ method: 'GET', url: '/v1/presence/state' });
    const body = response.json();

    assert.equal(response.statusCode, 200);
    assert.match(body.presenceDigest, /^[0-9a-f]{64}$/);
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

test('a presence read with no digest halts UNKNOWN at VERIFY, a missing read halts at OBSERVE, and a DIVERGENT read is reported faithfully', () => {
  const noDigest = attestHousePresenceThroughTaproot({
    overallStatus: 'UNKNOWN',
    activePortsCount: 1,
    totalPorts: 5,
    ports: [{ id: 'api', port: 5000, status: 'VERIFIED' }],
    voiceOrgans: [{ id: 'Soul AI', frequencyHz: 432 }],
  });
  assert.equal(noDigest.status, 'UNKNOWN');
  assert.equal(noDigest.halt, 'VERIFY');
  assert.equal(noDigest.reason, 'EVIDENCE_REQUIRED');
  assert.equal(noDigest.execution, 'NOT_EXECUTED');

  const missing = attestHousePresenceThroughTaproot(null);
  assert.equal(missing.status, 'UNKNOWN');
  assert.equal(missing.halt, 'OBSERVE');
  assert.equal(missing.ledgerMutation, false);

  const invalid = attestHousePresenceThroughTaproot({ overallStatus: 'SOMETHING', presenceDigest: sha256('x') });
  assert.equal(invalid.status, 'UNKNOWN');
  assert.equal(invalid.halt, 'VERIFY');

  const divergent = attestHousePresenceThroughTaproot({
    overallStatus: 'DIVERGENT',
    presenceDigest: sha256('divergent-presence'),
    activePortsCount: 1,
    totalPorts: 5,
    ports: [{ id: 'api', port: 5000, status: 'VERIFIED' }],
    davInvariants: { verified: false, n4: null, n6: null, n8: null },
    ledger: { status: 'UNKNOWN', count: 0 },
    voiceOrgans: [{ id: 'Soul AI', frequencyHz: 432 }],
  });
  assert.equal(divergent.status, 'VERIFIED');
  assert.equal(divergent.execution, 'NOT_EXECUTED');
  assert.equal(divergent.ledgerMutation, false);
  assert.equal(divergent.steps.length, 5);
});

test('the soul vector mirror is attested as a read, and drifted bytes halt DIVERGENT at VERIFY', () => {
  const mirror = readSoulVector();

  const verdict = attestSoulVectorThroughTaproot(mirror);
  assert.equal(verdict.status, 'VERIFIED');
  assert.equal(verdict.halt, null);
  assert.equal(verdict.execution, 'NOT_EXECUTED');
  assert.equal(verdict.ledgerMutation, false);
  assert.equal(verdict.steps.length, 5);
  assert.equal(verdict.steps.find((step) => step.step === 'EXECUTE')?.status, 'NOT_EXECUTED');
  assert.equal(verdict.meaning.symbols.includes('omi'), true);

  // The digest covers the declaration, so a changed instruction cannot ride on it.
  const drifted = attestSoulVectorThroughTaproot({
    ...mirror,
    agents: mirror.agents.map((agent) =>
      agent.id === 'mind' ? { ...agent, instruction: 'Become the soul' } : agent,
    ),
  });
  assert.equal(drifted.status, 'DIVERGENT');
  assert.equal(drifted.halt, 'VERIFY');
  assert.equal(drifted.reason, 'DIGEST_MISMATCH');
  assert.equal(drifted.execution, 'NOT_EXECUTED');
  assert.equal(drifted.ledgerMutation, false);

  const tampered = attestSoulVectorThroughTaproot({ ...mirror, mirrorDigest: sha256('not-the-mirror') });
  assert.equal(tampered.status, 'DIVERGENT');
  assert.equal(tampered.reason, 'DIGEST_MISMATCH');

  const noDigest = attestSoulVectorThroughTaproot({ ...mirror, mirrorDigest: null });
  assert.equal(noDigest.status, 'UNKNOWN');
  assert.equal(noDigest.halt, 'VERIFY');
  assert.equal(noDigest.reason, 'EVIDENCE_REQUIRED');

  const missing = attestSoulVectorThroughTaproot(null);
  assert.equal(missing.status, 'UNKNOWN');
  assert.equal(missing.halt, 'OBSERVE');
  assert.equal(missing.ledgerMutation, false);
});
