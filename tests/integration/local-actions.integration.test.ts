import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import { createApp } from '../../apps/api/dist/index.js';
import {
  LOCAL_ACTIONS,
  LocalActionRunner,
  executeLocalAction,
  localActionsEnabled,
} from '../../apps/api/src/local-actions.ts';

/*
 * The runner can start a process, so the gate proves the three locks hold:
 * the opt-in, the bearer token, and the fixed allowlist. Nothing here proves
 * that a command's output is correct — only that it ran inside its bounds.
 */

const originalEnv = { ...process.env };

const withEnvironment = async (
  env: Record<string, string | undefined>,
  run: () => Promise<void>
): Promise<void> => {
  process.env = { ...originalEnv, ...env };
  try {
    await run();
  } finally {
    process.env = { ...originalEnv };
  }
};

const withApp = async (run: (app: ReturnType<typeof createApp>) => Promise<void>): Promise<void> => {
  const directory = mkdtempSync(join(tmpdir(), 'omega-local-actions-'));
  const app = createApp(join(directory, 'ledger.db'), false, { allowUnsignedCycle: true });
  try {
    await app.ready();
    await run(app);
  } finally {
    await app.close();
    rmSync(directory, { recursive: true, force: true });
  }
};

test('the runner stays disabled without the explicit opt-in', async () => {
  await withEnvironment({ OMEGA_LOCAL_ACTIONS: undefined, OMEGA_ADMIN_TOKEN: 'test-actions-token' }, async () => {
    assert.equal(localActionsEnabled(), false);
    await withApp(async (app) => {
      const listed = await app.inject({ method: 'GET', url: '/v1/local-actions' });
      assert.equal(listed.statusCode, 200);
      assert.deepEqual(listed.json().actions, []);
      assert.equal(listed.json().enabled, false);

      const refused = await app.inject({
        method: 'POST',
        url: '/v1/local-actions/repo-status/run',
        headers: { authorization: 'Bearer test-actions-token' },
      });
      assert.equal(refused.statusCode, 403);
      assert.equal(refused.json().error, 'LOCAL_ACTIONS_DISABLED');
    });
  });
});

test('a run needs the bearer token and an allowlisted id', async () => {
  await withEnvironment({ OMEGA_LOCAL_ACTIONS: 'on', OMEGA_ADMIN_TOKEN: 'test-actions-token' }, async () => {
    await withApp(async (app) => {
      const listed = await app.inject({ method: 'GET', url: '/api/v1/local-actions' });
      assert.equal(listed.json().enabled, true);
      assert.deepEqual(
        listed.json().actions,
        LOCAL_ACTIONS.map(({ id, label }) => ({ id, label }))
      );

      const anonymous = await app.inject({
        method: 'POST',
        url: '/v1/local-actions/repo-status/run',
      });
      assert.equal(anonymous.statusCode, 401);
      assert.equal(anonymous.json().error, 'ADMIN_ACCESS_REQUIRED');

      const wrongToken = await app.inject({
        method: 'POST',
        url: '/v1/local-actions/repo-status/run',
        headers: { authorization: 'Bearer not-the-token' },
      });
      assert.equal(wrongToken.statusCode, 401);

      const unknown = await app.inject({
        method: 'POST',
        url: '/v1/local-actions/rm-rf/run',
        headers: { authorization: 'Bearer test-actions-token' },
      });
      assert.equal(unknown.statusCode, 404);
      assert.equal(unknown.json().error, 'UNKNOWN_LOCAL_ACTION');
    });
  });
});

test('the fixed git status action runs and is recorded as recent evidence', async () => {
  await withEnvironment({ OMEGA_LOCAL_ACTIONS: 'on', OMEGA_ADMIN_TOKEN: 'test-actions-token' }, async () => {
    await withApp(async (app) => {
      const ran = await app.inject({
        method: 'POST',
        url: '/api/v1/local-actions/repo-status/run',
        headers: { authorization: 'Bearer test-actions-token' },
      });
      assert.equal(ran.statusCode, 200);
      const run = ran.json().run;
      assert.equal(run.actionId, 'repo-status');
      assert.equal(run.label, 'Check Status');
      assert.equal(run.status, 'SUCCEEDED');
      assert.equal(run.exitCode, 0);
      assert.equal(run.outputTruncated, false);
      assert.match(run.output, /##/);
      assert.equal(typeof run.durationMs, 'number');

      const runs = await app.inject({ method: 'GET', url: '/v1/local-actions/runs' });
      assert.equal(runs.json().runs[0].id, run.id);
    });
  });
});

test('a second run is refused while one is in flight', async () => {
  const runner = new LocalActionRunner(process.cwd());
  const first = runner.run('repo-status');
  const second = await runner.run('repo-status');
  assert.equal(second.error, 'BUSY');
  assert.equal((await first).run?.status, 'SUCCEEDED');
});

test('output, time, and exit status are bounded without inventing a success', async () => {
  const root = process.cwd();
  const base = LOCAL_ACTIONS[0];

  const truncated = await executeLocalAction(
    { ...base, command: 'node', args: ['-e', 'process.stdout.write("x".repeat(400))'] },
    root,
    5000,
    10
  );
  assert.equal(truncated.status, 'OUTPUT_LIMIT');
  assert.equal(truncated.outputTruncated, true);
  assert.equal(truncated.output.length, 10);

  const timedOut = await executeLocalAction(
    { ...base, command: 'node', args: ['-e', 'setTimeout(() => {}, 5000)'] },
    root,
    100,
    1024
  );
  assert.equal(timedOut.status, 'TIMED_OUT');

  const failed = await executeLocalAction(
    { ...base, command: 'node', args: ['-e', 'process.exit(3)'] },
    root,
    5000,
    1024
  );
  assert.equal(failed.status, 'FAILED');
  assert.equal(failed.exitCode, 3);
});
