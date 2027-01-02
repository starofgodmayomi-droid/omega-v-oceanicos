import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import test from 'node:test';
import {
  evaluateFourBeatOmiWave,
  reconcileVroSymmetry,
  simulateBoundedOmiWave,
  stageVroDelta,
} from '../../packages/mini/dist/index.js';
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

test('stageVroDelta and reconcileVroSymmetry enforce 11:11 independent-source discipline and FLIP_SWITCH=false', async () => {
  const blocked = await stageVroDelta({
    intent: 'Dispatch external wave',
    flipSwitchDispatchRequested: true,
  });
  assert.equal(blocked.accepted, false);
  assert.equal(blocked.httpStatus, 503);
  assert.equal(blocked.status, 'NOT_EXECUTED');
  assert.equal(blocked.reasonCode, 'FLIP_SWITCH_ARMED');

  const g0Violation = await stageVroDelta({
    intent: 'Stage delta',
    surfacePaths: ['taproot/state.json'],
  });
  assert.equal(g0Violation.accepted, false);
  assert.equal(g0Violation.httpStatus, 422);
  assert.equal(g0Violation.status, 'DIVERGENT');

  const staged = await stageVroDelta({
    intent: 'Stage Lagos cistern observation delta',
    expected: 'Cistern reserve >= 400L',
    channels: {
      flow: 'cistern-reserve-420L',
      delta: 'vr0-1',
      vector: 'V1_FLOW',
      resonance: 'kept-private-in-taproot',
      origin: 'kept-private-in-sanctuary',
    },
  });
  assert.equal(staged.accepted, true);
  assert.equal(staged.httpStatus, 201);
  assert.equal(staged.status, 'NOT_EXECUTED');
  assert.equal(staged.outboxState, 'STAGED_ONLY');
  assert.equal(staged.transport, 'NONE');
  assert.equal(staged.externalNetworkSent, false);
  assert.equal(staged.flipSwitch, false);
  assert.match(staged.vr0Digest ?? '', /^[a-f0-9]{64}$/);

  const callerEcho = reconcileVroSymmetry({
    expected: staged.expected,
    observed: staged.expected,
    source: 'caller',
  });
  assert.equal(callerEcho.status, 'UNKNOWN');
  assert.equal(callerEcho.symmetry11_11, 'UNVERIFIED');
  assert.equal(callerEcho.reasonCode, 'INDEPENDENT_SOURCE_REQUIRED');

  const mismatch = reconcileVroSymmetry({
    expected: staged.expected,
    observed: 'Cistern reserve 150L',
    source: 'independent',
  });
  assert.equal(mismatch.status, 'DIVERGENT');
  assert.equal(mismatch.symmetry11_11, 'DIVERGENT');

  const aligned = reconcileVroSymmetry({
    expected: staged.expected,
    observed: staged.expected,
    source: 'independent',
  });
  assert.equal(aligned.status, 'VERIFIED');
  assert.equal(aligned.symmetry11_11, 'ALIGNED');
  assert.equal(aligned.observedDigest, aligned.expectedDigest);
});

test('simulateBoundedOmiWave is deterministic, conserved, zero-skim, and never verified=true', async () => {
  const sim = simulateBoundedOmiWave({ nodes: 16, rounds: 4, unitFlow: 10, supportWeight: 1 });
  assert.equal(sim.status, 'SIMULATED');
  assert.equal(sim.verified, false);
  assert.equal(sim.execution, 'NOT_EXECUTED');
  assert.equal(sim.externalPayments, 'NONE');
  assert.equal(sim.transport, 'NONE');
  assert.equal(sim.middlemanSkim, 0);
  assert.equal(sim.allRoundsConserved, true);
  assert.equal(sim.allDerivativesNonNegative, true);
  assert.equal(sim.totalConservedFlow, 16 * 10 * 4);

  const unbounded = simulateBoundedOmiWave({ nodes: 8_000_000_000, rounds: 1 });
  assert.equal(unbounded.status, 'INVALID');
  assert.equal(unbounded.verified, false);
  assert.equal(unbounded.reasonCode, 'WAVE_BOUNDS_EXCEEDED');

  const fourBeat = await evaluateFourBeatOmiWave({
    intent: 'Circulate mutual care locally',
    context: 'Lagos house taproot',
    nodes: 8,
    rounds: 4,
  });
  assert.equal(fourBeat.status, 'SIMULATED');
  assert.equal(fourBeat.verified, false);
  assert.equal(fourBeat.execution, 'NOT_EXECUTED');
  assert.equal(fourBeat.beats.length, 4);
  assert.equal(fourBeat.triad?.formula, 'Spirit ⊗ Body ⊗ Soul');
  assert.equal(fourBeat.triad?.body.middlemanSkim, 0);
  assert.equal(fourBeat.triad?.soul.deltaSoulNonNegative, true);

  const fourBeatLeaked = await evaluateFourBeatOmiWave({
    intent: 'Leak secret',
    surfacePaths: ['taproot/ancestral.txt'],
  });
  assert.equal(fourBeatLeaked.status, 'DIVERGENT');
  assert.equal(fourBeatLeaked.httpStatus, 422);
});

test('VRØ Vault HTTP surface persists hash chain across restarts and preserves kai_ledger.json', async () => {
  const ledgerPath = resolve(process.cwd(), 'kai_ledger.json');
  const ledgerBefore = readFileSync(ledgerPath, 'utf8');
  const dir = mkdtempSync(join(tmpdir(), 'omega-vro-vault-'));
  const dbPath = join(dir, 'ledger.db');

  let stagedId = '';
  let expectedText = 'Lagos local cistern reading synced';

  {
    const app = createApp(dbPath, false, { allowUnsignedCycle: true, eteSanctuaryEnabled: true });
    try {
      await app.ready();

      const blocked503 = await app.inject({
        method: 'POST',
        url: '/v1/house/vro-vault/stage',
        payload: { intent: 'Dispatch externally', flipSwitchDispatchRequested: true },
      });
      assert.equal(blocked503.statusCode, 503);
      assert.equal(blocked503.json().status, 'NOT_EXECUTED');

      const stagedRes = await app.inject({
        method: 'POST',
        url: '/api/v1/house/vro-vault/stage',
        payload: {
          intent: 'Stage bounded Lagos water delta',
          expected: expectedText,
          target: 'local-canopy-outbox',
        },
      });
      assert.equal(stagedRes.statusCode, 201);
      const stagedBody = stagedRes.json();
      assert.equal(stagedBody.status, 'NOT_EXECUTED');
      assert.equal(stagedBody.outboxState, 'STAGED_ONLY');
      assert.equal(stagedBody.transport, 'NONE');
      stagedId = stagedBody.entry.id;

      const callerRes = await app.inject({
        method: 'POST',
        url: `/v1/house/vro-vault/${stagedId}/reconcile`,
        payload: { observed: expectedText, source: 'caller' },
      });
      assert.equal(callerRes.statusCode, 200);
      assert.equal(callerRes.json().status, 'UNKNOWN');
      assert.equal(callerRes.json().symmetry11_11, 'UNVERIFIED');

      const alignedRes = await app.inject({
        method: 'POST',
        url: `/v1/house/vro-vault/${stagedId}/reconcile`,
        payload: { observed: expectedText, source: 'independent' },
      });
      assert.equal(alignedRes.statusCode, 200);
      assert.equal(alignedRes.json().status, 'VERIFIED');
      assert.equal(alignedRes.json().symmetry11_11, 'ALIGNED');
    } finally {
      await app.close();
    }
  }

  // Reopen app against same SQLite path to verify persistence and chain verification
  {
    const app2 = createApp(dbPath, false, { allowUnsignedCycle: true, eteSanctuaryEnabled: true });
    try {
      await app2.ready();
      const listRes = await app2.inject({ method: 'GET', url: '/v1/house/vro-vault' });
      assert.equal(listRes.statusCode, 200);
      const listBody = listRes.json();
      assert.equal(listBody.summary.total, 1);
      assert.equal(listBody.summary.verified, 1);
      assert.equal(listBody.summary.externalSendsExecuted, 0);
      assert.equal(listBody.summary.chain.valid, true);
      assert.equal(listBody.entries[0].id, stagedId);

      const waveOk = await app2.inject({
        method: 'POST',
        url: '/api/v1/house/omi-wave/simulate',
        payload: { nodes: 8, rounds: 4, unitFlow: 10 },
      });
      assert.equal(waveOk.statusCode, 200);
      assert.equal(waveOk.json().verified, false);
      assert.equal(waveOk.json().middlemanSkim, 0);
      assert.equal(waveOk.json().triad.formula, 'Spirit ⊗ Body ⊗ Soul');

      const fourBeatRes = await app2.inject({
        method: 'POST',
        url: '/v1/house/omi-wave/four-beat',
        payload: {
          intent: 'Stage Four-Beat Proof-of-Flow receipt',
          nodes: 8,
          rounds: 2,
          stageProofOfFlow: true,
        },
      });
      assert.equal(fourBeatRes.statusCode, 200);
      const fourBeatBody = fourBeatRes.json();
      assert.equal(fourBeatBody.status, 'SIMULATED');
      assert.equal(fourBeatBody.verified, false);
      assert.equal(fourBeatBody.execution, 'NOT_EXECUTED');
      assert.equal(fourBeatBody.beats.length, 4);
      assert.equal(fourBeatBody.stagedEntry?.outboxState, 'STAGED_ONLY');
      assert.equal(fourBeatBody.stagedEntry?.transport, 'NONE');

      const waveBad = await app2.inject({
        method: 'POST',
        url: '/v1/house/omi-wave/simulate',
        payload: { nodes: 8_000_000_000, rounds: 4 },
      });
      assert.equal(waveBad.statusCode, 400);
      assert.equal(waveBad.json().status, 'INVALID');
    } finally {
      await app2.close();
      rmSync(dir, { recursive: true, force: true });
    }
  }

  const ledgerAfter = readFileSync(ledgerPath, 'utf8');
  assert.equal(ledgerAfter, ledgerBefore);
});

test('oceanicos house --vault and --wave work live and fail closed offline', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'omega-vro-cli-'));
  const app = createApp(join(dir, 'ledger.db'), false, { allowUnsignedCycle: true });

  try {
    await app.listen({ host: '127.0.0.1', port: 0 });
    const addr = app.server.address();
    if (!addr || typeof addr === 'string') throw new Error('Expected TCP port');
    const apiUrl = `http://127.0.0.1:${addr.port}`;

    const { stdout: vaultRaw } = await execFileAsync(
      process.execPath,
      [CLI_PATH, 'house', '--vault', '--json', 'Stage CLI VR0 test'],
      { env: { ...process.env, OMEGA_API_URL: apiUrl } },
    );
    const vaultOut = JSON.parse(vaultRaw);
    assert.equal(vaultOut.mode, 'vault');
    assert.equal(vaultOut.source, 'LIVE_API');
    assert.equal(vaultOut.vroVault.outboxState, 'STAGED_ONLY');
    assert.equal(vaultOut.vroVault.execution, 'NOT_EXECUTED');
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }

  const unusedPort = await getUnusedPort();
  const { stdout: offlineWaveRaw } = await execFileAsync(
    process.execPath,
    [CLI_PATH, 'house', '--wave', '--json'],
    { env: { ...process.env, OMEGA_API_URL: `http://127.0.0.1:${unusedPort}` } },
  );
  const offlineWave = JSON.parse(offlineWaveRaw);
  assert.equal(offlineWave.mode, 'wave');
  assert.equal(offlineWave.source, 'LOCAL_CHECKOUT');
  assert.equal(offlineWave.wave.status, 'SIMULATED');
  assert.equal(offlineWave.wave.verified, false);
  assert.equal(offlineWave.wave.externalPayments, 'NONE');

  const { stdout: fourBeatCliRaw } = await execFileAsync(
    process.execPath,
    [CLI_PATH, 'house', '--wave', '--four-beat', '--json', 'Seed and Egg mutual care'],
    { env: { ...process.env, OMEGA_API_URL: `http://127.0.0.1:${unusedPort}` } },
  );
  const fourBeatCli = JSON.parse(fourBeatCliRaw);
  assert.equal(fourBeatCli.mode, 'four-beat-wave');
  assert.equal(fourBeatCli.source, 'LOCAL_CHECKOUT');
  assert.equal(fourBeatCli.wave.status, 'SIMULATED');
  assert.equal(fourBeatCli.wave.beats.length, 4);
  assert.equal(fourBeatCli.wave.triad.formula, 'Spirit ⊗ Body ⊗ Soul');
});
