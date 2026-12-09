import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import test from 'node:test';
import { createApp } from '../../apps/api/dist/index.js';

const execFileAsync = promisify(execFile);
const CLI_PATH = resolve(process.cwd(), 'bin/oceanicos.mjs');

async function getUnusedPort(): Promise<number> {
  return await new Promise((resolvePort, reject) => {
    const server = createServer();
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        server.close();
        reject(new Error('Could not resolve ephemeral port'));
        return;
      }
      const port = address.port;
      server.close(() => resolvePort(port));
    });
  });
}

test('oceanicos dav CLI verifies N=4 (1536) and N=8 (57344) locally offline', async () => {
  const { stdout: raw4 } = await execFileAsync(process.execPath, [CLI_PATH, 'dav', '4', '--json']);
  const out4 = JSON.parse(raw4);
  assert.equal(out4.success, true);
  assert.equal(out4.status, 'VERIFIED');
  assert.equal(out4.invariants.checksum, 1536);
  assert.equal(out4.origin, 0);

  const { stdout: raw8 } = await execFileAsync(process.execPath, [CLI_PATH, 'dav', '8', '--json']);
  const out8 = JSON.parse(raw8);
  assert.equal(out8.success, true);
  assert.equal(out8.status, 'VERIFIED');
  assert.equal(out8.invariants.checksum, 57344);
  assert.match(out8.sha256, /^[0-9a-f]{64}$/);
});

test('oceanicos house CLI runs Continuum and Presence Bridge against live API and fails closed offline', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'omega-house-cli-'));
  const app = createApp(join(dir, 'ledger.db'), false, {
    allowUnsignedCycle: true,
    presenceOptions: {
      probeUrl: async () => true,
      companionFetch: async () =>
        new Response(
          JSON.stringify({ success: true, status: 'VERIFIED', sha256: 'a'.repeat(64) }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
    },
  });

  try {
    await app.listen({ host: '127.0.0.1', port: 0 });
    const addr = app.server.address();
    if (!addr || typeof addr === 'string') throw new Error('Expected TCP address');
    const apiUrl = `http://127.0.0.1:${addr.port}`;

    const { stdout: continuumRaw } = await execFileAsync(process.execPath, [CLI_PATH, 'house', '--json'], {
      env: { ...process.env, OMEGA_API_URL: apiUrl },
    });
    const continuumOut = JSON.parse(continuumRaw);
    assert.equal(continuumOut.mode, 'continuum');
    assert.equal(continuumOut.dav8Checksum, 57344);
    assert.equal(continuumOut.continuum.status, 'VERIFIED');
    assert.equal(continuumOut.continuum.phases.length, 5);
    assert.match(continuumOut.continuum.runDigest, /^[0-9a-f]{64}$/);

    const { stdout: bridgeRaw } = await execFileAsync(
      process.execPath,
      [CLI_PATH, 'house', '--json', 'Verify DAV 57344'],
      { env: { ...process.env, OMEGA_API_URL: apiUrl } },
    );
    const bridgeOut = JSON.parse(bridgeRaw);
    assert.equal(bridgeOut.mode, 'bridge');
    assert.equal(bridgeOut.bridge.status, 'VERIFIED');
    assert.equal(bridgeOut.bridge.actionId, 'dav-tensor-verify');

    const { stdout: bodyRaw } = await execFileAsync(process.execPath, [CLI_PATH, 'house', '--body', '--json'], {
      env: { ...process.env, OMEGA_API_URL: apiUrl },
    });
    const bodyOut = JSON.parse(bodyRaw);
    assert.equal(bodyOut.mode, 'body');
    assert.equal(bodyOut.dav8Checksum, 57344);
    assert.equal(typeof bodyOut.houseBody.entityCount, 'number');
    assert.equal(bodyOut.houseBody.ledgerMutation, false);

    const closedPort = await getUnusedPort();
    let offlineExitCode = 0;
    let offlineStdout = '';
    try {
      await execFileAsync(process.execPath, [CLI_PATH, 'house', '--json'], {
        env: { ...process.env, OMEGA_API_URL: `http://127.0.0.1:${closedPort}` },
      });
    } catch (err: any) {
      offlineExitCode = err.code ?? 1;
      offlineStdout = String(err.stdout ?? '');
    }
    assert.equal(offlineExitCode, 1);
    const offlineJson = JSON.parse(offlineStdout);
    assert.equal(offlineJson.status, 'UNKNOWN');
    assert.equal(offlineJson.dav8.checksum, 57344);

    let bodyExit = 0;
    let bodyStdout = '';
    try {
      const offlineBody = await execFileAsync(process.execPath, [CLI_PATH, 'house', '--body', '--json'], {
        env: { ...process.env, OMEGA_API_URL: `http://127.0.0.1:${closedPort}` },
      });
      bodyStdout = offlineBody.stdout;
    } catch (err: any) {
      bodyExit = err.code ?? 1;
      bodyStdout = String(err.stdout ?? '');
    }
    assert.equal(bodyExit, 0);
    const localBody = JSON.parse(bodyStdout);
    assert.equal(localBody.source, 'LOCAL_CHECKOUT');
    assert.equal(localBody.status, 'UNKNOWN');
    assert.equal(localBody.ledgerMutation, false);
    assert.equal(localBody.execution, 'NOT_EXECUTED');
    assert.equal(localBody.dav8.checksum, 57344);
    assert.equal(localBody.dav8.status, 'VERIFIED');
    assert.deepEqual(
      localBody.ports.map((port: { status: string }) => port.status),
      ['UNKNOWN', 'UNKNOWN', 'UNKNOWN', 'UNKNOWN']
    );
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
