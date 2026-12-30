import assert from 'node:assert/strict';
import test from 'node:test';
import { foldHouseNextCompression } from '../packages/mini/src/house-next-compression.ts';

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
