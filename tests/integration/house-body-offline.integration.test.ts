import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { resolve } from 'node:path';
import { promisify } from 'node:util';
import test from 'node:test';

const execFileAsync = promisify(execFile);
const CLI_PATH = resolve(process.cwd(), 'bin/oceanicos.mjs');

test('house --body folds the checkout when the spine is down', async () => {
  const { stdout } = await execFileAsync(process.execPath, [CLI_PATH, 'house', '--body', '--json'], {
    env: { ...process.env, OMEGA_API_URL: 'http://127.0.0.1:1' },
  });
  const body = JSON.parse(stdout);
  assert.equal(body.mode, 'body');
  assert.equal(body.source, 'LOCAL_CHECKOUT');
  assert.equal(body.houseBody.identity.house, 'ΔVRØ HOUSE');
  assert.equal(body.houseBody.entityCount, 1);
  assert.equal(body.houseBody.ledgerMutation, false);
  assert.equal(body.houseBody.execution, 'NOT_EXECUTED');
  assert.equal(body.houseBody.status === 'VERIFIED', false);
  assert.ok(body.houseBody.synchronization.unknownLimbs.includes('api'));
  assert.ok(body.houseBody.synchronization.unknownLimbs.includes('web'));
});
