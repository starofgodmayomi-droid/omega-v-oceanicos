import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import { createApp } from '../../apps/api/dist/index.js';
import { validateHandoffTargetUrl } from '../../apps/api/dist/presence-bridge-route.js';

test('validateHandoffTargetUrl permits safe HTTPS and allowlisted local ports while rejecting SSRF/schemes', () => {
  assert.equal(validateHandoffTargetUrl('https://example.com/path').valid, true);
  assert.equal(validateHandoffTargetUrl('http://127.0.0.1:5000/v1/continuum/audit').valid, true);
  assert.equal(validateHandoffTargetUrl('http://127.0.0.1:3000/?browser=1').scope, 'LOCAL_ECOSYSTEM');

  assert.equal(validateHandoffTargetUrl('http://127.0.0.1:22/').valid, false);
  assert.equal(validateHandoffTargetUrl('http://169.254.169.254/latest/meta-data').valid, false);
  assert.equal(validateHandoffTargetUrl('javascript:alert(1)').valid, false);
  assert.equal(validateHandoffTargetUrl('https://127.0.0.1/').valid, false);
});

test('Presence AI routes expose 5-port state, voice bridge synthesis, bounded actions, and authority/KAI gates', async () => {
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

    // 2. Voice Bridge organ synthesis (:8088 companion + fallback path)
    const voiceRes = await app.inject({
      method: 'POST',
      url: '/v1/presence/voice-synth',
      payload: { organ: 'Truth Weaver', text: 'Verify Presence resonance' },
    });
    assert.equal(voiceRes.statusCode, 200);
    const voiceBody = voiceRes.json();
    assert.equal(voiceBody.frequencyHz, 528);
    assert.equal(voiceBody.bridgeMode, 'WEB_AUDIO_SYNTH_FALLBACK');
    assert.equal(voiceBody.companionOnline, false);
    assert.match(voiceBody.sha256, /^[0-9a-f]{64}$/);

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
    assert.equal(houseBody.ledgerMutation, false);
    assert.equal(houseBody.execution, 'NOT_EXECUTED');
    assert.equal(houseBody.davInvariants.n8, 57344);
    assert.match(houseBody.bodyDigest, /^[0-9a-f]{64}$/);
    assert.ok(houseBody.synchronization.unknownLimbs.includes('belville'));
    assert.equal(houseBody.projection360.notation, '4×4×4×4');
    assert.equal(houseBody.projection360.capacity, 256);
    assert.equal(houseBody.projection360.records, 8);
    assert.equal(houseBody.projection360.roundTrip.status, 'VERIFIED');
    assert.equal(houseBody.projection360.roundTrip.lossless, true);
    assert.equal(houseBody.projection360.roundTrip.digestMatches, true);
    assert.equal(houseBody.projection360.roundTrip.reverseExpandedCount, 8);
    assert.match(houseBody.projection360.compressionDigest, /^[0-9a-f]{64}$/);

    const houseAlias = await app.inject({ method: 'GET', url: '/api/v1/house/body' });
    assert.equal(houseAlias.statusCode, 200);
    assert.equal(houseAlias.json().entityCount, 1);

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
    assert.equal(teleportBody.status, 'VERIFIED');
    assert.equal(teleportBody.ledgerMutation, false);
    assert.match(teleportBody.syncDigest, /^[0-9a-f]{64}$/);
    assert.ok(teleportBody.syncBlock.includes('# OCEANICOS::SYNC [ENTITY]'));
    assert.ok(teleportBody.syncBlock.includes('INTENT: Teleport into next agent'));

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

test('continuum run does not treat model text as a verified house observation', async () => {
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
        { status: 200, headers: { 'content-type': 'application/json' } }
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
