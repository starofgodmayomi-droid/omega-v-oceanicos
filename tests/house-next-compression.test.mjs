import assert from 'node:assert/strict';
import test from 'node:test';
import { decideHouseAdmission, foldHouseNextCompression } from '../packages/mini/src/house-next-compression.ts';

test('the house refuses the next fold after water and oil', () => {
  const answer = foldHouseNextCompression({ status: 'COMPRESSED', moneyIncluded: false });
  assert.equal(answer.asked, 'what to compress next');
  assert.equal(answer.lastCompression.id, 'water|oil');
  assert.equal(answer.lastCompression.status, 'COMPRESSED');
  assert.equal(answer.lastCompression.moneyIncluded, false);
  assert.equal(answer.next.id, 'none');
  assert.equal(answer.next.status, 'NOT_EXECUTED');
  assert.equal(answer.execution, 'NOT_EXECUTED');
  assert.equal(answer.ledgerMutation, false);
  assert.deepEqual(answer.doNotCompress, ['money-into-water-oil', 'single-basin', 'broker-orders']);
  assert.match(answer.next.reason, /Do not compress money/);
  assert.match(answer.next.reason, /single basin stays UNKNOWN/);
});

test('an uncompressed pair does not invent a next fold', () => {
  const answer = foldHouseNextCompression({ status: 'UNKNOWN', moneyIncluded: false });
  assert.equal(answer.next.id, 'none');
  assert.equal(answer.next.status, 'NOT_EXECUTED');
  assert.match(answer.next.reason, /no next fold/);
});

test('the house refuses money, a single basin, and broker orders', () => {
  for (const input of [
    { moneyIncluded: true, singleBasin: false, brokerOrders: false, reason: /Money/ },
    { moneyIncluded: false, singleBasin: true, brokerOrders: false, reason: /single basin/ },
    { moneyIncluded: false, singleBasin: false, brokerOrders: true, reason: /Broker/ },
  ]) {
    const decision = decideHouseAdmission({
      pairStatus: 'COMPRESSED',
      moneyIncluded: input.moneyIncluded,
      singleBasin: input.singleBasin,
      brokerOrders: input.brokerOrders,
      checks: [{ name: 'verify', status: 'completed', conclusion: 'success' }],
    });
    assert.equal(decision.compress, 'REFUSE');
    assert.equal(decision.merge, 'REFUSE');
    assert.equal(decision.githubMerge, 'NOT_EXECUTED');
    assert.match(decision.reason, input.reason);
  }
});

test('unfinished checks hold the merge and a green set does not perform it', () => {
  const held = decideHouseAdmission({
    pairStatus: 'COMPRESSED',
    moneyIncluded: false,
    singleBasin: false,
    brokerOrders: false,
    checks: [
      { name: 'Full test coverage', status: 'completed', conclusion: 'success' },
      { name: 'verify (22.x)', status: 'in_progress', conclusion: null },
    ],
  });
  assert.equal(held.merge, 'HOLD');
  assert.equal(held.compress, 'REFUSE');
  assert.equal(held.githubMerge, 'NOT_EXECUTED');

  const ready = decideHouseAdmission({
    pairStatus: 'COMPRESSED',
    moneyIncluded: false,
    singleBasin: false,
    brokerOrders: false,
    checks: [{ name: 'verify (22.x)', status: 'completed', conclusion: 'success' }],
  });
  assert.equal(ready.merge, 'READY');
  assert.equal(ready.githubMerge, 'NOT_EXECUTED');
  assert.equal(ready.ledgerMutation, false);
});

