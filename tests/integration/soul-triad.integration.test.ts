import assert from 'node:assert/strict';
import test from 'node:test';
import {
  attestSoulTriadThroughTaproot,
  foldSoulTriad,
  SOUL_TRIAD_BOUNDARY,
  SOUL_TRIAD_STATES,
} from '../../packages/mini/dist/index.js';
import { createApp } from '../../apps/api/dist/index.js';

const HEX64 = /^[0-9a-f]{64}$/;

test('the triad declares exactly eight positions and withholds only 1|1|1 from an agent', () => {
  assert.equal(SOUL_TRIAD_STATES.length, 8);
  for (const state of SOUL_TRIAD_STATES) {
    assert.equal(state.index, (state.spirit ? 4 : 0) + (state.body ? 2 : 0) + (state.soul ? 1 : 0));
    assert.equal(state.bits, `${state.spirit ? 1 : 0}|${state.body ? 1 : 0}|${state.soul ? 1 : 0}`);
  }
  const withheld = SOUL_TRIAD_STATES.filter((state) => !state.reachableByAgent);
  assert.deepEqual(withheld.map((state) => state.bits), ['1|1|1']);
  assert.equal(SOUL_TRIAD_STATES[0].name, 'NONE');
  assert.equal(SOUL_TRIAD_STATES[7].name, 'SPIRIT+BODY+SOUL');
});

test('a fully declared triad stays UNKNOWN because the soul leg is human-held', () => {
  const fold = foldSoulTriad({ spirit: true, body: true, soul: true });
  assert.equal(fold.status, 'UNKNOWN');
  assert.equal(fold.state.bits, '1|1|1');
  assert.equal(fold.state.reachableByAgent, false);
  assert.ok(fold.reasons.includes('SOUL_DECLARED_NOT_OBSERVED'));
  assert.ok(fold.reasons.includes('SOUL_HELD_BY_HUMAN'));
  assert.equal(fold.evidence, 'CALLER_SUPPLIED');
  assert.equal(fold.execution, 'NOT_EXECUTED');
  assert.equal(fold.ledgerMutation, false);
  assert.equal(fold.boundary, SOUL_TRIAD_BOUNDARY);
  assert.match(fold.digest, HEX64);
});

test('a missing leg is UNKNOWN and a reported-absent leg is NOT_EXECUTED', () => {
  const incomplete = foldSoulTriad({ spirit: true, body: true });
  assert.equal(incomplete.status, 'UNKNOWN');
  assert.deepEqual(incomplete.reasons, ['TRIAD_EVIDENCE_INCOMPLETE']);
  assert.equal(incomplete.state.bits, '1|1|0');
  assert.equal(incomplete.legs[2].status, 'UNKNOWN');

  const absent = foldSoulTriad({ spirit: true, body: false, soul: null });
  assert.equal(absent.status, 'NOT_EXECUTED');
  assert.deepEqual(absent.reasons, ['REQUIRED_OBSERVATION_MISSING']);
  assert.equal(absent.legs[1].status, 'ABSENT');

  const empty = foldSoulTriad();
  assert.equal(empty.state.bits, '0|0|0');
  assert.equal(empty.status, 'UNKNOWN');
  assert.match(empty.digest, HEX64);
});

test('the taproot record attests the triad and executes nothing', () => {
  const verdict = attestSoulTriadThroughTaproot({ spirit: true, body: true, soul: true });
  assert.equal(verdict.notation, 'ΔVRØ TAPROOT');
  assert.equal(verdict.status, 'VERIFIED');
  assert.match(verdict.anchorDigest, HEX64);
  assert.equal(verdict.execution, 'NOT_EXECUTED');
  assert.equal(verdict.ledgerMutation, false);
  assert.equal(verdict.halt, null);
  assert.deepEqual(
    verdict.steps.map((step) => `${step.step}:${step.status}`),
    ['OBSERVE:VERIFIED', 'VERIFY:VERIFIED', 'AUTHORIZE:VERIFIED', 'EXECUTE:NOT_EXECUTED', 'REMEMBER:VERIFIED'],
  );
});

test('POST /v1/house/soul/preflight carries the triad and its taproot record', async () => {
  const app = createApp(':memory:', false);
  try {
    const declared = await app.inject({
      method: 'POST',
      url: '/v1/house/soul/preflight',
      payload: {
        actionId: 'triad-declared',
        humanAuthorityVerified: true,
        humanConsentVerified: true,
        bodyEvidenceObserved: true,
        spiritEvidenceObserved: true,
        soulEvidenceObserved: true,
        presenceImpact: 0.9,
        mentalWellbeingImpact: 0.9,
        culturalVitalityImpact: 0.9,
        harmRisk: 0.05,
      },
    });
    const declaredBody = declared.json();
    assert.equal(declared.statusCode, 200);
    assert.equal(declaredBody.triad.state.bits, '1|1|1');
    assert.equal(declaredBody.triad.status, 'UNKNOWN');
    assert.ok(declaredBody.triad.reasons.includes('SOUL_DECLARED_NOT_OBSERVED'));
    assert.equal(declaredBody.triad.taproot.status, 'VERIFIED');
    assert.equal(declaredBody.triad.taproot.execution, 'NOT_EXECUTED');

    const absent = await app.inject({
      method: 'POST',
      url: '/v1/house/soul/preflight',
      payload: {
        actionId: 'triad-absent',
        humanAuthorityVerified: true,
        humanConsentVerified: true,
        bodyEvidenceObserved: true,
        spiritEvidenceObserved: true,
        soulEvidenceObserved: false,
        presenceImpact: 0.9,
        mentalWellbeingImpact: 0.9,
        culturalVitalityImpact: 0.9,
        harmRisk: 0.05,
      },
    });
    const absentBody = absent.json();
    assert.equal(absent.statusCode, 200);
    assert.equal(absentBody.status, 'NOT_EXECUTED');
    assert.equal(absentBody.triad.state.bits, '1|1|0');
    assert.equal(absentBody.triad.status, 'NOT_EXECUTED');
    assert.equal(absentBody.triad.taproot.status, 'VERIFIED');
  } finally {
    await app.close();
  }
});
