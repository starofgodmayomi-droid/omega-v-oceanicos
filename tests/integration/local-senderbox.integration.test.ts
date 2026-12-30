import assert from 'node:assert/strict';
import test from 'node:test';
import {
  LocalSenderbox,
  MAX_SENDERBOX_DRAFTS,
} from '../../packages/mini/src/local-senderbox.ts';

test('local senderbox creates a draft with explicit NOT_EXECUTED delivery', () => {
  const senderbox = new LocalSenderbox();
  const result = senderbox.createDraft({
    draftId: 'draft-001',
    recipientLabel: 'House archive',
    subject: 'Local note',
    body: 'This remains inside the repository process.',
    createdAt: '2026-12-11T23:00:00.000Z',
  });

  assert.equal(result.status, 'CREATED');
  assert.ok(result.draft);
  assert.equal(result.draft.transport, 'LOCAL_ONLY');
  assert.equal(result.draft.delivery, 'NOT_EXECUTED');
  assert.equal(senderbox.deliveryStatus('draft-001').status, 'NOT_EXECUTED');
  assert.equal(senderbox.listDrafts().length, 1);
});

test('local senderbox is idempotent for the same draft identifier and content', () => {
  const senderbox = new LocalSenderbox();
  const input = {
    draftId: 'draft-repeat',
    recipientLabel: 'Local recipient',
    body: 'One bounded draft.',
    createdAt: '2026-12-11T23:00:00.000Z',
  };

  const first = senderbox.createDraft(input);
  const second = senderbox.createDraft(input);
  const conflict = senderbox.createDraft({ ...input, body: 'A different draft.' });

  assert.equal(first.status, 'CREATED');
  assert.equal(second.status, 'IDEMPOTENT');
  assert.equal(second.draft?.digest, first.draft?.digest);
  assert.equal(conflict.status, 'REJECTED');
  assert.equal(conflict.issues[0]?.code, 'DRAFT_ID_CONFLICT');
  assert.equal(senderbox.listDrafts().length, 1);
});

test('local senderbox replays an omitted timestamp against the accepted draft', () => {
  const senderbox = new LocalSenderbox();
  const input = {
    draftId: 'draft-generated-time',
    recipientLabel: 'Local recipient',
    body: 'Replay keeps the original timestamp.',
  };

  const first = senderbox.createDraft(input);
  const second = senderbox.createDraft(input);

  assert.equal(first.status, 'CREATED');
  assert.equal(second.status, 'IDEMPOTENT');
  assert.equal(second.draft?.createdAt, first.draft?.createdAt);
  assert.equal(second.draft?.digest, first.draft?.digest);
  assert.equal(senderbox.listDrafts().length, 1);
});

test('local senderbox rejects malformed and oversized input without storing it', () => {
  const senderbox = new LocalSenderbox();
  const result = senderbox.createDraft({
    draftId: '../unsafe',
    recipientLabel: '   ',
    body: 'x'.repeat(20_001),
  });

  assert.equal(result.status, 'INVALID');
  assert.ok(result.issues.some((item) => item.code === 'INVALID_DRAFT_ID'));
  assert.ok(result.issues.some((item) => item.code === 'INVALID_RECIPIENT_LABEL'));
  assert.ok(result.issues.some((item) => item.code === 'INVALID_BODY'));
  assert.equal(senderbox.listDrafts().length, 0);
});

test('local senderbox refuses storage beyond its bounded capacity', () => {
  const senderbox = new LocalSenderbox();
  for (let index = 0; index < MAX_SENDERBOX_DRAFTS; index += 1) {
    const result = senderbox.createDraft({
      draftId: `draft-${index}`,
      recipientLabel: 'Capacity test',
      body: 'bounded',
      createdAt: '2026-12-11T23:00:00.000Z',
    });
    assert.equal(result.status, 'CREATED');
  }
  const overflow = senderbox.createDraft({
    draftId: 'draft-overflow',
    recipientLabel: 'Capacity test',
    body: 'refused',
    createdAt: '2026-12-11T23:00:00.000Z',
  });

  assert.equal(overflow.status, 'REJECTED');
  assert.equal(overflow.issues[0]?.code, 'DRAFT_CAPACITY_REACHED');
  assert.equal(senderbox.listDrafts().length, MAX_SENDERBOX_DRAFTS);
});
