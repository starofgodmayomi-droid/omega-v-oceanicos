import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateHarmonicPreflight, soulHarmonicGate } from '../../dist/harmonic-preflight.js';

const allowed = {
  actionId: 'neighborhood-water-sync',
  humanAuthorityVerified: true,
  humanConsentVerified: true,
  bodyEvidenceObserved: true,
  spiritEvidenceObserved: true,
  soulEvidenceObserved: true,
  presenceImpact: 0.9,
  mentalWellbeingImpact: 0.85,
  culturalVitalityImpact: 0.8,
  harmRisk: 0.05,
};

test('Harmonic pre-flight allows only positively evidenced SOUL-safe proposals', () => {
  const result = evaluateHarmonicPreflight(allowed, () => '2026-12-26T10:28:11.080Z');
  assert.equal(result.status, 'ALLOW');
  assert.equal(result.execution, 'NOT_EXECUTED');
  assert.equal(result.ledgerMutation, false);
});

test('Harmonic pre-flight blocks harmful or degrading SOUL metrics', () => {
  const result = evaluateHarmonicPreflight({
    ...allowed,
    culturalVitalityImpact: 0.4,
  });
  assert.equal(result.status, 'BLOCK_DIVERGENT');
  assert.equal(result.execution, 'NOT_EXECUTED');
  assert.deepEqual(result.reasons, ['SOUL_METRIC_THRESHOLD_NOT_MET']);
});

test('Harmonic pre-flight preserves UNKNOWN for incomplete evidence', () => {
  const result = evaluateHarmonicPreflight({
    ...allowed,
    soulEvidenceObserved: null,
  });
  assert.equal(result.status, 'UNKNOWN');
  assert.deepEqual(result.reasons, ['SOUL_PRE_FLIGHT_EVIDENCE_INCOMPLETE']);
});

test('Harmonic pre-flight halts without authority or consent', () => {
  const result = evaluateHarmonicPreflight({
    ...allowed,
    humanAuthorityVerified: false,
  });
  assert.equal(result.status, 'NOT_EXECUTED');
  assert.ok(result.reasons.includes('REQUIRED_AUTHORITY_CONSENT_OR_OBSERVATION_MISSING'));
});

test('SOUL harmonic gate exposes strict admission states without execution', () => {
  assert.deepEqual(
    soulHarmonicGate(allowed),
    {
      status: 'UNKNOWN',
      execution: 'NOT_EXECUTED',
      ledgerMutation: false,
      reasons: ['CALLER_DECLARED_NOT_SOUL_EVIDENCE'],
    },
  );

  assert.equal(
    soulHarmonicGate({ ...allowed, harmRisk: 0.9 }).status,
    'DIVERGENT',
  );
  assert.equal(
    soulHarmonicGate({ ...allowed, soulEvidenceObserved: null }).status,
    'UNKNOWN',
  );
  assert.equal(
    soulHarmonicGate({ ...allowed, humanConsentVerified: false }).status,
    'NOT_EXECUTED',
  );
});
