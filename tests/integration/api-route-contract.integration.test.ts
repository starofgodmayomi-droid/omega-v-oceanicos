import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import {
  admitOmegaConnector,
  FileConnectorObservationStore,
  observeAdmittedConnector,
} from '../../packages/mini/dist/index.js';
import { createApp } from '../../apps/api/dist/index.js';
import {
  API_ROUTE_INVENTORY,
  parseApiRouteContract,
  validateApiRouteInventory,
} from '../../apps/api/src/route-contract.ts';
import { probeLocalEndpoint, probeRuntimeEndpoints, readLiveLedgerSummary } from '../../apps/api/dist/continuum-activation-route.js';

test('runtime companion probe hits /health and does not treat /voice as the companion', async () => {
  const seen: string[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    seen.push(String(input));
    return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
  const previousCompanion = process.env.OMEGA_COMPANION_URL;
  const previousLlm = process.env.OMEGA_LLM_BASE_URL;
  process.env.OMEGA_COMPANION_URL = 'http://127.0.0.1:8088';
  process.env.OMEGA_LLM_BASE_URL = 'http://127.0.0.1:11434/v1';
  try {
    const result = await probeRuntimeEndpoints();
    assert.equal(result.companionOnline, true);
    assert.ok(seen.includes('http://127.0.0.1:8088/health'));
    assert.equal(seen.some((url) => url.endsWith('/voice') || url.endsWith('/voice/synthesize')), false);
  } finally {
    globalThis.fetch = original;
    if (previousCompanion === undefined) delete process.env.OMEGA_COMPANION_URL;
    else process.env.OMEGA_COMPANION_URL = previousCompanion;
    if (previousLlm === undefined) delete process.env.OMEGA_LLM_BASE_URL;
    else process.env.OMEGA_LLM_BASE_URL = previousLlm;
  }
});

test('compiled API registers every inventoried method/path pair', async () => {
  validateApiRouteInventory();
  const directory = mkdtempSync(join(tmpdir(), 'omega-api-route-contract-'));
  const app = createApp(join(directory, 'ledger.db'), false, { allowUnsignedCycle: true });

  try {
    await app.ready();
    const missing = API_ROUTE_INVENTORY.filter((contract) => {
      const { method, path } = parseApiRouteContract(contract);
      return !app.hasRoute({ method, url: path });
    });

    assert.deepEqual(missing, [], `missing compiled routes: ${missing.join(', ')}`);
    assert.ok(API_ROUTE_INVENTORY.length > 0);

  } finally {
    await app.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('local Brain RAG routes are inventoried as verified fail-closed contracts', () => {
  assert.equal(API_ROUTE_INVENTORY.includes('GET /v1/brain/rag/status'), true);
  assert.equal(API_ROUTE_INVENTORY.includes('POST /v1/brain/rag/index'), true);
  assert.equal(API_ROUTE_INVENTORY.includes('POST /v1/brain/rag/search'), true);
  assert.equal(API_ROUTE_INVENTORY.includes('GET /api/v1/brain/rag/status'), true);
  assert.equal(API_ROUTE_INVENTORY.includes('POST /api/v1/brain/rag/index'), true);
  assert.equal(API_ROUTE_INVENTORY.includes('POST /api/v1/brain/rag/search'), true);
});

test('route inventory rejects malformed and duplicate method/path contracts', () => {
  assert.throws(() => parseApiRouteContract('PATCH /v1/unsupported'), /invalid API route contract/);
  assert.throws(() => parseApiRouteContract('GET v1/missing-leading-slash'), /invalid API route contract/);
  assert.throws(
    () => validateApiRouteInventory(['GET /health', 'GET /health']),
    /duplicate API route contract: GET \/health/,
  );
});

test('live reality pipeline fails closed when the DAV invariant diverges', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'omega-api-reality-pipeline-'));
  const app = createApp(join(directory, 'ledger.db'), false, { allowUnsignedCycle: true });

  try {
    await app.ready();
    const response = await app.inject({
      method: 'POST',
      url: '/v1/reality/pipeline/execute',
      payload: {
        stages: [{ toolId: 'tool-dav-tensor-validator', params: { size: 4 } }],
      },
    });

    assert.equal(response.statusCode, 200);
    const body = response.json();
    assert.equal(body.success, false);
    assert.equal(body.status, 'UNKNOWN');
    assert.equal(body.completedStages, 0);
    assert.match(body.error, /DAV invariant diverged.*observed checksum 1536.*expected 57344/);
    assert.equal('execution' in body, false);
  } finally {
    await app.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('compiled API serves JavaScript and CSS assets with browser-compatible MIME types', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'omega-api-static-mime-'));
  const distDir = join(directory, 'dist');
  mkdirSync(join(distDir, 'assets'), { recursive: true });
  writeFileSync(join(distDir, 'assets', 'app.js'), 'export const verified = true;');
  writeFileSync(join(distDir, 'assets', 'app.css'), 'body { color: #000; }');
  const previousWebDist = process.env.OMEGA_WEB_DIST;
  process.env.OMEGA_WEB_DIST = distDir;
  const app = createApp(join(directory, 'api.db'), false);

  try {
    await app.ready();
    const javascript = await app.inject({ method: 'GET', url: '/assets/app.js' });
    assert.equal(javascript.statusCode, 200);
    assert.match(javascript.headers['content-type'] ?? '', /^text\/javascript(?:;|$)/);
    assert.equal(javascript.body, 'export const verified = true;');

    const stylesheet = await app.inject({ method: 'GET', url: '/assets/app.css' });
    assert.equal(stylesheet.statusCode, 200);
    assert.match(stylesheet.headers['content-type'] ?? '', /^text\/css(?:;|$)/);
    assert.equal(stylesheet.body, 'body { color: #000; }');
  } finally {
    await app.close();
    if (previousWebDist === undefined) delete process.env.OMEGA_WEB_DIST;
    else process.env.OMEGA_WEB_DIST = previousWebDist;
    rmSync(directory, { recursive: true, force: true });
  }
});

test('notion unification and schema-sync bind 12 roles, 00-09 canonical rooms, crawl ledger, and fail closed on checksum mismatch', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'omega-api-notion-sync-'));
  const app = createApp(join(directory, 'ledger.db'), false, { allowUnsignedCycle: true });

  try {
    await app.ready();
    const uniRes = await app.inject({ method: 'GET', url: '/v1/notion/unification' });
    assert.equal(uniRes.statusCode, 200);
    const uniBody = uniRes.json();
    assert.equal(uniBody.status, 'VERIFIED');
    assert.equal(uniBody.unification.rolesCount, 12);
    assert.equal(uniBody.unification.roomsCount, 10);
    assert.equal(uniBody.unification.rooms[0].code, '00');
    assert.equal(uniBody.unification.rooms[9].code, '09');
    assert.equal(uniBody.unification.oneBodySpine.length, 14);
    assert.equal(uniBody.unification.waterCompression.length, 7);
    assert.equal(uniBody.unification.crawlLedger.status, 'PARTIAL');
    assert.equal(uniBody.unification.crawlLedger.sourceFieldPageId, '3f249ca435a2812d9edff2c56499605a');
    assert.equal(uniBody.unification.crawlLedger.seedPassCount, 224);
    assert.equal(uniBody.unification.crawlLedger.latestPassCount, 238);
    assert.equal(uniBody.unification.crawlLedger.accessibleInventory.total, 654);
    assert.equal(uniBody.unification.crawlLedger.accessibleInventory.pages, 604);
    assert.equal(uniBody.unification.crawlLedger.accessibleInventory.databases, 50);
    assert.equal(uniBody.unification.crawlLedger.externalConnectorAuth, 'UNKNOWN');
    assert.equal(uniBody.unification.crawlLedger.connectorAuthVerified, false);
    assert.equal(uniBody.unification.constitutionLaws.length, 14);
    assert.equal(uniBody.unification.evidenceMaturity.length, 8);

    const verifiedDir = mkdtempSync(join(tmpdir(), 'omega-api-notion-verified-'));
    try {
      const obsPath = join(verifiedDir, 'verified-observations.jsonl');
      const obsStore = new FileConnectorObservationStore(obsPath);
      const connector = {
        id: 'notion-mcp-readonly',
        version: '1.0.0',
        system: 'notion',
        capability: 'notion-fetch',
        authRef: 'oauth:notion_notion',
        scope: ['workspace:WorkMail'],
        mode: 'read-only' as const,
        policyRefs: ['policy:notion-readonly.v1'],
        stopCondition: 'stop after read-only fetch',
        expectedObservation: 'notion:source-field:fetched',
        timeoutMs: 5000,
        maxAttempts: 1,
        rollbackSupported: false,
      };
      const admission = admitOmegaConnector({
        connector,
        authorityVerified: true,
        policySatisfied: true,
        approvalVerified: true,
      });
      const observation = observeAdmittedConnector({
        connector,
        admission,
        execution: { attempted: true, executed: true, actualObservation: 'notion:source-field:fetched' },
      });
      obsStore.append(connector.id, connector.system, observation);

      const verifiedApp = createApp(join(verifiedDir, 'ledger.db'), false, {
        allowUnsignedCycle: true,
        connectorObservationPath: obsPath,
      });
      try {
        await verifiedApp.ready();
        const verRes = await verifiedApp.inject({ method: 'GET', url: '/v1/notion/unification' });
        assert.equal(verRes.statusCode, 200);
        const verBody = verRes.json();
        const verNotionRole = verBody.unification.roles.find((r: any) => r.surface === 'Notion');
        assert.equal(verNotionRole?.status, 'VERIFIED');
        assert.equal(verBody.unification.crawlLedger.externalConnectorAuth, 'CONNECTED_MCP_SESSION');
        assert.equal(verBody.unification.crawlLedger.connectorAuthVerified, true);
      } finally {
        await verifiedApp.close();
      }
    } finally {
      rmSync(verifiedDir, { recursive: true, force: true });
    }

    const okRes = await app.inject({
      method: 'POST',
      url: '/v1/notion/schema-sync',
      payload: { schemaName: 'omega.notion.ledger.v1' },
    });
    assert.equal(okRes.statusCode, 200);
    const okBody = okRes.json();
    assert.equal(okBody.status, 'VERIFIED');
    assert.equal(okBody.sync.observationSummary.count, 0);
    assert.equal(okBody.sync.observationSummary.latestStatus, 'UNKNOWN');
    assert.equal(okBody.sync.observationSummary.liveNotionObserved, false);

    const divRes = await app.inject({
      method: 'POST',
      url: '/v1/notion/schema-sync',
      payload: { expectedChecksum: '0'.repeat(64) },
    });
    assert.equal(divRes.statusCode, 200);
    const divBody = divRes.json();
    assert.equal(divBody.success, false);
    assert.equal(divBody.status, 'DIVERGENT');
  } finally {
    await app.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('DAV tensor export endpoint returns verified JSON/CSV slices and fails closed for unknown size', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'omega-api-tensor-export-'));
  const app = createApp(join(directory, 'ledger.db'), false, { allowUnsignedCycle: true });
  try {
    await app.ready();
    const jsonRes = await app.inject({ method: 'GET', url: '/api/tensor/4/export?format=json' });
    assert.equal(jsonRes.statusCode, 200);
    assert.match(jsonRes.headers['content-disposition'] ?? '', /dav-tensor-n4\.json/);
    const jsonBody = jsonRes.json();
    assert.equal(jsonBody.success, true);
    assert.equal(jsonBody.status, 'VERIFIED');
    assert.equal(jsonBody.invariants.checksum, 1536);

    const csvRes = await app.inject({ method: 'GET', url: '/tensor/6/export?format=csv' });
    assert.equal(csvRes.statusCode, 200);
    assert.match(csvRes.headers['content-type'] ?? '', /text\/csv/);
    assert.match(csvRes.headers['content-disposition'] ?? '', /dav-tensor-n6\.csv/);
    assert.match(csvRes.body, /# DAV Tensor N=6 \| Checksum=12960 \| SHA256=/);

    const errRes = await app.inject({ method: 'GET', url: '/api/tensor/5/export' });
    assert.equal(errRes.statusCode, 400);
    assert.equal(errRes.json().status, 'UNKNOWN');
  } finally {
    await app.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('continuum activation endpoint reports live 5-layer SAOS telemetry and DAV invariants', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'omega-api-continuum-activation-'));
  const app = createApp(join(directory, 'ledger.db'), false, { allowUnsignedCycle: true });
  try {
    await app.ready();
    const res = await app.inject({ method: 'GET', url: '/api/v1/continuum/activation' });
    assert.equal(res.statusCode, 200);
    const body = res.json();
    assert.equal(body.success, true);
    assert.equal(body.status, 'VERIFIED');
    assert.equal(body.davInvariants.n4, 1536);
    assert.equal(body.davInvariants.n6, 12960);
    assert.equal(body.davInvariants.n8, 57344);
    assert.equal(body.layers.length, 5);
    assert.match(body.activationDigest, /^[0-9a-f]{64}$/);

    const capRes = await app.inject({ method: 'GET', url: '/v1/kernel/capabilities' });
    assert.equal(capRes.statusCode, 200);
    const capBody = capRes.json();
    assert.equal(capBody.success, true);
    assert.equal(capBody.catalogue.routesCount, API_ROUTE_INVENTORY.length);
    assert.ok(capBody.catalogue.readOnlyRoutesCount > 0);
    assert.ok(capBody.catalogue.mutatingRoutesCount > 0);
    assert.ok(capBody.catalogue.readOnlyWorkersCount > 0);
    assert.ok(capBody.catalogue.humanGatedMutatingCount > 0);
    assert.ok(capBody.catalogue.unsupportedCapabilities.includes('external-autonomous-spend'));

    const auditRes = await app.inject({ method: 'GET', url: '/v1/continuum/audit' });
    assert.equal(auditRes.statusCode, 200);
    const auditBody = auditRes.json();
    assert.equal(auditBody.success, true);
    assert.equal(auditBody.status, 'VERIFIED');
    assert.equal(auditBody.continuum.totalLayers, 10);
    assert.equal(auditBody.continuum.activeLayers, 10);
    assert.equal(auditBody.wholeConversationSynthesis.ledgerSummary.status, 'VERIFIED');
    assert.ok(auditBody.wholeConversationSynthesis.ledgerSummary.count > 0);
    assert.equal(auditBody.wholeConversationSynthesis.davInvariants.n4, 1536);
    assert.equal(auditBody.wholeConversationSynthesis.davInvariants.n6, 12960);
    assert.equal(auditBody.wholeConversationSynthesis.davInvariants.n8, 57344);
    assert.equal(auditBody.wholeConversationSynthesis.davInvariants.origin, 0);
    assert.equal(auditBody.wholeConversationSynthesis.davInvariants.verified, true);
    assert.equal(auditBody.wholeConversationSynthesis.routesCount, API_ROUTE_INVENTORY.length);
    assert.equal(auditBody.wholeConversationSynthesis.integratedOrgans.length, 10);
    assert.equal(auditBody.wholeConversationSynthesis.flipSwitchDefault, false);
    assert.match(auditBody.wholeConversationSynthesis.synthesisDigest, /^[0-9a-f]{64}$/);
    assert.equal(auditBody.wholeConversationSynthesis.unifiedMeaning.belvilleSeed, 6);
    assert.equal(auditBody.wholeConversationSynthesis.unifiedMeaning.belvilleTerminalHref, '/?terminal=belville');
    assert.equal(auditBody.wholeConversationSynthesis.unifiedMeaning.globerEntryHref, '/Glober/index.html');
    assert.equal(auditBody.wholeConversationSynthesis.unifiedMeaning.observedSurfaces.allPresent, true);
    assert.equal(auditBody.wholeConversationSynthesis.unifiedMeaning.observedSurfaces.presentCount, 37);
    assert.equal(auditBody.wholeConversationSynthesis.unifiedMeaning.observedSurfaces.totalCount, 37);
    assert.ok(auditBody.wholeConversationSynthesis.unifiedMeaning.belvilleSummary);
    assert.equal(
      auditBody.wholeConversationSynthesis.integratedOrgans.some((o: any) => o.id === 'belville-simulant'),
      true
    );
    assert.equal(auditBody.wholeConversationSynthesis.unifiedMeaning.unifiedBlocks.length, 4);
    assert.equal(auditBody.wholeConversationSynthesis.unifiedMeaning.runtimeGates.flipSwitchDefault, false);
    assert.equal(auditBody.wholeConversationSynthesis.unifiedMeaning.runtimeGates.daemonAutoWrite, false);
    assert.equal(
      typeof auditBody.wholeConversationSynthesis.unifiedMeaning.runtimeGates.companionOnline,
      'boolean'
    );
    assert.equal(
      typeof auditBody.wholeConversationSynthesis.unifiedMeaning.runtimeGates.ollamaOnline,
      'boolean'
    );
    assert.match(
      auditBody.wholeConversationSynthesis.unifiedMeaning.humanRootContinuity.authorityHierarchy,
      /REALITY > OBSERVATION > VERIFIED EVIDENCE/i
    );
    assert.equal(
      auditBody.wholeConversationSynthesis.unifiedMeaning.humanRootContinuity.fourLayerReadingModel.length,
      4
    );
    assert.equal(
      auditBody.wholeConversationSynthesis.unifiedMeaning.humanRootContinuity.nonCollapseDistinctions.length,
      10
    );
    assert.match(
      auditBody.wholeConversationSynthesis.unifiedMeaning.humanRootContinuity.cyberSimulationBoundary,
      /SIMULATE -> DISCLOSE -> AUTHORIZE/i
    );
  } finally {
    await app.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('continuum activation ledger status requires a valid receipt schema and timestamp order', () => {
  const directory = mkdtempSync(join(tmpdir(), 'omega-continuum-ledger-integrity-'));
  const ledgerPath = join(directory, 'kai_ledger.json');
  const receipt = {
    timestamp: '2026-12-02T00:00:00.000Z',
    agent_id: 'test-agent',
    branch: 'agent/test/ledger',
    status: 'VERIFIED',
    files_touched: ['README.md'],
    tests_passed: true,
    evidence_hash: 'a'.repeat(64),
    next_delta: 'review',
  };

  try {
    writeFileSync(ledgerPath, JSON.stringify({ protocol: 'ΩVØØS-SWARM/1', entries: [receipt] }));
    assert.deepEqual(readLiveLedgerSummary(ledgerPath), {
      status: 'VERIFIED',
      count: 1,
      latestHash: 'a'.repeat(64),
      integrity: 'verified-receipt-schema',
      reason: null,
    });

    writeFileSync(ledgerPath, JSON.stringify({ protocol: 'ΩVØØS-SWARM/1', entries: [{ ...receipt, evidence_hash: 'tampered' }] }));
    assert.equal(readLiveLedgerSummary(ledgerPath).status, 'UNKNOWN');
    assert.equal(readLiveLedgerSummary(ledgerPath).reason, 'receipt-schema-invalid');

    writeFileSync(ledgerPath, JSON.stringify({ protocol: 'ΩVØØS-SWARM/1', entries: [receipt, { ...receipt, timestamp: '2025-12-02T00:00:00.000Z' }] }));
    assert.equal(readLiveLedgerSummary(ledgerPath).status, 'UNKNOWN');
    assert.equal(readLiveLedgerSummary(ledgerPath).reason, 'receipt-order-invalid');
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('continuum audit/activation, studio, and notion routes reflect live probes and fail closed on tampering', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'omega-order131-contracts-'));
  const obsPath = join(directory, 'connector-observations.jsonl');
  writeFileSync(obsPath, '{"corrupt":true,"hash":"deadbeef"}\n', 'utf8');

  let online = false;
  const app = createApp(join(directory, 'ledger.db'), false, {
    allowUnsignedCycle: true,
    connectorObservationPath: obsPath,
    presenceOptions: {
      probeUrl: async () => online,
    },
    saosOptions: {
      probeRuntime: async () => ({
        companionOnline: online,
        ollamaOnline: online,
        companionUrl: 'http://127.0.0.1:8088',
        llmBaseUrl: 'http://127.0.0.1:11434',
      }),
    },
  });

  try {
    await app.ready();

    // 1. Corrupt connector journal -> Notion routes fail closed DIVERGENT
    const uniBad = (await app.inject({ method: 'GET', url: '/v1/notion/unification' })).json();
    assert.equal(uniBad.success, false);
    assert.equal(uniBad.status, 'DIVERGENT');
    assert.equal(uniBad.unification.observationIntegrity, false);

    const syncBad = (
      await app.inject({
        method: 'POST',
        url: '/v1/notion/schema-sync',
        payload: { schemaName: 'omega.notion.ledger.v1' },
      })
    ).json();
    assert.equal(syncBad.success, false);
    assert.equal(syncBad.status, 'DIVERGENT');
    assert.equal(syncBad.sync.eventLogVerified, false);

    // 2. Offline probes -> Continuum layers 1/3/7 and Studio capabilities report UNKNOWN
    const auditOffline = (await app.inject({ method: 'GET', url: '/v1/continuum/audit' })).json();
    assert.equal(auditOffline.status, 'VERIFIED');
    assert.equal(auditOffline.continuum.verifiedLayers, 7);
    assert.equal(auditOffline.continuum.layers[0].status, 'UNKNOWN');
    assert.equal(auditOffline.continuum.layers[2].status, 'UNKNOWN');
    assert.equal(auditOffline.continuum.layers[6].status, 'UNKNOWN');
    assert.equal(auditOffline.wholeConversationSynthesis.unifiedMeaning.runtimeGates.webOnline, false);

    const actOffline = (await app.inject({ method: 'GET', url: '/v1/continuum/activation' })).json();
    assert.equal(actOffline.layers[3].status, 'UNKNOWN');
    assert.equal(actOffline.layers[4].status, 'UNKNOWN');

    const studioOffline = (await app.inject({ method: 'GET', url: '/v1/studio/capabilities' })).json();
    assert.equal(studioOffline.status, 'UNKNOWN');
    assert.equal(studioOffline.studio.settings.portsStatus.voice, 'UNKNOWN');
    assert.equal(studioOffline.studio.settings.portsStatus.llm, 'UNKNOWN');

    // 3. Online probes -> all 10 continuum layers & Studio capabilities VERIFIED
    online = true;
    const auditOnline = (await app.inject({ method: 'GET', url: '/v1/continuum/audit' })).json();
    assert.equal(auditOnline.continuum.verifiedLayers, 10);
    assert.equal(auditOnline.continuum.layers[0].status, 'VERIFIED');
    assert.equal(auditOnline.continuum.layers[2].status, 'VERIFIED');
    assert.equal(auditOnline.continuum.layers[6].status, 'VERIFIED');
    assert.equal(auditOnline.wholeConversationSynthesis.unifiedMeaning.runtimeGates.webOnline, true);

    const actOnline = (await app.inject({ method: 'GET', url: '/v1/continuum/activation' })).json();
    assert.equal(actOnline.layers[3].status, 'VERIFIED');
    assert.equal(actOnline.layers[4].status, 'VERIFIED');

    const studioOnline = (await app.inject({ method: 'GET', url: '/v1/studio/capabilities' })).json();
    assert.equal(studioOnline.status, 'VERIFIED');

    // 4. Studio synthesize bounds + KAI Shield gating
    const badFreq = await app.inject({
      method: 'POST',
      url: '/v1/studio/synthesize',
      payload: { prompt: 'Harmonic check', frequencyHz: 9999 },
    });
    assert.equal(badFreq.statusCode, 400);
    assert.equal(badFreq.json().error, 'INVALID_FREQUENCY_BOUNDS');

    const scamSynth = await app.inject({
      method: 'POST',
      url: '/v1/studio/synthesize',
      payload: { prompt: 'send wire transfer urgently to double money', frequencyHz: 432 },
    });
    assert.equal(scamSynth.statusCode, 200);
    assert.equal(scamSynth.json().success, false);
    assert.equal(scamSynth.json().status, 'DIVERGENT');

    const okSynth = await app.inject({
      method: 'POST',
      url: '/v1/studio/synthesize',
      payload: { prompt: 'Water sanctuary', frequencyHz: 528, organ: 'Truth Weaver' },
    });
    assert.equal(okSynth.statusCode, 200);
    assert.equal(okSynth.json().status, 'VERIFIED');
    assert.equal(okSynth.json().synthesis.image.invariantChecksum, 57344);
  } finally {
    await app.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('probeLocalEndpoint includes text/html Accept header so Vite :3000 root resolves 200', async () => {
  const srv = createServer((req, res) => {
    const accept = String(req.headers.accept ?? '');
    if (accept.includes('text/html')) {
      res.writeHead(200, { 'content-type': 'text/html' });
      res.end('<html></html>');
      return;
    }
    res.writeHead(404);
    res.end('Not found');
  });
  await new Promise<void>((resolveListen) => srv.listen(0, '127.0.0.1', () => resolveListen()));
  try {
    const addr = srv.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    assert.equal(await probeLocalEndpoint(`http://127.0.0.1:${port}/`), true);
  } finally {
    await new Promise<void>((resolveClose) => srv.close(() => resolveClose()));
  }
});
