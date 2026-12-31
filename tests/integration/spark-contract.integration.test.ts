import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { foldSpark, SPARK_BOUNDARY, SPARK_CONTRACT_ID } from '../../packages/mini/src/spark.ts';

const sha256 = (value: string) => createHash('sha256').update(value, 'utf8').digest('hex');

const SEED = 'intent: bring the water up';
const EGG = 'context: the house at rest';

test('C1: both lineages fold into one spark and keep both digests unchanged', () => {
  const record = foldSpark({ seed: SEED, egg: EGG, foldedAt: '2026-12-31T00:00:00Z' });

  assert.equal(record.status, 'VERIFIED');
  assert.equal(record.contract, SPARK_CONTRACT_ID);
  assert.equal(record.seedDigest, sha256(SEED));
  assert.equal(record.eggDigest, sha256(EGG));
  assert.deepEqual(record.missing, []);
  assert.equal(record.reason, null);
  assert.equal(record.foldedAt, '2026-12-31T00:00:00Z');
  assert.equal(record.execution, 'NOT_EXECUTED');
  assert.equal(record.ledgerMutation, false);
  assert.equal(record.boundary, SPARK_BOUNDARY);
});

test('C1: a single lineage halts UNKNOWN and is never completed from a copy', () => {
  const seedOnly = foldSpark({ seed: SEED, foldedAt: '2026-12-31T00:00:00Z' });

  assert.equal(seedOnly.status, 'UNKNOWN');
  assert.deepEqual(seedOnly.missing, ['egg']);
  assert.equal(seedOnly.seedDigest, null);
  assert.equal(seedOnly.eggDigest, null);
  assert.match(String(seedOnly.reason), /egg absent/);
  assert.equal(seedOnly.execution, 'NOT_EXECUTED');

  const eggOnly = foldSpark({ egg: EGG });
  assert.equal(eggOnly.status, 'UNKNOWN');
  assert.deepEqual(eggOnly.missing, ['seed']);
  assert.equal(eggOnly.seedDigest, null);
  assert.equal(eggOnly.eggDigest, null);
});

test('C1: blank lineages and non-object input halt UNKNOWN without throwing', () => {
  const blank = foldSpark({ seed: '   ', egg: '' });
  assert.equal(blank.status, 'UNKNOWN');
  assert.deepEqual(blank.missing, ['seed', 'egg']);
  assert.equal(blank.seedDigest, null);
  assert.equal(blank.eggDigest, null);

  for (const bad of [null, undefined, 'seed', 42, [] as unknown]) {
    const record = foldSpark(bad);
    assert.equal(record.status, 'UNKNOWN');
    assert.deepEqual(record.missing, ['seed', 'egg']);
    assert.equal(record.ledgerMutation, false);
  }
});

test('C1: the same lineages fold to the same digests on every pass', () => {
  const first = foldSpark({ seed: SEED, egg: EGG, foldedAt: '2026-12-31T00:00:00Z' });
  const second = foldSpark({ seed: `  ${SEED}  `, egg: EGG, foldedAt: '2027-01-01T00:00:00Z' });

  assert.equal(first.seedDigest, second.seedDigest);
  assert.equal(first.eggDigest, second.eggDigest);
  assert.notEqual(first.foldedAt, second.foldedAt);
});
