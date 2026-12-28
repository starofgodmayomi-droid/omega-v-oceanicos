import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import {
  REPO_OUTWARD_RING,
  compressOkunWaterAndOil,
  compressWaterAndOil,
} from '../../packages/mini/dist/index.js';
import { createApp } from '../../apps/api/dist/index.js';
import { inspectWorkspaceDependencyGraph } from '../../apps/api/dist/dependency-route.js';

function makeValidLedger(count: number): {
  protocol: string;
  entries: Array<{
    timestamp: string;
    agent_id: string;
    branch: string;
    status: 'VERIFIED';
    files_touched: string[];
    tests_passed: boolean;
    evidence_hash: string;
    next_delta: string;
  }>;
} {
  const baseMs = Date.parse('2026-10-01T00:00:00.000Z');
  const entries = Array.from({ length: count }, (_, idx) => ({
    timestamp: new Date(baseMs + idx * 1000).toISOString(),
    agent_id: `worker-${idx + 1}`,
    branch: 'agent/antigravity/p23-house-360-expand-coordinates-and-belville-ui',
    status: 'VERIFIED' as const,
    files_touched: ['README.md'],
    tests_passed: true,
    evidence_hash: `${String(idx + 1).padStart(8, '0')}${'a'.repeat(56)}`,
    next_delta: `delta-${idx + 1}`,
  }));
  return {
    protocol: 'ΩVØØS-SWARM/1',
    entries,
  };
}

test('evals, release, and century routes read live repo ledger, outward ring, and manifests cleanly', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'omega-live-truth-'));
  const app = createApp(join(directory, 'ledger.db'), false, { allowUnsignedCycle: true });
  const rootLedger = JSON.parse(readFileSync(resolve(process.cwd(), 'kai_ledger.json'), 'utf8')) as {
    entries: Array<{ evidence_hash: string | null }>;
  };

  try {
    await app.ready();

    const evalsRes = await app.inject({ method: 'GET', url: '/v1/evals/status' });
    assert.equal(evalsRes.statusCode, 200);
    const evalsBody = evalsRes.json();
    assert.equal(evalsBody.status, 'OBSERVED');
    assert.equal(evalsBody.evals.evalRunObserved, false);
    assert.equal(evalsBody.evals.evidenceBoundary, 'CONFIG_AND_LEDGER_OBSERVED_NOT_LIVE_TEST_EXECUTION');
    assert.ok(evalsBody.evals.domSuites >= 11, `expected >= 11 DOM suites, got ${evalsBody.evals.domSuites}`);
    assert.ok(evalsBody.evals.domTests >= 130, `expected >= 130 DOM tests, got ${evalsBody.evals.domTests}`);
    assert.ok(
      evalsBody.evals.integrationSuites >= 47,
      `expected >= 47 integration suites, got ${evalsBody.evals.integrationSuites}`,
    );
    assert.equal(evalsBody.evals.swarmReceipts, rootLedger.entries.length);
    assert.equal(evalsBody.evals.swarmProtocol, 'VERIFIED');

    const releaseRes = await app.inject({ method: 'GET', url: '/v1/ecosystem/release' });
    assert.equal(releaseRes.statusCode, 200);
    const releaseBody = releaseRes.json();
    assert.equal(releaseBody.status, 'VERIFIED');
    assert.equal(releaseBody.attestation.equations.davChecksumN8, 57344);
    assert.equal(releaseBody.attestation.seal.algorithm, 'SHA256-LEDGER-LINKED');
    assert.equal(releaseBody.attestation.seal.evidenceHash, rootLedger.entries.at(-1)?.evidence_hash);
    assert.equal(releaseBody.attestation.seal.verdict, 'VERIFIED');
    assert.match(
      releaseBody.attestation.convergence.outwardRingCompressed,
      new RegExp(`^${REPO_OUTWARD_RING.length}/${REPO_OUTWARD_RING.length} files \\(digest: [0-9a-f]{64}\\)$`),
    );

    const centuryRes = await app.inject({ method: 'GET', url: '/v1/ecosystem/century' });
    assert.equal(centuryRes.statusCode, 200);
    const centuryBody = centuryRes.json();
    assert.equal(centuryBody.status, 'VERIFIED');
    assert.equal(centuryBody.century.proofs.totalReceipts, rootLedger.entries.length);
    assert.equal(centuryBody.century.proofs.davInvariantN8, 57344);
    assert.equal(centuryBody.century.seal.verdict, 'VERIFIED');
  } finally {
    await app.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('evals, release, and century fail closed on corrupt ledger and under-100 receipt counts', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'omega-corrupt-truth-'));
  const corruptLedgerPath = join(directory, 'corrupt-ledger.json');
  writeFileSync(corruptLedgerPath, '{ invalid json');

  const smallLedgerPath = join(directory, 'small-ledger.json');
  writeFileSync(smallLedgerPath, JSON.stringify(makeValidLedger(2), null, 2));

  const corruptApp = createApp(join(directory, 'corrupt.db'), false, {
    allowUnsignedCycle: true,
    saosOptions: { ledgerPath: corruptLedgerPath },
  });
  const smallApp = createApp(join(directory, 'small.db'), false, {
    allowUnsignedCycle: true,
    saosOptions: { ledgerPath: smallLedgerPath },
  });

  try {
    await corruptApp.ready();
    const corruptEvals = (await corruptApp.inject({ method: 'GET', url: '/v1/evals/status' })).json();
    assert.equal(corruptEvals.status, 'UNKNOWN');
    assert.equal(corruptEvals.evals.swarmProtocol, 'UNKNOWN');
    assert.equal(corruptEvals.evals.swarmReceipts, 0);

    const corruptRelease = (await corruptApp.inject({ method: 'GET', url: '/v1/ecosystem/release' })).json();
    assert.equal(corruptRelease.status, 'UNKNOWN');
    assert.equal(corruptRelease.attestation.seal.verdict, 'UNKNOWN');
    assert.equal(corruptRelease.attestation.seal.evidenceHash, null);

    const corruptCentury = (await corruptApp.inject({ method: 'GET', url: '/v1/ecosystem/century' })).json();
    assert.equal(corruptCentury.status, 'UNKNOWN');
    assert.equal(corruptCentury.century.seal.verdict, 'UNKNOWN');

    await smallApp.ready();
    const smallRelease = (await smallApp.inject({ method: 'GET', url: '/v1/ecosystem/release' })).json();
    assert.equal(smallRelease.status, 'VERIFIED');
    assert.match(smallRelease.attestation.convergence.swarmLedgerReceipts, /^2 verified/);

    const smallCentury = (await smallApp.inject({ method: 'GET', url: '/v1/ecosystem/century' })).json();
    assert.equal(smallCentury.status, 'UNKNOWN');
    assert.equal(smallCentury.century.proofs.totalReceipts, 2);
    assert.equal(smallCentury.century.seal.verdict, 'UNKNOWN');
  } finally {
    await corruptApp.close();
    await smallApp.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('edge status reflects live OMEGA_REDIS_URL and OCEANIC_APPROVAL_TOKEN without leaking secret values', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'omega-edge-config-'));
  const prevRedis = process.env.OMEGA_REDIS_URL;
  const prevApproval = process.env.OCEANIC_APPROVAL_TOKEN;
  process.env.OMEGA_REDIS_URL = 'redis://secret-pass@127.0.0.1:6379';
  process.env.OCEANIC_APPROVAL_TOKEN = 'okun-top-secret-token-value';
  const app = createApp(join(directory, 'edge.db'), false, { allowUnsignedCycle: true });

  try {
    await app.ready();
    const res = await app.inject({ method: 'GET', url: '/v1/edge/status' });
    assert.equal(res.statusCode, 200);
    const body = res.json();
    assert.equal(body.status, 'OBSERVED');
    assert.equal(body.edge.semanticCache.provider, 'redis-configured');
    assert.equal(body.edge.semanticCache.redisConfigured, true);
    assert.equal(body.edge.finOps.approvalTokenConfigured, true);
    assert.equal(JSON.stringify(body).includes('secret-pass'), false);
    assert.equal(JSON.stringify(body).includes('okun-top-secret-token-value'), false);
  } finally {
    if (prevRedis === undefined) delete process.env.OMEGA_REDIS_URL;
    else process.env.OMEGA_REDIS_URL = prevRedis;
    if (prevApproval === undefined) delete process.env.OCEANIC_APPROVAL_TOKEN;
    else process.env.OCEANIC_APPROVAL_TOKEN = prevApproval;
    await app.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('Òkun.OS kernel enforces Sync.Wu redaction, idempotency, balanced debit_minor, Àṣẹ gate, and Sync/Drop cleanup', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'omega-okun-os-'));
  mkdirSync(directory, { recursive: true });
  let configuredApprovalToken = 'ase-live-approval-2026-token';
  const app = createApp(join(directory, 'okun.db'), false, {
    allowUnsignedCycle: true,
    okunOptions: {
      approvalTokenResolver: () => configuredApprovalToken,
    },
  });

  try {
    await app.ready();

    const initialState = (await app.inject({ method: 'GET', url: '/v1/okun/state' })).json();
    assert.equal(initialState.status, 'OBSERVED');
    assert.equal(initialState.kernel.contract, 'okun.os.v14');
    assert.deepEqual(initialState.kernel.basins, ['water', 'oil', 'money']);
    assert.equal(initialState.kernel.domains.length, 6);
    assert.equal(initialState.kernel.active_ui_cards, 0);
    assert.equal(initialState.kernel.tensorChecksumN4, 1536);
    const declared = initialState.criticalCompression;
    assert.deepEqual(declared.basins, ['water', 'oil']);
    assert.equal(declared.status, 'COMPRESSED');
    assert.equal(declared.execution, 'NOT_EXECUTED');
    assert.equal(declared.moneyIncluded, false);
    assert.equal(declared.water, 'OBSERVED');
    assert.equal(declared.oil, 'OBSERVED');
    assert.match(declared.digest, /^[0-9a-f]{64}$/);
    assert.equal(declared.digest, compressWaterAndOil({
      water: { status: 'OBSERVED', detail: 'Declared Òkun water basin. No field probe is attached to this read.' },
      oil: { status: 'OBSERVED', detail: 'Declared Òkun oil basin. No field probe is attached to this read.' },
    }).digest);

    const missingOil = compressWaterAndOil({
      water: { status: 'OBSERVED', detail: 'water read' },
    });
    assert.equal(missingOil.status, 'UNKNOWN');
    assert.equal(missingOil.digest, null);
    assert.equal(missingOil.oil, 'UNKNOWN');

    const divergentOil = compressWaterAndOil({
      water: { status: 'OBSERVED', detail: 'water read' },
      oil: { status: 'DIVERGENT', detail: 'oil read' },
    });
    assert.equal(divergentOil.status, 'DIVERGENT');
    assert.equal(divergentOil.digest, null);

    const unknownWater = compressWaterAndOil({
      water: { status: 'UNKNOWN', detail: 'water unread' },
      oil: { status: 'OBSERVED', detail: 'oil read' },
    });
    assert.equal(unknownWater.status, 'UNKNOWN');
    assert.equal(unknownWater.digest, null);

    const verifiedPair = compressWaterAndOil({
      water: { status: 'VERIFIED', detail: 'water read' },
      oil: { status: 'VERIFIED', detail: 'oil read' },
    });
    assert.equal(verifiedPair.status, 'COMPRESSED');
    assert.notEqual(verifiedPair.status, 'VERIFIED');

    const simRes = await app.inject({
      method: 'POST',
      url: '/v1/okun/execute',
      headers: { 'idempotency-key': 'okun-key-1' },
      payload: {
        intent: 'Inspect water routing with sk-1234567890abcd and Bearer tok_secret999',
        basin: 'water',
        domain: 'software',
        mode: 'simulated',
        artifactKind: 'spec',
      },
    });
    assert.equal(simRes.statusCode, 200);
    const simBody = simRes.json();
    assert.equal(simBody.status, 'OBSERVED');
    assert.equal(simBody.replayed, false);
    assert.equal(simBody.redactedCount, 2);
    assert.equal(simBody.sanitizedIntent.includes('sk-1234567890abcd'), false);
    assert.equal(simBody.sanitizedIntent.includes('tok_secret999'), false);
    assert.equal(simBody.active_ui_cards, 0);
    assert.equal(simBody.dissolved, true);
    assert.equal(simBody.stamp, 'mode: "simulated" | basin: "water" | domain: "software" | active_ui_cards: 0');
    assert.equal(simBody.criticalCompression.status, 'UNKNOWN');
    assert.equal(simBody.criticalCompression.oil, 'UNKNOWN');
    assert.equal(simBody.criticalCompression.moneyIncluded, false);

    const replayBody = (
      await app.inject({
        method: 'POST',
        url: '/v1/okun/execute',
        headers: { 'idempotency-key': 'okun-key-1' },
        payload: {
          intent: 'Inspect water routing with sk-1234567890abcd and Bearer tok_secret999',
          basin: 'water',
          domain: 'software',
          mode: 'simulated',
          artifactKind: 'spec',
        },
      })
    ).json();
    assert.equal(replayBody.replayed, true);
    assert.equal(replayBody.cycleId, simBody.cycleId);

    const conflictRes = await app.inject({
      method: 'POST',
      url: '/v1/okun/execute',
      headers: { 'idempotency-key': 'okun-key-1' },
      payload: {
        intent: 'Different mutated intent',
        basin: 'water',
        domain: 'software',
        mode: 'simulated',
      },
    });
    assert.equal(conflictRes.statusCode, 409);
    assert.equal(conflictRes.json().error, 'IDEMPOTENCY_CONFLICT');

    const unbalancedBody = (
      await app.inject({
        method: 'POST',
        url: '/v1/okun/execute',
        payload: {
          intent: 'Attempt unbalanced treasury posting',
          basin: 'money',
          domain: 'commerce',
          mode: 'verified_local',
          ledgerEntries: [
            { account: 'cash_ngn', debit_minor: 5000, credit_minor: 0, currency: 'NGN' },
            { account: 'revenue', debit_minor: 0, credit_minor: 4500, currency: 'NGN' },
          ],
        },
      })
    ).json();
    assert.equal(unbalancedBody.success, false);
    assert.equal(unbalancedBody.status, 'DIVERGENT');
    assert.equal(unbalancedBody.code, 'UNBALANCED_LEDGER');

    const unapprovedBody = (
      await app.inject({
        method: 'POST',
        url: '/v1/okun/execute',
        payload: {
          intent: 'Settle balanced supplier invoice',
          basin: 'money',
          domain: 'commerce',
          mode: 'live_gated',
          impact: 'high_impact',
          ledgerEntries: [
            { account: 'treasury_ngn', debit_minor: 250000, credit_minor: 0, currency: 'NGN' },
            { account: 'supplier_payable', debit_minor: 0, credit_minor: 250000, currency: 'NGN' },
          ],
        },
      })
    ).json();
    assert.equal(unapprovedBody.success, false);
    assert.equal(unapprovedBody.status, 'NOT_EXECUTED');
    assert.equal(unapprovedBody.code, 'AWAITING_APPROVAL');
    assert.equal(unapprovedBody.gate, 'awaiting_approval');

    const wrongTokenBody = (
      await app.inject({
        method: 'POST',
        url: '/v1/okun/execute',
        headers: { 'x-approval-token': 'wrong-token' },
        payload: {
          intent: 'Settle balanced supplier invoice',
          basin: 'money',
          domain: 'commerce',
          mode: 'live_gated',
          impact: 'high_impact',
          ledgerEntries: [
            { account: 'treasury_ngn', debit_minor: 250000, credit_minor: 0, currency: 'NGN' },
            { account: 'supplier_payable', debit_minor: 0, credit_minor: 250000, currency: 'NGN' },
          ],
        },
      })
    ).json();
    assert.equal(wrongTokenBody.status, 'NOT_EXECUTED');
    assert.equal(wrongTokenBody.code, 'AWAITING_APPROVAL');

    const approvedBody = (
      await app.inject({
        method: 'POST',
        url: '/v1/okun/execute',
        headers: {
          'idempotency-key': 'okun-live-approved-1',
          'x-approval-token': configuredApprovalToken,
        },
        payload: {
          intent: 'Settle balanced supplier invoice',
          basin: 'money',
          domain: 'commerce',
          mode: 'live_gated',
          impact: 'high_impact',
          artifactKind: 'audit_log',
          ledgerEntries: [
            { account: 'treasury_ngn', debit_minor: 250000, credit_minor: 0, currency: 'NGN' },
            { account: 'supplier_payable', debit_minor: 0, credit_minor: 250000, currency: 'NGN' },
          ],
        },
      })
    ).json();
    assert.equal(approvedBody.success, true);
    assert.equal(approvedBody.status, 'VERIFIED');
    assert.equal(approvedBody.gate, 'clear');
    assert.equal(approvedBody.ledger.totalDebitMinor, 250000);
    assert.equal(approvedBody.ledger.totalCreditMinor, 250000);
    assert.equal(approvedBody.tensorChecksumN4, 1536);
    assert.equal(approvedBody.active_ui_cards, 0);
    assert.equal(approvedBody.stamp, 'mode: "live_gated" | basin: "money" | domain: "commerce" | active_ui_cards: 0');

    const finalState = (await app.inject({ method: 'GET', url: '/v1/okun/state' })).json();
    assert.equal(finalState.olokunMemory.memoryCount, 2);
    assert.equal(finalState.olokunMemory.ledgerEntryCount, 2);
    assert.equal(finalState.olokunMemory.idempotencyCount, 2);
    assert.equal(existsSync(join(directory, 'okun.db.okun.db')), true);

    const chatRes = await app.inject({
      method: 'POST',
      url: '/api/chat',
      payload: { intent: 'What can the whole house do across all ports?' },
    });
    assert.equal(chatRes.statusCode, 200);
    const chatBody = chatRes.json();
    assert.equal(chatBody.status, 'VERIFIED');
    assert.match(chatBody.response, /5-Port Sovereign Mesh/i);
    assert.match(chatBody.response, /Òkun\.OS v14/i);
    assert.match(chatBody.response, /:3000.*:3001.*:5000.*:8088.*:11434/);
    assert.match(chatBody.evidence_hash, /^[0-9a-f]{64}$/);
  } finally {
    await app.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('GET /v1/dependencies scans live pnpm-workspace.yaml, apps/api deps, and packages/* without stale 61b5fff data', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'omega-dep-map-live-'));
  const app = createApp(join(directory, 'deps.db'), false, { allowUnsignedCycle: true });

  const wsYaml = readFileSync(resolve(process.cwd(), 'pnpm-workspace.yaml'), 'utf8');
  const expectedWsCount = Array.from(wsYaml.matchAll(/^\s*-\s*['"]?packages\/([^'"\s]+)['"]?\s*$/gm)).length;

  try {
    await app.ready();
    const res = await app.inject({ method: 'GET', url: '/v1/dependencies' });
    assert.equal(res.statusCode, 200);
    const body = res.json();
    assert.equal(body.success, true);
    assert.equal(body.contract.schemaVersion, '3');
    assert.equal(body.contract.evidence.includes('61b5fff'), false);
    assert.equal(body.summary.built + body.summary.workspace, expectedWsCount);
    assert.equal(body.summary.built, 9);
    assert.equal(body.summary.workspace, 10);
    assert.equal(body.summary.total, body.nodes.length);
    assert.ok(body.summary.total >= 65, `expected >= 65 live packages on disk, got ${body.summary.total}`);
    assert.equal(
      body.nodes.some((n: { name: string }) => n.name === 'authorization'),
      false,
      'dist-only orphan cache folders must not be misclassified as packages',
    );
    const observerNode = body.nodes.find((n: { name: string }) => n.name === 'observer');
    assert.equal(observerNode?.classification, 'BUILT');
    assert.ok(observerNode && observerNode.lines < 100, `expected live observer lines < 100, got ${observerNode?.lines}`);

    const emptyGraph = inspectWorkspaceDependencyGraph(null);
    assert.equal(emptyGraph.summary.total, 0);
    assert.equal(emptyGraph.contract.evidence, 'UNOBSERVED');
  } finally {
    await app.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('GET /v1/house/async fans out concurrently with Promise.allSettled and preserves UNKNOWN on offline or rejected probes', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'omega-house-async-'));
  let online = true;
  let rejectCompanion = false;

  const app = createApp(join(directory, 'async.db'), false, {
    allowUnsignedCycle: true,
    presenceOptions: {
      probeUrl: async () => online,
      companionFetch: (async () => {
        if (rejectCompanion) throw new Error('companion connection refused');
        return new Response(
          JSON.stringify({
            success: true,
            status: 'VERIFIED',
            size: 4,
            invariants: { checksum: 1536 },
            sha256: 'b'.repeat(64),
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }) as typeof fetch,
    },
  });

  try {
    await app.ready();

    const okRes = await app.inject({ method: 'GET', url: '/v1/house/async' });
    assert.equal(okRes.statusCode, 200);
    const okBody = okRes.json();
    assert.equal(okBody.success, true);
    assert.equal(okBody.status, 'VERIFIED');
    assert.equal(okBody.mode, 'WHOLE_HOUSE_ASYNC_CONCURRENT_SWEEP');
    assert.equal(okBody.concurrentTasks, 5);
    assert.equal(okBody.tasks.length, 5);
    assert.equal(okBody.presence.activePortsCount, 5);
    assert.equal(okBody.okun.contract, 'okun.os.v14');
    assert.equal(okBody.okun.tensorChecksumN4, 1536);
    assert.equal(okBody.ledgerMutation, false);
    assert.equal(okBody.execution, 'NOT_EXECUTED');
    assert.match(okBody.asyncDigest, /^[0-9a-f]{64}$/);

    online = false;
    rejectCompanion = true;
    const offlineRes = await app.inject({ method: 'GET', url: '/api/v1/house/async' });
    assert.equal(offlineRes.statusCode, 200);
    const offlineBody = offlineRes.json();
    assert.equal(offlineBody.success, true);
    assert.equal(offlineBody.status, 'UNKNOWN');
    assert.equal(offlineBody.presence.activePortsCount, 1);
    assert.equal(offlineBody.voiceBridge.status, 'UNKNOWN');
    assert.equal(offlineBody.singleBody.synchronization.unknownLimbs.includes('web'), true);
    assert.equal(offlineBody.singleBody.synchronization.unknownLimbs.includes('belville'), true);
  } finally {
    await app.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('GET /v1/saos/flow probes :3000 via presenceOptions.probeUrl and reports Mirror manifests as OBSERVED', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'omega-saos-live-probe-'));
  let webOnline = false;

  const app = createApp(join(directory, 'saos.db'), false, {
    allowUnsignedCycle: true,
    saosOptions: {
      probeRuntime: async () => ({
        companionOnline: true,
        ollamaOnline: true,
        companionUrl: 'http://127.0.0.1:8088',
        llmBaseUrl: 'http://127.0.0.1:11434',
      }),
    },
    presenceOptions: {
      probeUrl: async (url: string) => (url.includes(':3000') ? webOnline : true),
    },
  });

  try {
    await app.ready();

    const offlineRes = await app.inject({ method: 'GET', url: '/v1/saos/flow' });
    assert.equal(offlineRes.statusCode, 200);
    const offlineBody = offlineRes.json();
    assert.equal(offlineBody.status, 'UNKNOWN');
    const offlineEnv = new Map<string, any>(offlineBody.saos.topology.environments.map((e: any) => [e.id, e]));
    assert.equal(offlineEnv.get('web').status, 'UNKNOWN');
    assert.ok(offlineEnv.get('web').target.includes('UNKNOWN'));
    const offlineCrown = offlineBody.saos.housePositioning.find((h: any) => h.tier === 'Crown');
    assert.equal(offlineCrown.status, 'UNKNOWN');
    const mirror = offlineBody.saos.housePositioning.find((h: any) => h.tier === 'Mirror');
    assert.equal(mirror.status, 'OBSERVED');
    assert.ok(mirror.host.includes('manifest count'));
    assert.equal(offlineBody.saos.equations.davInvariantN8, 57344);

    webOnline = true;
    const onlineRes = await app.inject({ method: 'GET', url: '/v1/saos/flow' });
    assert.equal(onlineRes.statusCode, 200);
    const onlineBody = onlineRes.json();
    assert.equal(onlineBody.status, 'VERIFIED');
    const onlineEnv = new Map<string, any>(onlineBody.saos.topology.environments.map((e: any) => [e.id, e]));
    assert.equal(onlineEnv.get('web').status, 'VERIFIED');
    assert.ok(onlineEnv.get('web').target.includes('ONLINE'));
    assert.equal(onlineBody.saos.housePositioning.find((h: any) => h.tier === 'Crown').status, 'VERIFIED');

    const auditRes = await app.inject({ method: 'GET', url: '/v1/continuum/audit' });
    assert.equal(auditRes.statusCode, 200);
    const auditBody = auditRes.json();
    const layer9 = auditBody.continuum.layers.find((l: any) => l.index === 9);
    assert.equal(layer9.status, 'VERIFIED');
    assert.ok(layer9.target.includes('DOM +') && layer9.target.includes('integration + validate:swarm (manifest count)'));

    const notionRes = await app.inject({ method: 'GET', url: '/v1/notion/unification' });
    assert.equal(notionRes.statusCode, 200);
    const notionBody = notionRes.json();
    const notionSurface = notionBody.unification.roles.find((r: { surface: string }) => r.surface === 'Notion');
    const kaiSurface = notionBody.unification.roles.find((r: { surface: string }) => r.surface === 'KAI');
    assert.equal(notionSurface?.status, 'OBSERVED');
    assert.equal(kaiSurface?.status, 'VERIFIED');
  } finally {
    await app.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('compressOkunWaterAndOil and GET /v1/okun/compress attest water+oil stability and fail closed on DAV divergence', async () => {
  const diverged = compressOkunWaterAndOil({
    createDav4: (() => ({ status: 'DIVERGENT', payload: { invariants: { checksum: 999 } } })) as any,
  });
  assert.equal(diverged.status, 'DIVERGENT');
  assert.equal(diverged.execution, 'NOT_EXECUTED');
  assert.equal(diverged.ledgerMutation, false);
  assert.equal(diverged.projection360.roundTrip.status, 'VERIFIED');

  const directory = mkdtempSync(join(tmpdir(), 'omega-okun-compress-'));
  const app = createApp(join(directory, 'okun.db'), false, { allowUnsignedCycle: true });
  try {
    await app.ready();
    await app.inject({
      method: 'POST',
      url: '/v1/okun/execute',
      payload: { intent: 'Water check', basin: 'water', domain: 'software', mode: 'verified_local' },
    });
    await app.inject({
      method: 'POST',
      url: '/v1/okun/execute',
      payload: { intent: 'Oil check', basin: 'oil', domain: 'commerce', mode: 'verified_local' },
    });

    const res = await app.inject({ method: 'GET', url: '/v1/okun/compress?intent=Water+and+oil+stability' });
    assert.equal(res.statusCode, 200);
    const body = res.json();
    assert.equal(body.success, true);
    assert.equal(body.contract, 'okun.os.v14');
    assert.equal(body.mode, 'WATER_AND_OIL_COMPRESSION');
    assert.equal(body.status, 'VERIFIED');
    assert.deepEqual(body.basins, ['water', 'oil']);
    assert.equal(body.davChecksumN4, 1536);
    assert.equal(body.security.syncWuRedactionVerified, true);
    assert.equal(body.security.liveGatedFailClosed, true);
    assert.equal(body.water.status, 'VERIFIED');
    assert.equal(body.oil.status, 'VERIFIED');
    assert.equal(body.memorySummary.waterCount, 1);
    assert.equal(body.memorySummary.oilCount, 1);
    assert.equal(body.memorySummary.note, 'MEMORY != PROOF');
    assert.equal(body.projection360.filled, 4);
    assert.equal(body.projection360.roundTrip.lossless, true);
    assert.equal(body.taproot.status, 'VERIFIED');
    assert.equal(body.taproot.execution, 'NOT_EXECUTED');
    assert.equal(body.execution, 'NOT_EXECUTED');
    assert.equal(body.ledgerMutation, false);
    assert.match(body.compressionDigest, /^[0-9a-f]{64}$/);

    const aliasRes = await app.inject({ method: 'GET', url: '/api/v1/okun/compress' });
    assert.equal(aliasRes.statusCode, 200);
    assert.equal(aliasRes.json().mode, 'WATER_AND_OIL_COMPRESSION');
  } finally {
    await app.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
