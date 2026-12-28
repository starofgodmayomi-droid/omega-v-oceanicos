import assert from 'node:assert/strict';
import test from 'node:test';
import { ConsentGateOutbox } from '../../dist/consent-outbox.js';

test('queues only a verified consented D6 Flow record', () => {
  const outbox = new ConsentGateOutbox();
  const queued = outbox.enqueue({
    id: 'flow-1',
    payloadCiphertext: 'ciphertext-1',
    consentVerified: true,
    soulEvidenceVerified: true,
  });
  assert.equal(queued.status, 'QUEUED');
  assert.equal(queued.transport, 'NONE');
});

test('blocks missing consent or SOUL evidence', () => {
  const outbox = new ConsentGateOutbox();
  const blocked = outbox.enqueue({
    id: 'flow-2',
    payloadCiphertext: 'ciphertext-2',
    consentVerified: false,
    soulEvidenceVerified: true,
  });
  assert.equal(blocked.status, 'BLOCKED_DIVERGENT');
});

test('send is a no-op and remains NOT_EXECUTED', () => {
  const outbox = new ConsentGateOutbox();
  outbox.enqueue({
    id: 'flow-3',
    payloadCiphertext: 'ciphertext-3',
    consentVerified: true,
    soulEvidenceVerified: true,
  });
  assert.deepEqual(outbox.send('flow-3'), {
    id: 'flow-3',
    dimension: 'D6_FLOW',
    payloadCiphertext: 'ciphertext-3',
    consentVerified: true,
    soulEvidenceVerified: true,
    status: 'NOT_EXECUTED',
    transport: 'NONE',
  });
});
