import assert from 'node:assert/strict';
import test from 'node:test';
import { runTaprootCycle } from '../../packages/mini/dist/index.js';
import { computeKaiHash } from '../../packages/types/src/oceanic-os.ts';

const signedEnvelope = () => {
  const content = {
    intent: 'advance one bounded slice',
    observation: 'observed state matches the claim',
    consent: true,
    dignitySafe: true,
    authority: 'HUMAN' as const,
  };
  return { ...content, kaiHash: computeKaiHash(content) };
};

test('taproot kernel preserves EXECUTED when the remember hook throws after execution', () => {
  const result = runTaprootCycle(signedEnvelope(), {
    execute: () => 'ran',
    remember: () => {
      throw new Error('memory unavailable');
    },
  });

  assert.equal(result.status, 'UNKNOWN');
  assert.equal(result.halt, true);
  assert.equal(result.execution, 'EXECUTED');
  assert.equal(result.remembered, false);
  assert.match(result.reason, /REMEMBER/);
});

test('taproot kernel keeps NOT_EXECUTED when no executor ran before the remember hook throws', () => {
  const result = runTaprootCycle(signedEnvelope(), {
    remember: () => {
      throw new Error('memory unavailable');
    },
  });

  assert.equal(result.status, 'UNKNOWN');
  assert.equal(result.execution, 'NOT_EXECUTED');
  assert.equal(result.remembered, false);
});
