import assert from 'node:assert/strict';
import test from 'node:test';
import { okunCompressLine } from '../../bin/okun-compress-line.mjs';

test('a compressed pair stays compressed and excludes money', () => {
  const line = okunCompressLine({
    status: 'COMPRESSED',
    water: 'OBSERVED',
    oil: 'OBSERVED',
    execution: 'NOT_EXECUTED',
    moneyIncluded: false,
    digest: 'a'.repeat(64),
  });
  assert.equal(line.status, 'COMPRESSED');
  assert.equal(line.moneyIncluded, false);
  assert.equal(line.execution, 'NOT_EXECUTED');
  assert.match(line.line, /money excluded/);
  assert.equal(line.digest.length, 64);
});

test('a missing fold stays unknown and a divergent fold stays divergent', () => {
  const missing = okunCompressLine(null);
  assert.equal(missing.status, 'UNKNOWN');
  assert.equal(missing.execution, 'NOT_EXECUTED');
  assert.match(missing.line, /money excluded/);

  const divergent = okunCompressLine({
    status: 'DIVERGENT',
    water: 'DIVERGENT',
    oil: 'OBSERVED',
    execution: 'NOT_EXECUTED',
    moneyIncluded: false,
  });
  assert.equal(divergent.status, 'DIVERGENT');
  assert.equal(divergent.water, 'DIVERGENT');
  assert.equal(divergent.digest, null);
});

test('an unexpected execution is not printed as not executed', () => {
  const line = okunCompressLine({
    status: 'COMPRESSED',
    water: 'OBSERVED',
    oil: 'OBSERVED',
    execution: 'LIVE',
    moneyIncluded: true,
  });
  assert.equal(line.execution, 'UNKNOWN');
  assert.equal(line.moneyIncluded, true);
  assert.match(line.line, /money present/);
  assert.match(line.line, /UNKNOWN$/);
});
