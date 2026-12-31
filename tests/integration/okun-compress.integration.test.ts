import assert from 'node:assert/strict';
import test from 'node:test';
import { compressDeclaredWaterAndOil, compressOkunQuery, compressWaterAndOil } from '../../packages/mini/src/okun-os.ts';

const water = { status: 'OBSERVED', detail: 'Declared water label.' };
const oil = { status: 'OBSERVED', detail: 'Declared oil label.' };

test('the declared water and oil pair compresses without money or execution', () => {
  const fold = compressDeclaredWaterAndOil();
  assert.equal(fold.status, 'COMPRESSED');
  assert.deepEqual(fold.basins, ['water', 'oil']);
  assert.equal(fold.moneyIncluded, false);
  assert.equal(fold.execution, 'NOT_EXECUTED');
  assert.match(fold.digest ?? '', /^[a-f0-9]{64}$/);
  assert.equal(compressOkunQuery({}).status, 'COMPRESSED');
});

test('a missing basin stays unknown and a divergent basin stays divergent', () => {
  const missing = compressWaterAndOil({ water, oil: null });
  assert.equal(missing.status, 'UNKNOWN');
  assert.equal(missing.digest, null);
  assert.equal(missing.oil, 'UNKNOWN');

  const divergent = compressOkunQuery({ water: 'DIVERGENT' });
  assert.equal(divergent.status, 'DIVERGENT');
  assert.equal(divergent.water, 'DIVERGENT');
  assert.equal(divergent.oil, 'OBSERVED');
  assert.equal(divergent.digest, null);
  assert.equal(divergent.execution, 'NOT_EXECUTED');

  const unknown = compressOkunQuery({ oil: 'UNKNOWN' });
  assert.equal(unknown.status, 'UNKNOWN');
  assert.equal(unknown.oil, 'UNKNOWN');
});

test('an unrecognized status is not promoted into the fold', () => {
  const fold = compressOkunQuery({ water: 'paid', oil: 'OBSERVED' });
  assert.equal(fold.status, 'UNKNOWN');
  assert.equal(fold.water, 'UNKNOWN');
  assert.equal(fold.moneyIncluded, false);
  assert.equal(fold.execution, 'NOT_EXECUTED');
});
