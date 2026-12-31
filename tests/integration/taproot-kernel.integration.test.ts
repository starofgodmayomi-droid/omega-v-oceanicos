import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { createApp } from '../../apps/api/dist/index.js';
import { runTaprootKernel, type TaprootSurface } from '../../packages/mini/src/taproot.ts';
import { attestWholeHouseAsyncThroughTaproot } from '../../packages/mini/dist/house-async.js';
import { attestWholeHouseWaterSyncThroughTaproot } from '../../packages/mini/dist/house-water-sync.js';
import {
  attestEcosystemBodyCompressionThroughTaproot,
  attestEcosystemBodyExpansionThroughTaproot,
} from '../../packages/mini/dist/ecosystem-body-compression.js';
import {
  attestEcosystemEquationCompressionThroughTaproot,
  attestEcosystemEquationExpansionThroughTaproot,
} from '../../packages/mini/dist/ecosystem-equation-compression.js';
import { compressRepoEquation, expandRepoEquation } from '../../packages/mini/dist/ecosystem-body-equation.js';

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

test('the whole-house async sweep attests through the taproot kernel', () => {
  const sweep = {
    status: 'UNKNOWN',
    mode: 'WHOLE_HOUSE_ASYNC_CONCURRENT_SWEEP',
    asyncDigest: 'a'.repeat(64),
    concurrentTasks: 2,
    wallClockMs: 12,
    tasks: [
      { id: 'presence', status: 'UNKNOWN', settled: 'fulfilled' },
      { id: 'okun', status: 'VERIFIED', settled: 'fulfilled' },
    ],
    activePortsCount: 1,
    totalPorts: 5,
    bodyDigest: 'b'.repeat(64),
    waterSyncDigest: 'c'.repeat(64),
    presenceDigest: 'd'.repeat(64),
    eteDigest: 'e'.repeat(64),
    sanctuaryEnforcement: 'NO_EGRESS_ENFORCED',
    okun: { status: 'VERIFIED' },
    ledgerMutation: false,
    execution: 'NOT_EXECUTED',
  };

  const verdict = attestWholeHouseAsyncThroughTaproot(sweep);
  assert.equal(verdict.status, 'VERIFIED');
  assert.equal(verdict.halt, null);
  assert.equal(verdict.execution, 'NOT_EXECUTED');
  assert.equal(verdict.ledgerMutation, false);
  assert.equal(verdict.steps.length, 5);
  assert.equal(verdict.steps.find((step) => step.step === 'EXECUTE')?.status, 'NOT_EXECUTED');
  assert.match(String(verdict.anchorDigest), /^[0-9a-f]{64}$/);

  // A DIVERGENT sweep is reported faithfully: the record attests the read, not the health.
  const divergent = attestWholeHouseAsyncThroughTaproot({ ...sweep, status: 'DIVERGENT' });
  assert.equal(divergent.status, 'VERIFIED');
  assert.match(String(divergent.anchorDigest), /^[0-9a-f]{64}$/);
  assert.notEqual(divergent.anchorDigest, verdict.anchorDigest);
});

test('the whole-house water sync attests through the taproot kernel', () => {
  const waterSync = {
    status: 'UNKNOWN',
    mode: 'BRAIN_MIND_SOUL_WATER_FORMLESS_SYNC',
    intent: 'Synchronize brain mind soul water',
    aligned: false,
    waterSyncDigest: 'a'.repeat(64),
    bodyDigest: 'b'.repeat(64),
    presenceDigest: 'c'.repeat(64),
    organs: [
      { id: 'brain', status: 'UNKNOWN' },
      { id: 'mind', status: 'VERIFIED' },
      { id: 'soul', status: 'UNKNOWN' },
    ],
    water: {
      stagesCount: 8,
      flow: [
        { stage: 'REALITY', sequence: 0, provenance: { verified: false } },
        { stage: 'SURFACE', sequence: 1, provenance: { verified: false } },
      ],
      properties: { incompressibility: 'PRESERVES_UNKNOWN' },
    },
    davInvariants: { verified: true, n4: 1536, n6: 12288, n8: 57344 },
    projection360: { filled: 8, capacity: 256, roundTrip: { status: 'VERIFIED' } },
    verifiedLimbs: ['dav', 'api'],
    unknownLimbs: ['ollama', 'voice'],
    ledgerMutation: false,
    execution: 'NOT_EXECUTED',
  };

  const verdict = attestWholeHouseWaterSyncThroughTaproot(waterSync);
  assert.equal(verdict.status, 'VERIFIED');
  assert.equal(verdict.halt, null);
  assert.equal(verdict.execution, 'NOT_EXECUTED');
  assert.equal(verdict.ledgerMutation, false);
  assert.equal(verdict.steps.length, 5);
  assert.equal(verdict.steps.find((step) => step.step === 'EXECUTE')?.status, 'NOT_EXECUTED');
  assert.match(String(verdict.anchorDigest), /^[0-9a-f]{64}$/);

  // A DIVERGENT fold is reported faithfully: the record attests the read, not the health.
  const divergent = attestWholeHouseWaterSyncThroughTaproot({ ...waterSync, status: 'DIVERGENT' });
  assert.equal(divergent.status, 'VERIFIED');
  assert.match(String(divergent.anchorDigest), /^[0-9a-f]{64}$/);
  assert.notEqual(divergent.anchorDigest, verdict.anchorDigest);

  // A fold without a status or digest stays UNKNOWN at VERIFY.
  const incomplete = attestWholeHouseWaterSyncThroughTaproot({});
  assert.equal(incomplete.status, 'UNKNOWN');
  assert.equal(incomplete.halt, 'VERIFY');
  assert.equal(incomplete.reason, 'EVIDENCE_REQUIRED');
  assert.equal(incomplete.anchorDigest, null);
});

test('the ecosystem body compression attests its own expand round trip', () => {
  const body = {
    status: 'VERIFIED',
    bodyVersion: 'omega.fullstack.body.v1',
    fixpoint: { status: 'VERIFIED', reason: 'VERIFIED_APPEND', ledgerMutation: false },
    compression: {
      space: { notation: '4×4×4×4', capacity: 256 },
      projection: 'body.layers.v1',
      count: 7,
      filled: 7,
      empty: 249,
      digest: 'a'.repeat(64),
      expansion: { status: 'VERIFIED', entries: 7, digestMatches: true, lossless: true, evidence: 'LOCAL_ROUND_TRIP_ONLY' },
    },
  };

  const verdict = attestEcosystemBodyCompressionThroughTaproot(body);
  assert.equal(verdict.status, 'VERIFIED');
  assert.equal(verdict.halt, null);
  assert.equal(verdict.execution, 'NOT_EXECUTED');
  assert.equal(verdict.ledgerMutation, false);
  assert.equal(verdict.steps.find((step) => step.step === 'EXECUTE')?.status, 'NOT_EXECUTED');
  assert.match(String(verdict.anchorDigest), /^[0-9a-f]{64}$/);

  // A body that says COMPRESSED but does not expand back contradicts itself.
  const lossy = attestEcosystemBodyCompressionThroughTaproot({
    ...body,
    compression: {
      ...body.compression,
      expansion: { status: 'INVALID', entries: 0, digestMatches: false, lossless: false, evidence: 'LOCAL_ROUND_TRIP_ONLY' },
    },
  });
  assert.equal(lossy.status, 'DIVERGENT');
  assert.equal(lossy.halt, 'VERIFY');
  assert.equal(lossy.reason, 'EXPECTATION_MISMATCH');
  assert.equal(lossy.anchorDigest, null);

  // No digest or no recorded expansion leaves nothing to recompute.
  const incomplete = attestEcosystemBodyCompressionThroughTaproot({ status: 'VERIFIED', compression: null });
  assert.equal(incomplete.status, 'UNKNOWN');
  assert.equal(incomplete.halt, 'VERIFY');
  assert.equal(incomplete.reason, 'EVIDENCE_REQUIRED');
});

test('the ecosystem body expansion attests restored records and refuses a lossy one', () => {
  const restored = attestEcosystemBodyExpansionThroughTaproot({
    ok: true,
    status: 'EXPANDED',
    entries: [{ id: 'sensory' }, { id: 'memory' }],
    digest: 'b'.repeat(64),
    digestMatches: true,
    evidence: 'LOCAL_ROUND_TRIP_ONLY',
  });
  assert.equal(restored.status, 'VERIFIED');
  assert.equal(restored.halt, null);
  assert.equal(restored.execution, 'NOT_EXECUTED');
  assert.match(String(restored.anchorDigest), /^[0-9a-f]{64}$/);

  const refused = attestEcosystemBodyExpansionThroughTaproot({
    ok: false,
    status: 'INVALID',
    issues: [{ code: 'DIGEST_MISMATCH' }],
  });
  assert.equal(refused.status, 'DIVERGENT');
  assert.equal(refused.halt, 'VERIFY');
  assert.equal(refused.reason, 'EXPECTATION_MISMATCH');
  assert.equal(refused.anchorDigest, null);
});

test('a sweep without a status or digest stays UNKNOWN at VERIFY', () => {
  const verdict = attestWholeHouseAsyncThroughTaproot({});
  assert.equal(verdict.status, 'UNKNOWN');
  assert.equal(verdict.halt, 'VERIFY');
  assert.equal(verdict.reason, 'EVIDENCE_REQUIRED');
  assert.equal(verdict.anchorDigest, null);
  assert.equal(verdict.execution, 'NOT_EXECUTED');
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

test('the ecosystem equation compression attests its own expand round trip', () => {
  const compression = compressRepoEquation([outwardSurface()]);
  assert.equal(compression.status, 'COMPRESSED');
  assert.ok(compression.body);

  const verdict = attestEcosystemEquationCompressionThroughTaproot({
    status: compression.status,
    evidence: 'CALLER_SUPPLIED',
    body: compression.body,
  });
  assert.equal(verdict.status, 'VERIFIED');
  assert.equal(verdict.halt, null);
  assert.equal(verdict.execution, 'NOT_EXECUTED');
  assert.equal(verdict.ledgerMutation, false);
  assert.equal(verdict.steps.length, 5);
  assert.equal(verdict.steps.find((step) => step.step === 'EXECUTE')?.status, 'NOT_EXECUTED');
  assert.match(String(verdict.anchorDigest), /^[0-9a-f]{64}$/);

  // A halted fold is reported faithfully: the record attests the read, not the health.
  const halted = compressRepoEquation([
    outwardSurface(),
    outwardSurface({ id: 'divergent-surface', path: 'docs/DIVERGENT.md', expected: 'a', observed: 'b' }),
  ]);
  assert.equal(halted.status, 'HALTED');
  const haltedVerdict = attestEcosystemEquationCompressionThroughTaproot({
    status: halted.status,
    evidence: 'CALLER_SUPPLIED',
    body: halted.body,
  });
  assert.equal(haltedVerdict.status, 'VERIFIED');
  assert.match(String(haltedVerdict.anchorDigest), /^[0-9a-f]{64}$/);
  assert.notEqual(haltedVerdict.anchorDigest, verdict.anchorDigest);

  // A body whose memory no longer restores itself contradicts its own digest.
  const tampered = JSON.parse(JSON.stringify(compression.body));
  tampered.memory[0].observed = 'a different observation';
  const lossy = attestEcosystemEquationCompressionThroughTaproot({
    status: 'COMPRESSED',
    evidence: 'CALLER_SUPPLIED',
    body: tampered,
  });
  assert.equal(lossy.status, 'DIVERGENT');
  assert.equal(lossy.halt, 'VERIFY');
  assert.equal(lossy.reason, 'EXPECTATION_MISMATCH');
  assert.equal(lossy.anchorDigest, null);

  // A refused compression leaves nothing to recompute.
  const incomplete = attestEcosystemEquationCompressionThroughTaproot({
    status: 'INVALID',
    evidence: 'CALLER_SUPPLIED',
    body: null,
  });
  assert.equal(incomplete.status, 'UNKNOWN');
  assert.equal(incomplete.halt, 'VERIFY');
  assert.equal(incomplete.reason, 'EVIDENCE_REQUIRED');
});

test('the ecosystem equation expansion attests restored records and refuses a lossy one', () => {
  const compression = compressRepoEquation([outwardSurface()]);
  assert.ok(compression.body);
  const expansion = expandRepoEquation(compression.body);
  assert.equal(expansion.status, 'EXPANDED');

  const restored = attestEcosystemEquationExpansionThroughTaproot(expansion);
  assert.equal(restored.status, 'VERIFIED');
  assert.equal(restored.halt, null);
  assert.equal(restored.execution, 'NOT_EXECUTED');
  assert.match(String(restored.anchorDigest), /^[0-9a-f]{64}$/);

  const tampered = JSON.parse(JSON.stringify(compression.body));
  tampered.digest = '0'.repeat(64);
  const refused = expandRepoEquation(tampered);
  assert.equal(refused.status, 'INVALID');
  const refusedVerdict = attestEcosystemEquationExpansionThroughTaproot(refused);
  assert.equal(refusedVerdict.status, 'DIVERGENT');
  assert.equal(refusedVerdict.halt, 'VERIFY');
  assert.equal(refusedVerdict.reason, 'EXPECTATION_MISMATCH');
  assert.equal(refusedVerdict.anchorDigest, null);

  const unknown = attestEcosystemEquationExpansionThroughTaproot({});
  assert.equal(unknown.status, 'UNKNOWN');
  assert.equal(unknown.halt, 'VERIFY');
  assert.equal(unknown.reason, 'EVIDENCE_REQUIRED');
});
