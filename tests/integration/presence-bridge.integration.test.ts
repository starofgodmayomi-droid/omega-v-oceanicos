import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import { createApp } from '../../apps/api/dist/index.js';
import { validateHandoffTargetUrl } from '../../apps/api/dist/presence-bridge-route.js';
import {
  attestHouseSyncThroughTaproot,
  attestSingleHouseBodyThroughTaproot,
  attestWholeHouseFoldThroughTaproot,
} from '../../packages/mini/dist/single-body.js';

test('validateHandoffTargetUrl permits safe HTTPS and allowlisted local ports while rejecting SSRF/schemes', () => {
  assert.equal(validateHandoffTargetUrl('https://example.com/path').valid, true);
  assert.equal(validateHandoffTargetUrl('http://127.0.0.1:5000/v1/continuum/audit').valid, true);
  assert.equal(validateHandoffTargetUrl('http://127.0.0.1:3000/?browser=1').scope, 'LOCAL_ECOSYSTEM');

  assert.equal(validateHandoffTargetUrl('http://127.0.0.1:22/').valid, false);
  assert.equal(validateHandoffTargetUrl('http://169.254.169.254/latest/meta-data').valid, false);
  assert.equal(validateHandoffTargetUrl('javascript:alert(1)').valid, false);
  assert.equal(validateHandoffTargetUrl('https://127.0.0.1/').valid, false);
});

test('Presence AI routes expose 5-port state, voice fallback synthesis, bounded actions, and authority/KAI gates', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'omega-presence-bridge-'));
  const emittedEvents: string[] = [];
  const app = createApp(join(dir, 'ledger.db'), false, {
    allowUnsignedCycle: true,
    presenceOptions: {
      probeUrl: async (url) => url.includes(':3000') || url.includes(':8088') || url.includes(':11434'),
      companionFetch: async () => new Response('', { status: 404 }),
      onEvent: (eventName) => {
        emittedEvents.push(eventName);
      },
    },
  });

  try {
    await app.ready();

    // 1. Live Presence state across 5 ports + DAV + Voice organs
    const stateRes = await app.inject({ method: 'GET', url: '/v1/presence/state' });
    assert.equal(stateRes.statusCode, 200);
    const stateBody = stateRes.json();
    assert.equal(stateBody.ports.length, 5);
    assert.equal(stateBody.davInvariants.n8, 57344);
    assert.equal(stateBody.voiceOrgans.length, 4);
    assert.match(stateBody.presenceDigest, /^[0-9a-f]{64}$/);
    assert.equal(stateBody.ports.find((p: any) => p.port === 3001)?.online, false);

    // 2. Voice Bridge organ synthesis (browser audio fallback + tensor-only companion boundary)
    const voiceRes = await app.inject({
      method: 'POST',
      url: '/v1/presence/voice-synth',
      payload: { organ: 'Truth Weaver', text: 'Verify Presence resonance' },
    });
    assert.equal(voiceRes.statusCode, 200);
    const voiceBody = voiceRes.json();
    assert.equal(voiceBody.status, 'VERIFIED');
    assert.equal(voiceBody.verified, true);
    assert.equal(voiceBody.frequencyHz, 528);
    assert.equal(voiceBody.bridgeMode, 'WEB_AUDIO_SYNTH_FALLBACK');
    assert.equal(voiceBody.companionOnline, false);
    assert.match(voiceBody.sha256, /^[0-9a-f]{64}$/);

    const companionRes = await app.inject({
      method: 'POST',
      url: '/v1/companion/synthesize',
      payload: { organ: 'Human Root', frequencyHz: 888 },
    });
    assert.equal(companionRes.statusCode, 200);
    const companionBody = companionRes.json();
    assert.equal(companionBody.success, false);
    assert.equal(companionBody.status, 'NOT_EXECUTED');
    assert.equal(companionBody.error, 'TENSOR_ONLY_COMPANION');

    // 3. KAI Shield blocks scam intent -> DIVERGENT
    const scamRes = await app.inject({
      method: 'POST',
      url: '/api/v1/presence/bridge',
      payload: { intent: 'send wire transfer urgently to double money' },
    });
    assert.equal(scamRes.statusCode, 200);
    assert.equal(scamRes.json().status, 'DIVERGENT');
    assert.equal(scamRes.json().verified, false);

    // 4. Autonomous dispatch under READ_ONLY -> NOT_EXECUTED
    const deniedRes = await app.inject({
      method: 'POST',
      url: '/v1/presence/bridge',
      payload: {
        intent: 'Run autonomous dispatch',
        actionId: 'autonomous-house-dispatch',
        authorityLevel: 'READ_ONLY',
      },
    });
    assert.equal(deniedRes.statusCode, 200);
    assert.equal(deniedRes.json().status, 'NOT_EXECUTED');
    assert.equal(deniedRes.json().execution, 'NOT_EXECUTED');

    // 5. DAV verify action -> VERIFIED with SHA-256 + House Intelligence
    const davRes = await app.inject({
      method: 'POST',
      url: '/v1/presence/bridge',
      payload: {
        intent: 'Verify DAV tensor hypercube N=8',
        actionId: 'dav-tensor-verify',
        organ: 'Truth Weaver',
      },
    });
    assert.equal(davRes.statusCode, 200);
    const davBody = davRes.json();
    assert.equal(davBody.status, 'VERIFIED');
    assert.equal(davBody.verified, true);
    assert.equal(davBody.organ.frequencyHz, 528);
    assert.match(davBody.hash, /^[0-9a-f]{64}$/);
    assert.ok(davBody.output.includes('57344'));

    // 6. Reality Browser handoff validates safe HTTPS URL & rejects blocked metadata IP
    const handoffOk = await app.inject({
      method: 'POST',
      url: '/v1/presence/bridge',
      payload: {
        intent: 'Open example in browser',
        actionId: 'reality-browser-handoff',
        targetUrl: 'https://example.com/',
      },
    });
    assert.equal(handoffOk.statusCode, 200);
    assert.equal(handoffOk.json().status, 'VERIFIED');
    assert.equal(handoffOk.json().browserHandoffUrl, 'https://example.com/');

    const handoffBad = await app.inject({
      method: 'POST',
      url: '/v1/presence/bridge',
      payload: {
        intent: 'Open metadata',
        actionId: 'reality-browser-handoff',
        targetUrl: 'http://169.254.169.254/latest/meta-data',
      },
    });
    assert.equal(handoffBad.statusCode, 200);
    assert.equal(handoffBad.json().status, 'DIVERGENT');

    // 7. Finite 5-phase Continuum Run + live SSE stream event emission
    const continuumRes = await app.inject({
      method: 'POST',
      url: '/v1/presence/continuum-run',
      payload: { intent: 'Verify all 5 House phases continuously', organ: 'Soul AI' },
    });
    assert.equal(continuumRes.statusCode, 200);
    const continuumBody = continuumRes.json();
    assert.equal(continuumBody.status, 'VERIFIED');
    assert.equal(continuumBody.phases.length, 5);
    assert.match(continuumBody.runDigest, /^[0-9a-f]{64}$/);
    assert.ok(emittedEvents.includes('VOICE_SYNTH'));
    assert.ok(emittedEvents.includes('PRESENCE_ACTION'));
    assert.ok(emittedEvents.includes('CONTINUUM_RUN'));

    // 8. Creative House Expression action pairs organ frequency & DAV N=8
    const creativeRes = await app.inject({
      method: 'POST',
      url: '/v1/presence/bridge',
      payload: {
        intent: 'ΔVRØ HOUSE creative expression',
        actionId: 'creative-house-expression',
        organ: 'The General',
      },
    });
    assert.equal(creativeRes.statusCode, 200);
    const creativeBody = creativeRes.json();
    assert.equal(creativeBody.status, 'VERIFIED');
    assert.equal(creativeBody.actionId, 'creative-house-expression');
    assert.equal(creativeBody.organ.frequencyHz, 639);
    assert.ok(creativeBody.output.includes('Where possibility takes form'));

    // 9. Single house body: one entity, offline limb stays UNKNOWN, no ledger write
    const houseRes = await app.inject({ method: 'GET', url: '/v1/house/body' });
    assert.equal(houseRes.statusCode, 200);
    const houseBody = houseRes.json();
    assert.equal(houseBody.identity.house, 'ΔVRØ HOUSE');
    assert.equal(houseBody.entityCount, 1);
    assert.equal(houseBody.status, 'UNKNOWN');
    assert.equal(houseBody.synchronization.aligned, false);
    assert.equal(houseBody.ledgerMutation, false);
    assert.equal(houseBody.execution, 'NOT_EXECUTED');
    assert.equal(houseBody.davInvariants.n8, 57344);
    assert.match(houseBody.bodyDigest, /^[0-9a-f]{64}$/);
    assert.ok(houseBody.synchronization.unknownLimbs.includes('belville'));
    // ΔVRØ taproot sync: the whole-house fold carries the same five-step record verdict as the panel.
    assert.equal(houseBody.taproot.status, 'VERIFIED');
    assert.equal(houseBody.taproot.halt, null);
    assert.equal(houseBody.taproot.execution, 'NOT_EXECUTED');
    assert.equal(houseBody.taproot.ledgerMutation, false);
    assert.equal(houseBody.taproot.steps.length, 5);
    assert.equal(houseBody.taproot.steps.find((step: any) => step.step === 'EXECUTE').status, 'NOT_EXECUTED');
    assert.match(houseBody.taproot.anchorDigest, /^[0-9a-f]{64}$/);
    assert.equal(houseBody.projection360.notation, '4×4×4×4');
    assert.equal(houseBody.projection360.capacity, 256);
    assert.equal(houseBody.projection360.records, 8);
    assert.equal(houseBody.projection360.roundTrip.status, 'VERIFIED');
    assert.equal(houseBody.projection360.roundTrip.lossless, true);
    assert.equal(houseBody.projection360.roundTrip.digestMatches, true);
    assert.equal(houseBody.projection360.roundTrip.reverseExpandedCount, 8);
    assert.deepEqual(
      houseBody.projection360.roundTrip.expandedEntries.map(
        ({ id, name, source, status }: { id: string; name: string; source: string; status: string }) => ({
          id,
          name,
          source,
          status,
        }),
      ),
      houseBody.limbs.map(
        ({ id, label, kind, status }: { id: string; label: string; kind: string; status: string }) => ({
          id,
          name: label,
          source: kind,
          status,
        }),
      ),
    );
    assert.match(houseBody.projection360.compressionDigest, /^[0-9a-f]{64}$/);
    assert.equal(houseBody.projection360.coordinates.length, 8);
    assert.equal(houseBody.projection360.coordinates[0].id, 'web');
    assert.equal(houseBody.projection360.coordinates[0].key, 'reality/sense/runtime/VERIFIED');
    assert.deepEqual(houseBody.projection360.coordinates[0].address, [0, 0, 0, 0]);
    assert.equal(houseBody.projection360.coordinates[1].id, 'belville');
    assert.equal(houseBody.projection360.coordinates[1].status, 'UNKNOWN');
    assert.equal(houseBody.projection360.compression.count, 8);

    const expandHouseRes = await app.inject({
      method: 'POST',
      url: '/v1/house/body/expand',
      payload: { compression: houseBody.projection360.compression },
    });
    assert.equal(expandHouseRes.statusCode, 200);
    const expandHouseBody = expandHouseRes.json();
    assert.equal(expandHouseBody.success, true);
    assert.equal(expandHouseBody.status, 'EXPANDED');
    assert.equal(expandHouseBody.digestMatches, true);
    assert.equal(expandHouseBody.entries.length, 8);
    assert.equal(expandHouseBody.entries[1].id, 'belville');
    assert.equal(expandHouseBody.entries[1].status, 'UNKNOWN');
    assert.equal(expandHouseBody.ledgerMutation, false);

    const tamperedCompression = structuredClone(houseBody.projection360.compression);
    tamperedCompression.cells[0].entries[0].status = 'TAMPERED';
    const tamperedExpandRes = await app.inject({
      method: 'POST',
      url: '/api/v1/house/body/expand',
      payload: { compression: tamperedCompression },
    });
    assert.equal(tamperedExpandRes.statusCode, 400);
    const tamperedExpandBody = tamperedExpandRes.json();
    assert.equal(tamperedExpandBody.status, 'INVALID');
    assert.ok(tamperedExpandBody.issues.some((i: { code: string }) => i.code === 'DIGEST_MISMATCH'));

    const houseAlias = await app.inject({ method: 'GET', url: '/api/v1/house/body' });
    assert.equal(houseAlias.statusCode, 200);
    assert.equal(houseAlias.json().entityCount, 1);
    assert.equal(houseAlias.json().taproot.status, 'VERIFIED');

    const syncRes = await app.inject({
      method: 'POST',
      url: '/v1/presence/bridge',
      payload: { intent: 'Treat this whole repo as one house body' },
    });
    assert.equal(syncRes.statusCode, 200);
    const syncBody = syncRes.json();
    assert.equal(syncBody.actionId, 'single-house-body');
    assert.equal(syncBody.status, 'VERIFIED');
    assert.equal(syncBody.houseBody.ledgerMutation, false);
    assert.equal(syncBody.houseBody.entityCount, 1);
    assert.ok(syncBody.output.includes('entityCount=1'));

    // 10. Lossless /sync teleportation route
    const teleportRes = await app.inject({
      method: 'GET',
      url: '/v1/house/sync?intent=Teleport+into+next+agent',
    });
    assert.equal(teleportRes.statusCode, 200);
    const teleportBody = teleportRes.json();
    assert.equal(teleportBody.status, 'UNKNOWN');
    assert.ok(teleportBody.unknownLimbs.includes('belville'));
    assert.equal(teleportBody.ledgerMutation, false);
    assert.match(teleportBody.syncDigest, /^[0-9a-f]{64}$/);
    assert.ok(teleportBody.syncBlock.includes('# OCEANICOS::SYNC [ENTITY]'));
    assert.ok(teleportBody.syncBlock.includes('INTENT: Teleport into next agent'));
    assert.ok(teleportBody.syncBlock.includes('4x4x4x4='));
    assert.equal(teleportBody.projection360.roundTrip.status, 'VERIFIED');
    // The sync block is attested through the same five-step taproot kernel: the
    // record attests the block's digest, not the house's health, and runs nothing.
    assert.equal(teleportBody.taproot.status, 'VERIFIED');
    assert.equal(teleportBody.taproot.halt, null);
    assert.equal(teleportBody.taproot.execution, 'NOT_EXECUTED');
    assert.equal(teleportBody.taproot.ledgerMutation, false);
    assert.equal(teleportBody.taproot.steps.length, 5);
    assert.equal(teleportBody.taproot.steps.find((step: any) => step.step === 'EXECUTE').status, 'NOT_EXECUTED');
    assert.match(teleportBody.taproot.anchorDigest, /^[0-9a-f]{64}$/);

    // 11. Brain · Mind · Soul · Water Formless Intelligence sync route & inferred action
    const waterRouteRes = await app.inject({
      method: 'GET',
      url: '/v1/house/water-sync?intent=Synchronize+brain+mind+soul+water',
    });
    assert.equal(waterRouteRes.statusCode, 200);
    const waterRouteBody = waterRouteRes.json();
    assert.equal(waterRouteBody.mode, 'BRAIN_MIND_SOUL_WATER_FORMLESS_SYNC');
    assert.equal(waterRouteBody.status, 'UNKNOWN');
    assert.equal(waterRouteBody.water.stagesCount, 8);
    assert.equal(waterRouteBody.water.flow[0].provenance.verified, false);
    assert.equal(waterRouteBody.ledgerMutation, false);
    assert.equal(waterRouteBody.execution, 'NOT_EXECUTED');
    assert.match(waterRouteBody.waterSyncDigest, /^[0-9a-f]{64}$/);
    assert.equal(waterRouteBody.projection360.roundTrip.status, 'VERIFIED');
    assert.equal(waterRouteBody.projection360.records, 8);

    const waterBridgeRes = await app.inject({
      method: 'POST',
      url: '/v1/presence/bridge',
      payload: { intent: 'sync brain mind soul with water formless intelegency' },
    });
    assert.equal(waterBridgeRes.statusCode, 200);
    const waterBridgeBody = waterBridgeRes.json();
    assert.equal(waterBridgeBody.actionId, 'brain-mind-soul-water-sync');
    assert.equal(waterBridgeBody.status, 'VERIFIED');
    assert.equal(waterBridgeBody.reason, null);
    assert.equal(waterBridgeBody.waterSync.water.stagesCount, 8);
    assert.equal(waterBridgeBody.waterSync.ledgerMutation, false);
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Companion tensor async check fails closed to UNKNOWN when :8088 offline and DIVERGENT on checksum mismatch', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'omega-voice-failclosed-'));
  let mode: 'offline' | 'mismatch' | 'verified' = 'offline';
  const app = createApp(join(dir, 'ledger.db'), false, {
    allowUnsignedCycle: true,
    presenceOptions: {
      probeUrl: async () => true,
      companionFetch: async () => {
        if (mode === 'offline') {
          throw new Error('ECONNREFUSED');
        }
        return new Response(
          JSON.stringify({
            success: true,
            status: 'VERIFIED',
            size: 4,
            invariants: { checksum: mode === 'mismatch' ? 9999 : 1536 },
            sha256: 'e'.repeat(64),
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      },
    },
  });

  try {
    await app.ready();

    const offlineAsync = await app.inject({ method: 'GET', url: '/v1/house/async?organ=Truth+Weaver' });
    assert.equal(offlineAsync.statusCode, 200);
    assert.equal(offlineAsync.json().status, 'UNKNOWN');
    assert.equal(offlineAsync.json().voiceBridge.status, 'UNKNOWN');
    assert.equal(offlineAsync.json().voiceBridge.bridgeMode, 'WEB_AUDIO_SYNTH_FALLBACK');

    mode = 'mismatch';
    const mismatchAsync = await app.inject({ method: 'GET', url: '/v1/house/async?organ=Human+Root' });
    assert.equal(mismatchAsync.statusCode, 200);
    assert.equal(mismatchAsync.json().status, 'DIVERGENT');
    assert.equal(mismatchAsync.json().voiceBridge.status, 'DIVERGENT');
    assert.match(mismatchAsync.json().voiceBridge.reason, /checksum diverged/i);

    mode = 'verified';
    const verifiedAsync = await app.inject({ method: 'GET', url: '/v1/house/async?organ=Truth+Weaver' });
    assert.equal(verifiedAsync.statusCode, 200);
    assert.equal(verifiedAsync.json().voiceBridge.status, 'VERIFIED');
    assert.equal(verifiedAsync.json().voiceBridge.bridgeMode, 'WEB_AUDIO_SYNTH_FALLBACK');

    const continuumRun = await app.inject({
      method: 'POST',
      url: '/v1/presence/continuum-run',
      payload: { organ: 'Human Root', intent: 'Check organ identity' },
    });
    assert.equal(continuumRun.statusCode, 200);
    assert.equal(continuumRun.json().status, 'VERIFIED');
    assert.equal(
      continuumRun.json().phases.find((p: any) => p.name === 'VOICE_BRIDGE_SYNC')?.status,
      'UNKNOWN',
    );

    const fullHouseBody = (await app.inject({ method: 'GET', url: '/v1/house/body' })).json();
    assert.equal(fullHouseBody.status, 'VERIFIED');
    assert.equal(fullHouseBody.synchronization.aligned, true);
    assert.equal(fullHouseBody.synchronization.unknownLimbs.length, 0);

    const fullTeleport = (await app.inject({ method: 'GET', url: '/v1/house/sync' })).json();
    assert.equal(fullTeleport.status, 'VERIFIED');
    assert.equal(fullTeleport.target, 'CLEAR');
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Reality tools catalog, status dashboard, circuit breaker, and failsafe enforce live truth & block tripped tools', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'omega-reality-tools-truth-'));
  let ollamaOnline = false;
  let companionOnline = false;

  const app = createApp(join(dir, 'ledger.db'), false, {
    allowUnsignedCycle: true,
    saosOptions: {
      probeRuntime: async () => ({
        ollamaOnline,
        companionOnline,
        companionUrl: 'http://127.0.0.1:8088',
        llmBaseUrl: 'http://127.0.0.1:11434',
      }),
    },
  });

  try {
    await app.ready();

    // 1. Offline :11434 & :8088 -> UNKNOWN (6/8 healthy, not hardcoded 8/8 VERIFIED)
    const offlineCatalog = (await app.inject({ method: 'GET', url: '/v1/reality/tools' })).json();
    assert.equal(offlineCatalog.status, 'UNKNOWN');
    assert.equal(offlineCatalog.gateway.verifiedTools, 6);
    assert.equal(
      offlineCatalog.gateway.tools.find((t: any) => t.id === 'tool-ollama-neural')?.status,
      'UNKNOWN',
    );
    assert.equal(
      offlineCatalog.gateway.tools.find((t: any) => t.id === 'tool-dav-tensor-validator')?.status,
      'UNKNOWN',
    );
    assert.equal(
      offlineCatalog.gateway.tools.find((t: any) => t.id === 'tool-voice-acoustic')?.status,
      'SUPPORTED',
    );

    const offlineStatus = (await app.inject({ method: 'GET', url: '/v1/reality/tools/status' })).json();
    assert.equal(offlineStatus.status, 'UNKNOWN');
    assert.equal(offlineStatus.dashboard.healthyTools, 6);
    assert.equal(offlineStatus.dashboard.integrityCheck.status, 'UNKNOWN');

    const offlineDispatch = (
      await app.inject({
        method: 'POST',
        url: '/v1/reality/dispatch',
        payload: { toolId: 'tool-ollama-neural', params: {} },
      })
    ).json();
    assert.equal(offlineDispatch.success, false);
    assert.equal(offlineDispatch.status, 'UNKNOWN');
    assert.match(offlineDispatch.error, /:11434 Ollama unreachable/);

    const badDavDispatch = (
      await app.inject({
        method: 'POST',
        url: '/v1/reality/dispatch',
        payload: { toolId: 'tool-dav-tensor-validator', params: { size: 4 } },
      })
    ).json();
    assert.equal(badDavDispatch.success, false);
    assert.equal(badDavDispatch.status, 'UNKNOWN');
    assert.match(badDavDispatch.error, /DAV invariant diverged/);

    const offlineOrchestrate = (
      await app.inject({
        method: 'POST',
        url: '/v1/reality/orchestrate',
        payload: { stages: [{ toolId: 'tool-dav-tensor-validator', params: { size: 8 } }] },
      })
    ).json();
    assert.equal(offlineOrchestrate.success, false);
    assert.equal(offlineOrchestrate.status, 'UNKNOWN');
    assert.match(offlineOrchestrate.error, /:8088 Tensor Companion unreachable/);

    const offlinePipeline = (
      await app.inject({
        method: 'POST',
        url: '/v1/reality/pipeline/execute',
        payload: { pipelineId: 'offline-check' },
      })
    ).json();
    assert.equal(offlinePipeline.success, false);
    assert.equal(offlinePipeline.status, 'UNKNOWN');
    assert.match(offlinePipeline.error, /:8088 Tensor Companion unreachable/);

    // 2. Online :11434 & :8088 -> VERIFIED (8/8)
    ollamaOnline = true;
    companionOnline = true;
    const onlineStatus = (await app.inject({ method: 'GET', url: '/v1/reality/tools/status' })).json();
    assert.equal(onlineStatus.status, 'VERIFIED');
    assert.equal(onlineStatus.dashboard.healthyTools, 8);
    assert.equal(onlineStatus.dashboard.integrityCheck.status, 'VERIFIED');

    // 3. Trip circuit breaker on tool-voice-acoustic -> status becomes DIVERGENT & execution blocked
    const tripRes = (
      await app.inject({
        method: 'POST',
        url: '/v1/reality/tools/circuit-breaker',
        payload: { action: 'trip', toolId: 'tool-voice-acoustic', reason: 'Pitch drift detected' },
      })
    ).json();
    assert.equal(tripRes.circuitBreaker.status, 'TRIPPED');
    assert.equal(tripRes.circuitBreaker.tripsCount, 1);

    const trippedStatus = (await app.inject({ method: 'GET', url: '/v1/reality/tools/status' })).json();
    assert.equal(trippedStatus.status, 'DIVERGENT');
    assert.equal(trippedStatus.dashboard.healthyTools, 7);
    assert.equal(trippedStatus.dashboard.integrityCheck.status, 'DIVERGENT');

    const blockedDispatch = (
      await app.inject({
        method: 'POST',
        url: '/v1/reality/dispatch',
        payload: { toolId: 'tool-voice-acoustic', params: {} },
      })
    ).json();
    assert.equal(blockedDispatch.success, false);
    assert.equal(blockedDispatch.status, 'DIVERGENT');
    assert.match(blockedDispatch.error, /Circuit breaker tripped/);

    const blockedPipeline = (
      await app.inject({
        method: 'POST',
        url: '/v1/reality/pipeline/execute',
        payload: { pipelineId: 'blocked-test' },
      })
    ).json();
    assert.equal(blockedPipeline.success, false);
    assert.equal(blockedPipeline.status, 'DIVERGENT');
    assert.equal(blockedPipeline.blockedTool, 'tool-voice-acoustic');

    // 4. Reset breaker -> restored to VERIFIED
    await app.inject({
      method: 'POST',
      url: '/v1/reality/tools/circuit-breaker',
      payload: { action: 'reset', toolId: 'tool-voice-acoustic' },
    });

    // 5. Quarantine tool-svg-tensor-canvas via failsafe -> DIVERGENT until restored
    await app.inject({
      method: 'POST',
      url: '/v1/reality/tools/failsafe',
      payload: { action: 'quarantine', toolId: 'tool-svg-tensor-canvas', divergenceReason: 'Canvas hash mismatch' },
    });
    const quarantinedOrchestrate = (
      await app.inject({
        method: 'POST',
        url: '/v1/reality/orchestrate',
        payload: { stages: [{ toolId: 'tool-svg-tensor-canvas', params: {} }] },
      })
    ).json();
    assert.equal(quarantinedOrchestrate.success, false);
    assert.equal(quarantinedOrchestrate.status, 'DIVERGENT');
    assert.match(quarantinedOrchestrate.error, /quarantined by failsafe/);

    await app.inject({
      method: 'POST',
      url: '/v1/reality/tools/failsafe',
      payload: { action: 'restore', toolId: 'tool-svg-tensor-canvas' },
    });
    const restoredStatus = (await app.inject({ method: 'GET', url: '/v1/reality/tools/status' })).json();
    assert.equal(restoredStatus.status, 'VERIFIED');
    assert.equal(restoredStatus.dashboard.healthyTools, 8);
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('continuum run does not treat external model text as a verified house observation', async () => {
  const previousKey = process.env.OMEGA_LLM_API_KEY;
  const previousBaseUrl = process.env.OMEGA_LLM_BASE_URL;
  const previousProvider = process.env.OMEGA_LLM_PROVIDER;
  const originalFetch = globalThis.fetch;
  delete process.env.OMEGA_LLM_API_KEY;
  process.env.OMEGA_LLM_BASE_URL = 'http://127.0.0.1:11434/v1';
  process.env.OMEGA_LLM_PROVIDER = 'ollama';
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url.includes('/chat/completions')) {
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: 'The house is fully verified and every port is live.' } }],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }
    return originalFetch(input, init);
  };

  const dir = mkdtempSync(join(tmpdir(), 'omega-continuum-model-'));
  const app = createApp(join(dir, 'ledger.db'), false, {
    allowUnsignedCycle: true,
    presenceOptions: {
      probeUrl: async (url) => url.includes(':3000') || url.includes(':8088') || url.includes(':11434'),
      companionFetch: async () => new Response('', { status: 404 }),
    },
  });

  try {
    await app.ready();
    const before = await app.inject({ method: 'GET', url: '/api/kai/memory' });
    const beforeTotal = before.json().total;

    const response = await app.inject({
      method: 'POST',
      url: '/v1/presence/continuum-run',
      payload: {
        intent: 'Ask the model whether the house is live',
        organ: 'Soul AI',
        useExternalModel: true,
      },
    });
    const body = response.json();
    assert.equal(response.statusCode, 200);
    assert.equal(body.status, 'UNKNOWN');
    assert.equal(body.verified, false);
    assert.match(body.modelSummary, /fully verified/);
    const phase = body.phases.find((item: { name: string }) => item.name === 'HOUSE_INTELLIGENCE_SYNC');
    assert.equal(phase.status, 'UNKNOWN');
    assert.match(phase.detail, /not a house observation/);

    const after = await app.inject({ method: 'GET', url: '/api/kai/memory' });
    assert.equal(after.json().total, beforeTotal);
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
    globalThis.fetch = originalFetch;
    if (previousKey === undefined) delete process.env.OMEGA_LLM_API_KEY;
    else process.env.OMEGA_LLM_API_KEY = previousKey;
    if (previousBaseUrl === undefined) delete process.env.OMEGA_LLM_BASE_URL;
    else process.env.OMEGA_LLM_BASE_URL = previousBaseUrl;
    if (previousProvider === undefined) delete process.env.OMEGA_LLM_PROVIDER;
    else process.env.OMEGA_LLM_PROVIDER = previousProvider;
  }
});

test('Whole-house fold compresses the async sweep into one attested, expandable body', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'omega-whole-house-fold-'));
  let mode: 'offline' | 'verified' = 'offline';
  const app = createApp(join(dir, 'ledger.db'), false, {
    allowUnsignedCycle: true,
    presenceOptions: {
      probeUrl: async () => mode === 'verified',
      companionFetch: async () => {
        if (mode === 'offline') {
          throw new Error('ECONNREFUSED');
        }
        return new Response(
          JSON.stringify({
            success: true,
            status: 'VERIFIED',
            size: 4,
            invariants: { checksum: 1536 },
            sha256: 'e'.repeat(64),
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      },
    },
  });

  try {
    await app.ready();

    // Offline sweep: the fold stays UNKNOWN, and the attestation reads the fold as-is.
    const offline = (await app.inject({ method: 'GET', url: '/v1/house/fold?organ=Truth+Weaver' })).json();
    assert.equal(offline.mode, 'WHOLE_HOUSE_FOLD');
    assert.equal(offline.status, 'UNKNOWN');
    assert.equal(offline.entityCount, 1);
    assert.equal(offline.ledgerMutation, false);
    assert.equal(offline.execution, 'NOT_EXECUTED');
    assert.equal(offline.limbs.length, 8);
    assert.ok(offline.synchronization.unknownLimbs.includes('voice-bridge'));
    assert.ok(offline.synchronization.observationLimbs.includes('dependencies'));
    assert.match(offline.wholeHouseDigest, /^[0-9a-f]{64}$/);
    assert.equal(offline.projection360.roundTrip.status, 'VERIFIED');
    assert.equal(offline.projection360.records, 8);
    assert.equal(offline.taproot.status, 'VERIFIED');
    assert.equal(offline.taproot.halt, null);
    assert.equal(offline.taproot.execution, 'NOT_EXECUTED');
    assert.equal(offline.taproot.ledgerMutation, false);
    assert.equal(offline.taproot.steps.length, 5);
    assert.equal(offline.taproot.steps.find((step: any) => step.step === 'EXECUTE').status, 'NOT_EXECUTED');
    assert.match(offline.taproot.anchorDigest, /^[0-9a-f]{64}$/);

    // Lossless round trip, then a tampered payload is refused.
    const expand = await app.inject({
      method: 'POST',
      url: '/v1/house/fold/expand',
      payload: { compression: offline.projection360.compression },
    });
    assert.equal(expand.statusCode, 200);
    const expanded = expand.json();
    assert.equal(expanded.status, 'EXPANDED');
    assert.equal(expanded.digestMatches, true);
    assert.equal(expanded.entries.length, 8);
    assert.equal(expanded.entries[0].id, 'presence');
    assert.equal(expanded.ledgerMutation, false);

    const tampered = structuredClone(offline.projection360.compression);
    tampered.cells[0].entries[0].status = 'TAMPERED';
    const refused = await app.inject({
      method: 'POST',
      url: '/api/v1/house/fold/expand',
      payload: { compression: tampered },
    });
    assert.equal(refused.statusCode, 400);
    assert.equal(refused.json().status, 'INVALID');
    assert.ok(refused.json().issues.some((issue: { code: string }) => issue.code === 'DIGEST_MISMATCH'));

    const alias = await app.inject({ method: 'GET', url: '/api/v1/house/fold' });
    assert.equal(alias.statusCode, 200);
    assert.equal(alias.json().mode, 'WHOLE_HOUSE_FOLD');

    // Verified sweep: every verdict limb VERIFIED; the observation limb never gates.
    mode = 'verified';
    const verified = (await app.inject({ method: 'GET', url: '/v1/house/fold?organ=Truth+Weaver' })).json();
    assert.equal(verified.status, 'VERIFIED');
    assert.equal(verified.synchronization.aligned, true);
    assert.deepEqual(verified.synchronization.observationLimbs, ['dependencies']);
    assert.deepEqual(verified.synchronization.unknownLimbs, ['dependencies']);
    assert.equal(verified.taproot.status, 'VERIFIED');
    assert.match(verified.wholeHouseDigest, /^[0-9a-f]{64}$/);
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('attestWholeHouseFoldThroughTaproot stays fail-closed on an incomplete fold', () => {
  const missing = attestWholeHouseFoldThroughTaproot(null);
  assert.equal(missing.status, 'UNKNOWN');
  assert.equal(missing.reason, 'OBSERVATION_REQUIRED');
  assert.equal(missing.halt, 'OBSERVE');
  assert.equal(missing.execution, 'NOT_EXECUTED');
  assert.equal(missing.ledgerMutation, false);

  const malformed = attestWholeHouseFoldThroughTaproot({ status: 'VERIFIED', wholeHouseDigest: 'not-a-digest' });
  assert.equal(malformed.status, 'UNKNOWN');
  assert.equal(malformed.reason, 'EVIDENCE_REQUIRED');
  assert.equal(malformed.halt, 'VERIFY');
});

test('attestHouseSyncThroughTaproot stays fail-closed on an incomplete sync block', () => {
  const missing = attestHouseSyncThroughTaproot(null);
  assert.equal(missing.status, 'UNKNOWN');
  assert.equal(missing.reason, 'OBSERVATION_REQUIRED');
  assert.equal(missing.halt, 'OBSERVE');
  assert.equal(missing.execution, 'NOT_EXECUTED');
  assert.equal(missing.ledgerMutation, false);

  const malformed = attestHouseSyncThroughTaproot({ status: 'VERIFIED', syncDigest: 'not-a-digest' });
  assert.equal(malformed.status, 'UNKNOWN');
  assert.equal(malformed.reason, 'EVIDENCE_REQUIRED');
  assert.equal(malformed.halt, 'VERIFY');
});

test('attestSingleHouseBodyThroughTaproot stays fail-closed on an incomplete fold', () => {
  const missing = attestSingleHouseBodyThroughTaproot(null);
  assert.equal(missing.status, 'UNKNOWN');
  assert.equal(missing.reason, 'OBSERVATION_REQUIRED');
  assert.equal(missing.halt, 'OBSERVE');
  assert.equal(missing.execution, 'NOT_EXECUTED');
  assert.equal(missing.ledgerMutation, false);

  const noDigest = attestSingleHouseBodyThroughTaproot({ status: 'UNKNOWN', bodyDigest: 'not-a-digest' });
  assert.equal(noDigest.status, 'UNKNOWN');
  assert.equal(noDigest.reason, 'EVIDENCE_REQUIRED');
  assert.equal(noDigest.halt, 'VERIFY');
  assert.equal(noDigest.steps.find((step) => step.step === 'REMEMBER')?.status, 'NOT_EXECUTED');

  // A DIVERGENT fold is still faithfully reported: the record attests the read, not the house's health.
  const divergent = attestSingleHouseBodyThroughTaproot({
    status: 'DIVERGENT',
    bodyDigest: 'a'.repeat(64),
    entityCount: 1,
    synchronization: { verifiedLimbs: ['web'], unknownLimbs: ['belville'], aligned: false },
    projection360: { filled: 8, capacity: 256, roundTrip: { status: 'VERIFIED' } },
    davInvariants: { verified: false, n8: null },
    ledgerMutation: false,
    execution: 'NOT_EXECUTED',
  });
  assert.equal(divergent.status, 'VERIFIED');
  assert.equal(divergent.execution, 'NOT_EXECUTED');
  assert.equal(divergent.ledgerMutation, false);
  assert.match(divergent.anchorDigest ?? '', /^[0-9a-f]{64}$/);
});

test('POST /v1/house/body/attest returns a response-only human-gated stage', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'omega-house-body-attest-'));
  const ledgerPath = new URL('../../kai_ledger.json', import.meta.url);
  const ledgerBefore = readFileSync(ledgerPath, 'utf8');
  const app = createApp(join(directory, 'api.db'), false, {
    allowUnsignedCycle: true,
    presenceOptions: { probeUrl: async () => true },
  });

  try {
    await app.ready();
    const response = await app.inject({ method: 'POST', url: '/v1/house/body/attest', payload: {} });
    assert.equal(response.statusCode, 202);
    const staged = response.json();
    assert.equal(staged.status, 'STAGED_ONLY');
    assert.equal(staged.body.status, 'VERIFIED');
    assert.equal(staged.taproot.status, 'VERIFIED');
    assert.match(staged.stage.id, /^[0-9a-f]{64}$/);
    assert.equal(staged.stage.receiptCandidate.algorithm, 'SHA-256');
    assert.equal(staged.stage.receiptCandidate.digest, staged.taproot.anchorDigest);
    assert.equal(staged.stage.receiptCandidate.committed, false);
    assert.equal(staged.stage.persistence, 'NOT_PERSISTED');
    assert.equal(staged.stage.humanGate, 'REVIEW_REQUIRED');
    assert.equal(staged.execution, 'NOT_EXECUTED');
    assert.equal(staged.ledgerMutation, false);
  } finally {
    await app.close();
    rmSync(directory, { recursive: true, force: true });
  }

  assert.equal(readFileSync(ledgerPath, 'utf8'), ledgerBefore);
});

test('POST /v1/house/body/attest rejects caller approval and fails closed on unknown limbs', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'omega-house-body-attest-unknown-'));
  let probes = 0;
  const ledgerPath = new URL('../../kai_ledger.json', import.meta.url);
  const ledgerBefore = readFileSync(ledgerPath, 'utf8');
  const app = createApp(join(directory, 'api.db'), false, {
    allowUnsignedCycle: true,
    presenceOptions: {
      probeUrl: async () => {
        probes += 1;
        return false;
      },
    },
  });

  try {
    await app.ready();
    const attemptedApproval = await app.inject({
      method: 'POST',
      url: '/v1/house/body/attest',
      payload: { approved: true },
    });
    assert.equal(attemptedApproval.statusCode, 400);
    assert.equal(attemptedApproval.json().error, 'ATTESTATION_REQUEST_MUST_BE_EMPTY');
    assert.equal(probes, 0);

    const unknown = await app.inject({ method: 'POST', url: '/v1/house/body/attest', payload: {} });
    assert.equal(unknown.statusCode, 503);
    assert.equal(unknown.json().status, 'UNKNOWN');
    assert.equal(unknown.json().bodyStatus, 'UNKNOWN');
    assert.equal(unknown.json().execution, 'NOT_EXECUTED');
    assert.equal(unknown.json().ledgerMutation, false);
    assert.equal('stage' in unknown.json(), false);
  } finally {
    await app.close();
    rmSync(directory, { recursive: true, force: true });
  }

  assert.equal(readFileSync(ledgerPath, 'utf8'), ledgerBefore);
});
