import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createApp } from '../../apps/api/dist/index.js';
import {
  resolveTaprootFile,
  taprootCandidateDirs,
  verifyTaprootHandoffState,
} from '../../apps/api/src/taproot-route.ts';
import { runTaprootKernel, type TaprootSurface } from '../../packages/mini/src/taproot.ts';

const require = createRequire(import.meta.url);
const { attestEcosystemBodyThroughTaproot, attestWaterSyncThroughTaproot } = require('../../packages/mini/dist/index.js') as {
  attestEcosystemBodyThroughTaproot: typeof import('../../packages/mini/src/single-body.ts').attestEcosystemBodyThroughTaproot;
  attestWaterSyncThroughTaproot: typeof import('../../packages/mini/src/single-body.ts').attestWaterSyncThroughTaproot;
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

const handoffDigestOf = (state: any) =>
  sha256(
    JSON.stringify({
      kernel: state.kernel,
      bus: { mode: state.bus.mode, peer: state.bus.peer },
      active_vector: state.active_vector,
      hard_constraints: [...state.hard_constraints],
      next_finite_action: state.next_finite_action,
    })
  );

const readCommittedHandoff = () =>
  JSON.parse(readFileSync(new URL('../../taproot/state.json', import.meta.url), 'utf8'));

test('Taproot state and cent-flow routes expose the shared handoff without mutation', async () => {
  const declared = readCommittedHandoff();
  const app = createApp(':memory:', false);
  try {
    const direct = await app.inject({ method: 'GET', url: '/v1/taproot/state' });
    const alias = await app.inject({ method: 'GET', url: '/api/v1/taproot/state' });
    const bare = await app.inject({ method: 'GET', url: '/taproot/state' });
    assert.equal(direct.statusCode, 200);
    assert.equal(alias.statusCode, 200);
    assert.equal(bare.statusCode, 200);
    assert.equal(direct.json().status, 'VERIFIED');
    assert.equal(direct.json().state_hash_verified, true);
    assert.equal(direct.json().state_hash, handoffDigestOf(declared));
    assert.equal(direct.json().recomputed_hash, direct.json().state_hash);
    assert.equal(direct.json().kernel, '🌊ΔVRØ_Ω∞v');
    assert.deepEqual(direct.json().bus, { mode: 'SYNC', peer: 'STAROFGODMAYOMI-DROID' });
    assert.equal(direct.json().active_vector, 'omega-v-oceanicos/apps/api/src/taproot-route.ts');
    assert.equal(direct.json().execution, 'NOT_EXECUTED');
    assert.equal(direct.json().ledgerMutation, false);
    assert.equal(alias.json().status, direct.json().status);
    assert.equal(alias.json().state_hash_verified, true);
    assert.equal(alias.json().recomputed_hash, direct.json().recomputed_hash);
    assert.equal(alias.json().kernel, direct.json().kernel);
    assert.deepEqual(alias.json().bus, direct.json().bus);
    assert.equal(alias.json().active_vector, direct.json().active_vector);
    assert.equal(alias.json().next_finite_action, direct.json().next_finite_action);
    assert.equal(bare.json().recomputed_hash, direct.json().recomputed_hash);

    const centFlow = await app.inject({ method: 'GET', url: '/v1/taproot/cent-flow' });
    assert.equal(centFlow.statusCode, 200);
    assert.equal(centFlow.json().status, 'VERIFIED');
    assert.equal(centFlow.json().handoff.status, 'VERIFIED');
    assert.equal(centFlow.json().handoff.observed_hash, handoffDigestOf(declared));
    assert.equal(centFlow.json().handoff.state.next_finite_action, direct.json().next_finite_action);
  } finally {
    await app.close();
  }
});

test('a handoff whose declared hash does not match fails closed on both state and cent-flow routes', async () => {
  const declared = readCommittedHandoff();
  const tampered = { ...declared, state_hash: 'a'.repeat(64) };
  const dir = mkdtempSync(join(tmpdir(), 'omega-taproot-handoff-'));
  const tamperedPath = join(dir, 'state.json');
  writeFileSync(tamperedPath, JSON.stringify(tampered, null, 2));

  const previous = process.env.OMEGA_TAPROOT_STATE_PATH;
  process.env.OMEGA_TAPROOT_STATE_PATH = tamperedPath;
  const app = createApp(':memory:', false);
  try {
    const verified = verifyTaprootHandoffState(tampered);
    assert.equal(verified.status, 'DIVERGENT');
    assert.equal(verified.reason, 'STATE_HASH_MISMATCH');
    assert.equal(verified.status === 'DIVERGENT' ? verified.expected_hash : null, 'a'.repeat(64));
    assert.equal(verified.status === 'DIVERGENT' ? verified.observed_hash : null, handoffDigestOf(declared));

    const response = await app.inject({ method: 'GET', url: '/api/v1/taproot/state' });
    const body = response.json();
    assert.equal(response.statusCode, 422);
    assert.equal(body.status, 'DIVERGENT');
    assert.equal(body.error, 'STATE_HASH_MISMATCH');
    assert.equal(body.expected_hash, 'a'.repeat(64));
    assert.equal(body.observed_hash, handoffDigestOf(declared));
    assert.equal(body.declared_state.kernel, declared.kernel);
    assert.equal(body.execution, 'NOT_EXECUTED');
    assert.equal(body.ledgerMutation, false);

    const centFlow = await app.inject({ method: 'GET', url: '/v1/taproot/cent-flow' });
    const centFlowBody = centFlow.json();
    assert.equal(centFlow.statusCode, 422);
    assert.equal(centFlowBody.success, false);
    assert.equal(centFlowBody.status, 'DIVERGENT');
    assert.equal(centFlowBody.error, 'STATE_HASH_MISMATCH');
    assert.equal(centFlowBody.handoff.status, 'DIVERGENT');
    assert.equal(centFlowBody.handoff.reason, 'STATE_HASH_MISMATCH');
    assert.equal(centFlowBody.handoff.expected_hash, 'a'.repeat(64));
    assert.equal(centFlowBody.handoff.observed_hash, handoffDigestOf(declared));
    assert.equal(centFlowBody.orderExecution, 'NOT_EXECUTED');
    assert.equal(centFlowBody.ledgerMutation, false);
  } finally {
    await app.close();
    if (previous === undefined) delete process.env.OMEGA_TAPROOT_STATE_PATH;
    else process.env.OMEGA_TAPROOT_STATE_PATH = previous;
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a missing or malformed handoff file answers 503 UNKNOWN on both state and cent-flow routes', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'omega-taproot-handoff-invalid-'));
  const malformedPath = join(dir, 'state.json');
  writeFileSync(malformedPath, JSON.stringify({ kernel: 'WRONG' }));
  const previous = process.env.OMEGA_TAPROOT_STATE_PATH;
  process.env.OMEGA_TAPROOT_STATE_PATH = join(tmpdir(), 'omega-taproot-handoff-absent', 'state.json');
  const app = createApp(':memory:', false);
  try {
    const response = await app.inject({ method: 'GET', url: '/taproot/state' });
    const body = response.json();
    assert.equal(response.statusCode, 503);
    assert.equal(body.status, 'UNKNOWN');
    assert.equal(body.error, 'HANDOFF_STATE_UNAVAILABLE');
    assert.equal(body.reason, 'STATE_FILE_UNREADABLE');
    assert.equal(body.execution, 'NOT_EXECUTED');
    assert.equal(body.ledgerMutation, false);

    const centFlowMissing = await app.inject({ method: 'GET', url: '/v1/taproot/cent-flow' });
    const centFlowMissingBody = centFlowMissing.json();
    assert.equal(centFlowMissing.statusCode, 503);
    assert.equal(centFlowMissingBody.success, false);
    assert.equal(centFlowMissingBody.status, 'UNKNOWN');
    assert.equal(centFlowMissingBody.error, 'HANDOFF_STATE_UNAVAILABLE');
    assert.equal(centFlowMissingBody.reason, 'STATE_FILE_UNREADABLE');
    assert.equal(centFlowMissingBody.handoff.status, 'UNKNOWN');
    assert.equal(centFlowMissingBody.orderExecution, 'NOT_EXECUTED');
    assert.equal(centFlowMissingBody.ledgerMutation, false);

    process.env.OMEGA_TAPROOT_STATE_PATH = malformedPath;
    const centFlowMalformed = await app.inject({ method: 'GET', url: '/api/v1/taproot/cent-flow' });
    const centFlowMalformedBody = centFlowMalformed.json();
    assert.equal(centFlowMalformed.statusCode, 503);
    assert.equal(centFlowMalformedBody.success, false);
    assert.equal(centFlowMalformedBody.status, 'UNKNOWN');
    assert.equal(centFlowMalformedBody.error, 'HANDOFF_STATE_UNAVAILABLE');
    assert.equal(centFlowMalformedBody.reason, 'STATE_SCHEMA_INVALID');
    assert.equal(centFlowMalformedBody.handoff.status, 'UNKNOWN');
    assert.equal(centFlowMalformedBody.orderExecution, 'NOT_EXECUTED');
    assert.equal(centFlowMalformedBody.ledgerMutation, false);
  } finally {
    await app.close();
    if (previous === undefined) delete process.env.OMEGA_TAPROOT_STATE_PATH;
    else process.env.OMEGA_TAPROOT_STATE_PATH = previous;
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a file missing from the checkout taproot directory never falls back to a stale build copy', () => {
  const root = mkdtempSync(join(tmpdir(), 'omega-taproot-stale-'));
  const checkout = join(root, 'taproot');
  const built = join(root, 'dist-taproot');
  mkdirSync(checkout);
  mkdirSync(built);
  writeFileSync(join(built, 'state.json'), JSON.stringify(readCommittedHandoff()));
  try {
    assert.equal(resolveTaprootFile('state.json', [checkout, built]), null);
    assert.equal(resolveTaprootFile('state.json', [join(root, 'absent'), built]), join(built, 'state.json'));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('packaged API dist includes taproot assets and resolves them without a checkout root', async () => {
  for (const filename of ['state.json', 'DeltaVRO_Cent_Flow.mq5', 'delta-vro-cent-flow.observation.json']) {
    const repoCopy = readFileSync(new URL(`../../taproot/${filename}`, import.meta.url), 'utf8');
    const distCopy = readFileSync(new URL(`../../apps/api/dist/taproot/${filename}`, import.meta.url), 'utf8');
    assert.equal(distCopy, repoCopy);
  }

  const bundleRoot = mkdtempSync(join(tmpdir(), 'omega-taproot-bundle-'));
  const bundleDist = join(bundleRoot, 'api', 'dist');
  const bundleTaproot = join(bundleDist, 'taproot');
  mkdirSync(bundleTaproot, { recursive: true });
  for (const filename of ['state.json', 'DeltaVRO_Cent_Flow.mq5', 'delta-vro-cent-flow.observation.json']) {
    copyFileSync(
      new URL(`../../apps/api/dist/taproot/${filename}`, import.meta.url),
      join(bundleTaproot, filename)
    );
  }

  try {
    const resolvedState = resolveTaprootFile('state.json', taprootCandidateDirs(bundleDist, bundleRoot));
    assert.equal(resolvedState, join(bundleTaproot, 'state.json'));
    const resolvedSource = resolveTaprootFile(
      'DeltaVRO_Cent_Flow.mq5',
      taprootCandidateDirs(bundleDist, bundleRoot)
    );
    assert.equal(resolvedSource, join(bundleTaproot, 'DeltaVRO_Cent_Flow.mq5'));
    const parsedPackaged = JSON.parse(readFileSync(resolvedState!, 'utf8'));
    const handoff = verifyTaprootHandoffState(parsedPackaged);
    assert.equal(handoff.status, 'VERIFIED');
    assert.equal(handoff.status === 'VERIFIED' ? handoff.observed_hash : null, handoffDigestOf(readCommittedHandoff()));
  } finally {
    rmSync(bundleRoot, { recursive: true, force: true });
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
