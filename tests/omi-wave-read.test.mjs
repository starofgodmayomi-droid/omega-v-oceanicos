import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const app = readFileSync(new URL('../apps/web/src/App.tsx', import.meta.url), 'utf8');
const read = readFileSync(new URL('../apps/web/src/components/OmiWaveRead.tsx', import.meta.url), 'utf8');

test('the Omi wave is a query door and only reads the house route', () => {
  assert.match(app, /get\('omi'\) === '1'/);
  assert.match(app, /omiOpen && <OmiWaveRead \/>/);
  assert.match(read, /soul file=/);
  assert.match(read, /soul vector=/);
  assert.match(read, /FILE_IS_NOT_THE_SOUL/);
  assert.match(read, /\/api\/v1\/house\/omi-wave/);
  assert.doesNotMatch(read, /\/api\/chat|\/v1\/execute|ollama\/pull/);
  assert.match(read, /No model was started/);
});
