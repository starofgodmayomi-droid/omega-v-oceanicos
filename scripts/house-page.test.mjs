import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');

test('the house page reads the spine and does not assert total sync', () => {
  assert.match(html, /continuum\.next/);
  assert.match(html, /render8k/);
  assert.match(html, /not read from the spine/);
  assert.match(html, /Where possibility takes form/);
  assert.match(html, /not a measurement/);
  assert.match(html, /id="house-live"/);
  assert.match(html, /readJson\('\/house\/health'\)/);
  assert.match(html, /readJson\('\/house\/continuum'\)/);
  assert.match(html, /generation\.status === 'NOT_EXECUTED'/);
  assert.match(html, /generation\.completion == null/);
  assert.equal(html.includes('127.0.0.1:5000'), false);
  assert.equal(html.includes('/api/v1/continuum/activation'), false);
  assert.match(html, /N4=1536/);
  assert.match(html, /T\[0,0,0,0\]=0/);
  assert.match(html, /continuum\.totalSync === true \? 'true' : 'false'/);
  assert.match(html, /is not <code>TOTAL_SYNC<\/code>/);
  assert.equal((html.match(/TOTAL_SYNC/g) || []).length, 1);
  assert.equal(html.includes('totalSync = true'), false);
});
