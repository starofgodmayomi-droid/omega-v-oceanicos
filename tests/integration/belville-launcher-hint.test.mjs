import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

test('the house launcher does not point Belville at a workspace filter it is not in', () => {
  const workspace = readFileSync(new URL('../../pnpm-workspace.yaml', import.meta.url), 'utf8');
  const launcher = readFileSync(new URL('../../bin/dev-server.mjs', import.meta.url), 'utf8');

  assert.equal(workspace.includes('project-belville'), false);
  assert.equal(launcher.includes('--filter project-belville'), false);
  assert.match(launcher, /npm --prefix project-belville run build/);
});
