import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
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

    const { stdout: syncRaw } = await execFileAsync(
      process.execPath,
      [CLI_PATH, 'sync', '--json', 'Synchronize across IDEs'],
      { env: { ...process.env, OMEGA_API_URL: apiUrl } },
    );
    const syncOut = JSON.parse(syncRaw);
    assert.equal(syncOut.status, 'VERIFIED');
    assert.match(syncOut.syncDigest, /^[0-9a-f]{64}$/);
    assert.ok(syncOut.syncBlock.includes('# OCEANICOS::SYNC [ENTITY]'));

    const { stdout: waterRaw } = await execFileAsync(
      process.execPath,
      [CLI_PATH, 'house', '--water', '--json', 'Sync brain mind soul water'],
      { env: { ...process.env, OMEGA_API_URL: apiUrl } },
    );
    const waterOut = JSON.parse(waterRaw);
    assert.equal(waterOut.mode, 'water');
    assert.equal(waterOut.waterSync.status, 'VERIFIED');
    assert.equal(waterOut.waterSync.water.stagesCount, 8);
    assert.match(waterOut.waterSync.waterSyncDigest, /^[0-9a-f]{64}$/);
    assert.equal(waterOut.waterSync.projection360.roundTrip.status, 'VERIFIED');
    assert.equal(waterOut.waterSync.projection360.capacity, 256);
    assert.equal(waterOut.waterSync.taproot.status, 'VERIFIED');
    assert.equal(waterOut.waterSync.taproot.halt, null);
    assert.equal(waterOut.waterSync.taproot.execution, 'NOT_EXECUTED');
    assert.match(waterOut.waterSync.taproot.anchorDigest, /^[0-9a-f]{64}$/);

    const { stdout: bodyRaw } = await execFileAsync(
      process.execPath,
      [CLI_PATH, 'house', '--body', '--expand', '--json'],
      { env: { ...process.env, OMEGA_API_URL: apiUrl } },
    );
    const bodyOut = JSON.parse(bodyRaw);
    assert.equal(bodyOut.mode, 'body');
    assert.equal(bodyOut.source, 'LIVE_API');
    assert.equal(bodyOut.houseBody.ledgerMutation, false);
    assert.equal(bodyOut.houseBody.execution, 'NOT_EXECUTED');
    assert.equal(bodyOut.houseBody.projection360.records, 8);
    assert.equal(bodyOut.houseBody.projection360.coordinates.length, 8);
    assert.equal(bodyOut.houseBody.projection360.roundTrip.lossless, true);
    assert.equal(bodyOut.apiReverseExpand.status, 'EXPANDED');
    assert.equal(bodyOut.apiReverseExpand.digestMatches, true);
    assert.equal(bodyOut.apiReverseExpand.entries.length, 8);

    const { stdout: llmRaw } = await execFileAsync(
      process.execPath,
      [CLI_PATH, 'house', '--llm', '--json'],
      { env: { ...process.env, OMEGA_API_URL: apiUrl } },
    );
    const llmOut = JSON.parse(llmRaw);
    assert.equal(llmOut.mode, 'llm');
    assert.equal(llmOut.dav8Checksum, 57344);
    assert.ok(llmOut.llmHealth.status === 'VERIFIED' || llmOut.llmHealth.status === 'UNKNOWN');
    assert.ok(llmOut.llmHealth.httpStatus === 200 || llmOut.llmHealth.httpStatus === 503);

    const { stdout: ragStatusRaw } = await execFileAsync(
      process.execPath,
      [CLI_PATH, 'house', '--rag-status', '--json'],
      { env: { ...process.env, OMEGA_API_URL: apiUrl } },
    );
    const ragStatusOut = JSON.parse(ragStatusRaw);
    assert.equal(ragStatusOut.mode, 'rag-status');
    assert.ok(ragStatusOut.ragStatus.status === 'VERIFIED' || ragStatusOut.ragStatus.status === 'UNKNOWN');
    assert.equal(ragStatusOut.ragStatus.execution, 'NOT_EXECUTED');

    const { stdout: ragIndexRaw } = await execFileAsync(
      process.execPath,
      [CLI_PATH, 'house', '--rag-index', '--json', 'Evidence-bound clean water'],
      { env: { ...process.env, OMEGA_API_URL: apiUrl } },
    );
    const ragIndexOut = JSON.parse(ragIndexRaw);
    assert.equal(ragIndexOut.mode, 'rag-index');
    assert.ok(ragIndexOut.ragIndex.status === 'VERIFIED' || ragIndexOut.ragIndex.status === 'UNKNOWN');
    assert.equal(ragIndexOut.ragIndex.execution === 'EXECUTED' || ragIndexOut.ragIndex.execution === 'NOT_EXECUTED', true);

    const { stdout: ragSearchRaw } = await execFileAsync(
      process.execPath,
      [CLI_PATH, 'house', '--rag-search', '--json', 'clean water evidence'],
      { env: { ...process.env, OMEGA_API_URL: apiUrl } },
    );
    const ragSearchOut = JSON.parse(ragSearchRaw);
    assert.equal(ragSearchOut.mode, 'rag-search');
    assert.ok(ragSearchOut.ragSearch.status === 'VERIFIED' || ragSearchOut.ragSearch.status === 'UNKNOWN');

    const { stdout: taprootLawRaw } = await execFileAsync(
      process.execPath,
      [CLI_PATH, 'house', '--taproot', '--json'],
      { env: { ...process.env, OMEGA_API_URL: apiUrl } },
    );
    const taprootLawOut = JSON.parse(taprootLawRaw);
    assert.equal(taprootLawOut.mode, 'taproot');
    assert.equal(taprootLawOut.taproot.status, 'VERIFIED');
    assert.equal(taprootLawOut.taproot.execution, 'NOT_EXECUTED');
    assert.equal(taprootLawOut.taproot.ledgerMutation, false);
    assert.equal(taprootLawOut.taproot.selfCheck.cases.length, 5);
    assert.ok(taprootLawOut.taproot.selfCheck.cases.every((entry: { matches: boolean }) => entry.matches));

    const observed = 'the gate recomputed the digest and met the declared expectation';
    const taprootSurface = JSON.stringify({
      claim: 'The taproot kernel attests a record',
      observation: { source: 'cli', detail: 'typed by hand', epistemic: 'FACT' },
      observed,
      evidence: { kind: 'digest', digest: createHash('sha256').update(observed, 'utf8').digest('hex') },
      authority: { granted: 'READ_ONLY', required: 'READ_ONLY' },
      action: { declared: 'attest this record' },
      symbols: ['omi'],
    });
    const { stdout: taprootRunRaw } = await execFileAsync(
      process.execPath,
      [CLI_PATH, 'house', '--taproot-run', taprootSurface, '--json'],
      { env: { ...process.env, OMEGA_API_URL: apiUrl } },
    );
    const taprootRunOut = JSON.parse(taprootRunRaw);
    assert.equal(taprootRunOut.mode, 'taproot-run');
    assert.equal(taprootRunOut.taprootRun.status, 'VERIFIED');
    assert.equal(taprootRunOut.taprootRun.execution, 'NOT_EXECUTED');
    assert.equal(taprootRunOut.taprootRun.ledgerMutation, false);
    assert.match(taprootRunOut.taprootRun.anchorDigest, /^[0-9a-f]{64}$/);

    const { stdout: asyncRaw } = await execFileAsync(
      process.execPath,
      [CLI_PATH, 'house', '--async', '--json'],
      { env: { ...process.env, OMEGA_API_URL: apiUrl } },
    );
    const asyncOut = JSON.parse(asyncRaw);
    assert.equal(asyncOut.mode, 'async');
    assert.equal(asyncOut.dav8Checksum, 57344);
    assert.equal(asyncOut.asyncSweep.concurrentTasks, 5);
    assert.equal(asyncOut.asyncSweep.okun.contract, 'okun.os.v14');
    assert.match(asyncOut.asyncSweep.asyncDigest, /^[0-9a-f]{64}$/);
    assert.equal(asyncOut.asyncSweep.taproot.status, 'VERIFIED');
    assert.equal(asyncOut.asyncSweep.taproot.execution, 'NOT_EXECUTED');
    assert.match(asyncOut.asyncSweep.taproot.anchorDigest, /^[0-9a-f]{64}$/);

    const { stdout: okunStateRaw } = await execFileAsync(
      process.execPath,
      [CLI_PATH, 'house', '--okun', '--json'],
      { env: { ...process.env, OMEGA_API_URL: apiUrl } },
    );
    const okunStateOut = JSON.parse(okunStateRaw);
    assert.equal(okunStateOut.mode, 'okun');
    assert.equal(okunStateOut.action, 'state');
    assert.equal(okunStateOut.okun.status, 'OBSERVED');
    assert.equal(okunStateOut.okun.kernel.contract, 'okun.os.v14');
    assert.equal(okunStateOut.okun.kernel.tensorChecksumN4, 1536);

    const { stdout: okunExecRaw } = await execFileAsync(
      process.execPath,
      [CLI_PATH, 'house', '--okun', '--json', 'Execute verified water telemetry'],
      { env: { ...process.env, OMEGA_API_URL: apiUrl } },
    );
    const okunExecOut = JSON.parse(okunExecRaw);
    assert.equal(okunExecOut.mode, 'okun');
    assert.equal(okunExecOut.action, 'execute');
    assert.equal(okunExecOut.okun.contract, 'okun.os.v14');
    assert.equal(okunExecOut.okun.status, 'VERIFIED');
    assert.equal(okunExecOut.okun.basin, 'water');
    assert.equal(okunExecOut.okun.domain, 'software');
    assert.equal(okunExecOut.okun.tensorChecksumN4, 1536);

    const { stdout: chatRaw } = await execFileAsync(
      process.execPath,
      [CLI_PATH, 'house', '--chat', '--json', 'Check the whole house across all 5 ports'],
      { env: { ...process.env, OMEGA_API_URL: apiUrl } },
    );
    const chatOut = JSON.parse(chatRaw);
    assert.equal(chatOut.mode, 'chat');
    assert.equal(chatOut.dav8Checksum, 57344);
    assert.equal(chatOut.chat.status, 'VERIFIED');
    assert.equal(chatOut.chat.engine, 'local-deterministic');
    assert.match(chatOut.chat.evidence_hash, /^[0-9a-f]{64}$/);
    assert.ok(chatOut.chat.response.includes(':3000 VibeOS'));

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

    const { stdout: offlineBodyRaw } = await execFileAsync(
      process.execPath,
      [CLI_PATH, 'house', '--body', '--json'],
      { env: { ...process.env, OMEGA_API_URL: `http://127.0.0.1:${closedPort}` } },
    );
    const offlineBody = JSON.parse(offlineBodyRaw);
    assert.equal(offlineBody.mode, 'body');
    assert.equal(offlineBody.source, 'LOCAL_CHECKOUT');
    assert.equal(offlineBody.houseBody.source, 'LOCAL_CHECKOUT');
    assert.equal(offlineBody.houseBody.liveApi, 'UNREACHABLE');
    assert.equal(offlineBody.houseBody.status, 'UNKNOWN');
    assert.equal(offlineBody.houseBody.ledgerMutation, false);
    assert.equal(offlineBody.houseBody.execution, 'NOT_EXECUTED');
    assert.equal(offlineBody.houseBody.entityCount, 1);
    assert.equal(offlineBody.houseBody.davInvariants.n8, 57344);
    const apiLimb = offlineBody.houseBody.limbs.find((limb: { id: string }) => limb.id === 'api');
    assert.equal(apiLimb.status, 'UNKNOWN');

    let offlineTaprootExit = 0;
    let offlineTaprootStdout = '';
    try {
      await execFileAsync(process.execPath, [CLI_PATH, 'house', '--taproot', '--json'], {
        env: { ...process.env, OMEGA_API_URL: `http://127.0.0.1:${closedPort}` },
      });
    } catch (err: any) {
      offlineTaprootExit = err.code ?? 1;
      offlineTaprootStdout = String(err.stdout ?? '');
    }
    assert.equal(offlineTaprootExit, 1);
    const offlineTaproot = JSON.parse(offlineTaprootStdout);
    assert.equal(offlineTaproot.mode, 'taproot');
    assert.equal(offlineTaproot.taproot.status, 'UNKNOWN');
    assert.equal(offlineTaproot.taproot.execution, 'NOT_EXECUTED');
    assert.equal(offlineTaproot.taproot.ledgerMutation, false);
    assert.ok(offlineBody.houseBody.limbs.every((limb: { id: string; status: string }) => (
      limb.id === 'dav' || limb.status === 'UNKNOWN'
    )));

    // dev-server --status probes the 5 House ports read-only without spawning processes
    const { stdout: devStatusRaw } = await execFileAsync(
      process.execPath,
      [resolve(process.cwd(), 'bin/dev-server.mjs'), '--status'],
    );
    const devStatus = JSON.parse(devStatusRaw);
    assert.equal(devStatus.totalPorts, 5);
    assert.equal(typeof devStatus.activeCount, 'number');
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
