import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const sourcePath = new URL('../taproot/DeltaVRO_Cent_Flow.mq5', import.meta.url);
const observationPath = new URL('../taproot/delta-vro-cent-flow.observation.json', import.meta.url);

test('DeltaVRO cent flow is observed source and does not execute', () => {
  const source = readFileSync(sourcePath, 'utf8');
  const observation = JSON.parse(readFileSync(observationPath, 'utf8'));
  const digest = createHash('sha256').update(source).digest('hex');

  assert.equal(observation.fileState, 'OBSERVED');
  assert.equal(observation.sha256, digest);
  assert.equal(observation.brokerRuntime, 'UNKNOWN');
  assert.equal(observation.mt5Compile, 'NOT_EXECUTED');
  assert.equal(observation.orderExecution, 'NOT_EXECUTED');
  assert.equal(observation.ledgerMutation, false);
  assert.match(source, /DeltaVRO_Cent_Flow\.mq5/);
  assert.match(source, /MagicNumber\s+=\s+888999/);
  assert.match(source, /ExecuteZeroFlatten/);
  assert.doesNotMatch(observation.evidenceBoundary, /profit verified|live account/i);
});
