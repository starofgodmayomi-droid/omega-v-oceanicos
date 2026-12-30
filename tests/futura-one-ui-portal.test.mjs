import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const source = readFileSync(new URL('../apps/web/src/components/FuturaOneUIPortal.tsx', import.meta.url), 'utf8');

test('Futura One UI stays staged and does not call the ship route', () => {
  assert.match(source, /export function FuturaOneUIPortal/);
  assert.match(source, /status: 'STAGED_ONLY'/);
  assert.match(source, /isolated: true/);
  assert.match(source, /useState\(true\)/);
  assert.doesNotMatch(source, /fetch\(/);
  assert.doesNotMatch(source, /\/v1\/taproot\/ship/);
  assert.doesNotMatch(source, /kai_ledger/);
});
