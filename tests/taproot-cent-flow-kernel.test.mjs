import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { attestCentFlowRecord } from '../packages/mini/src/taproot.ts';

const source = readFileSync(new URL('../taproot/DeltaVRO_Cent_Flow.mq5', import.meta.url), 'utf8');
const observation = JSON.parse(
  readFileSync(new URL('../taproot/delta-vro-cent-flow.observation.json', import.meta.url), 'utf8'),
);

test('the cent-flow file is attested by the taproot kernel and no order is sent', () => {
  const attestation = attestCentFlowRecord({
    fileText: source,
    declaredSha256: observation.sha256,
  });
  assert.equal(attestation.fileState, 'OBSERVED');
  assert.equal(attestation.status, 'VERIFIED');
  assert.equal(attestation.orderExecution, 'NOT_EXECUTED');
  assert.equal(attestation.mt5Compile, 'NOT_EXECUTED');
  assert.equal(attestation.execution, 'NOT_EXECUTED');
  assert.equal(attestation.ledgerMutation, false);
  assert.equal(attestation.verdict.execution, 'NOT_EXECUTED');
  assert.equal(attestation.verdict.steps.find((step) => step.step === 'EXECUTE').status, 'NOT_EXECUTED');
  assert.match(attestation.verdict.steps.find((step) => step.step === 'EXECUTE').detail, /not performed/);
});

test('a mismatched cent-flow digest stays DIVERGENT and unexecuted', () => {
  const attestation = attestCentFlowRecord({
    fileText: source,
    declaredSha256: 'ab'.repeat(32),
  });
  assert.equal(attestation.fileState, 'DIVERGENT');
  assert.equal(attestation.status, 'DIVERGENT');
  assert.equal(attestation.reason, 'FILE_DIGEST_MISMATCH');
  assert.equal(attestation.orderExecution, 'NOT_EXECUTED');
  assert.equal(attestation.verdict, null);
});
