import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import { createApp, EteHouseStore, evaluateHarmonicPreflight, soulHarmonicGate } from '../../apps/api/dist/index.js';
import { foldEteHouseBody, foldSingleHouseBody } from '../../apps/api/dist/single-house-body.js';
import { ConsentGateOutbox } from '../../packages/worker/dist/consent-outbox.js';
import { VerificationReplayEngine } from '../../packages/replay/src/index.ts';

const require = createRequire(import.meta.url);
const { DIMENSIONS_14D } = require('../../packages/types/dist/index.js');
const {
  ETE_14D_COORDINATES,
  ETE_HOUSEHOLD_ORGANS,
  ETE_MACRO_DIMENSIONS,
  evaluateEteActionSafety,
  evaluateEteCivicBridge,
  evaluateEteGenerationalMemory,
  evaluateEteResourceVisibility,
  evaluateEteTransition,
  mapWorkersToEteEcology,
  attestEteHouseThroughTaproot,
  ETE_HOUSE_VERSION,
} = require('../../packages/mini/dist/index.js');

test('ETE 14D coordinates, Macro dimensions, and 5 household organs stay bounded without a 15th axis', () => {
  assert.equal(ETE_MACRO_DIMENSIONS.length, 3);
  assert.deepEqual(
    ETE_MACRO_DIMENSIONS.map((d: { id: string }) => d.id),
    ['BODY', 'SPIRIT', 'SOUL'],
  );
  assert.equal(ETE_HOUSEHOLD_ORGANS.length, 5);
  assert.deepEqual(
    ETE_HOUSEHOLD_ORGANS.map((o: { id: string }) => o.id),
    ['flow', 'delta', 'vitality', 'resonance', 'origin'],
  );
  assert.equal(ETE_14D_COORDINATES.length, 14);
  assert.deepEqual(
    ETE_14D_COORDINATES.map((c: { symbol: string }) => c.symbol),
    ['X', 'Y', 'Z', 'T', 'A', 'P', 'R', 'I', 'V', '∆', 'ID', 'C', 'H', 'E'],
  );
});

test('mapWorkersToEteEcology binds registered descriptors without claiming live instances or leases', () => {
  const workers = mapWorkersToEteEcology();
  assert.equal(workers.length, 9);
  for (const worker of workers) {
    assert.equal(worker.definitionPresent, true);
    assert.equal(worker.runtimeInstances, 'UNKNOWN');
    assert.equal(worker.activeLeases, 'UNKNOWN');
    assert.equal(worker.completedWork, 'UNKNOWN');
    assert.equal(worker.verifiedOutcome, 'UNKNOWN');
    assert.ok(worker.primaryCoordinates.length > 0);
  }
});

test('evaluateEteTransition enforces Sanctuary no-egress, consent, revocation, expiry, divergence, and UNKNOWN', () => {
  const blockedEgress = evaluateEteTransition({
    intent: 'Share household water status with civic hub',
    macroScope: ['BODY', 'SOUL'],
    organIds: ['flow', 'origin'],
    sanctuaryMode: true,
    networkEgressRequested: true,
    consent: { optIn: true, participantId: 'human-root', scope: 'civic-summary' },
    observation: { source: 'local-meter', value: '12L/min' },
  });
  assert.equal(blockedEgress.admitted, false);
  assert.equal(blockedEgress.status, 'NOT_EXECUTED');
  assert.equal(blockedEgress.reason, 'SANCTUARY_NO_EGRESS_BLOCK');
  assert.equal(blockedEgress.execution, 'NOT_EXECUTED');
  assert.equal(blockedEgress.ledgerMutation, false);
  assert.equal(blockedEgress.physicalControl, 'NOT_EXECUTED');

  const emergencyEgress = evaluateEteTransition({
    intent: 'Send emergency flood alert to household contact',
    sanctuaryMode: true,
    networkEgressRequested: true,
    emergencyException: {
      configured: true,
      visible: true,
      narrow: true,
      auditable: true,
      reason: 'Visible water leak alert only',
    },
    consent: { optIn: true, participantId: 'human-root', scope: 'emergency-alert' },
    observation: { source: 'manual-reading', value: 'flood-detected' },
  });
  assert.equal(emergencyEgress.admitted, true);
  assert.equal(emergencyEgress.status, 'SUPPORTED');
  assert.equal(emergencyEgress.emergencyExceptionApplied, true);
  assert.equal(emergencyEgress.execution, 'NOT_EXECUTED');

  const revoked = evaluateEteTransition({
    intent: 'Record oral family story',
    organIds: ['resonance'],
    consent: { optIn: true, participantId: 'elder-1', scope: 'oral-history', revoked: true },
    observation: { source: 'contributor-audio', value: 'recorded-note' },
  });
  assert.equal(revoked.status, 'NOT_EXECUTED');
  assert.equal(revoked.reason, 'CONSENT_REVOKED');

  const expired = evaluateEteTransition({
    intent: 'Sync neighborhood study group schedule',
    consent: {
      optIn: true,
      participantId: 'member-2',
      scope: 'community-schedule',
      expiresAt: '2026-12-01T00:00:00.000Z',
      nowIso: '2026-12-26T00:00:00.000Z',
    },
    observation: { source: 'local-calendar', value: '2026-12-26T10:00:00Z' },
  });
  assert.equal(expired.status, 'NOT_EXECUTED');
  assert.equal(expired.reason, 'CONSENT_EXPIRED');

  const unconsented = evaluateEteTransition({
    intent: 'Read household sleep routine',
    organIds: ['vitality'],
    observation: { source: 'manual-log', value: '8h' },
  });
  assert.equal(unconsented.status, 'NOT_EXECUTED');
  assert.equal(unconsented.reason, 'CONSENT_REQUIRED');

  const divergent = evaluateEteTransition({
    intent: 'Reconcile manual water filter check',
    consent: { optIn: true, participantId: 'human-root', scope: 'filter-check' },
    observation: { source: 'manual-check', value: 'cartridge-dirty' },
    expectedOutcome: 'cartridge-clean',
    observedOutcome: 'cartridge-dirty',
  });
  assert.equal(divergent.admitted, false);
  assert.equal(divergent.status, 'DIVERGENT');
  assert.equal(divergent.reason, 'OBSERVATION_DIVERGENT');

  const unknownObs = evaluateEteTransition({
    intent: 'Check household cistern level',
    consent: { optIn: true, participantId: 'human-root', scope: 'water-check' },
  });
  assert.equal(unknownObs.admitted, false);
  assert.equal(unknownObs.status, 'UNKNOWN');
  assert.equal(unknownObs.reason, 'OBSERVATION_UNKNOWN');

  const verified = evaluateEteTransition({
    intent: 'Reconcile manual rain barrel reading',
    macroScope: ['BODY', 'SPIRIT', 'SOUL'],
    organIds: ['flow', 'delta', 'origin'],
    consent: {
      optIn: true,
      participantId: 'human-root',
      contributorAttributed: true,
      scope: 'local-water-log',
    },
    observation: { source: 'manual-gauge', value: 'half-full' },
    expectedOutcome: 'half-full',
    observedOutcome: 'half-full',
  });
  assert.equal(verified.admitted, true);
  assert.equal(verified.status, 'VERIFIED');
  assert.equal(verified.reason, 'OBSERVED_RECONCILED');
  assert.equal(verified.execution, 'NOT_EXECUTED');
  assert.equal(verified.ledgerMutation, false);
  assert.equal(verified.physicalControl, 'NOT_EXECUTED');
  assert.match(verified.evaluationDigest, /^[0-9a-f]{64}$/);
});

test('GET /v1/house/ete and foldEteHouseBody preserve UNKNOWN household telemetry, Sanctuary defaults, and DIVERGENT failure', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'omega-house-ete-'));
  let allOnline = false;
  const app = createApp(join(dir, 'ledger.db'), false, {
    allowUnsignedCycle: true,
    presenceOptions: {
      probeUrl: async () => allOnline,
      companionFetch: async () =>
        new Response(
          JSON.stringify({ status: 'VERIFIED', size: 4, invariants: { checksum: 1536 }, sha256: 'e'.repeat(64) }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
    },
  });

  try {
    await app.ready();

    const offlineRes = await app.inject({ method: 'GET', url: '/v1/house/ete' });
    assert.equal(offlineRes.statusCode, 200);
    const offlineBody = offlineRes.json();
    assert.equal(offlineBody.success, true);
    assert.equal(offlineBody.status, 'UNKNOWN');
    assert.equal(offlineBody.sanctuaryModeDefault, true);
    assert.equal(offlineBody.householdTelemetry, 'UNKNOWN');
    assert.equal(offlineBody.consentRegistryStatus, 'LOCAL_STORE_EMPTY');
    assert.equal(offlineBody.consentSummary.total, 0);
    assert.equal(offlineBody.physicalControl, 'NOT_EXECUTED');
    assert.equal(offlineBody.execution, 'NOT_EXECUTED');
    assert.equal(offlineBody.ledgerMutation, false);
    assert.equal(offlineBody.civicFamilyPrinciple.extraAxisCreated, false);
    assert.equal(offlineBody.civicFamilyPrinciple.axesCount, 14);
    assert.equal(offlineBody.semanticCoordinates.length, 14);
    assert.equal(offlineBody.workerEcology.length, 9);
    assert.ok(offlineBody.workerEcology.every((w: any) => w.runtimeInstances === 'UNKNOWN' && w.activeLeases === 'UNKNOWN'));
    assert.equal(offlineBody.houseBodySummary.aligned, false);
    assert.match(offlineBody.eteDigest, /^[0-9a-f]{64}$/);
    // ΔVRØ taproot sync: the fold carries the same five-step record verdict as the panel.
    assert.equal(offlineBody.taproot.status, 'VERIFIED');
    assert.equal(offlineBody.taproot.halt, null);
    assert.equal(offlineBody.taproot.execution, 'NOT_EXECUTED');
    assert.equal(offlineBody.taproot.ledgerMutation, false);
    assert.equal(offlineBody.taproot.steps.length, 5);
    assert.equal(offlineBody.taproot.steps.find((step: any) => step.step === 'EXECUTE').status, 'NOT_EXECUTED');
    assert.match(offlineBody.taproot.anchorDigest, /^[0-9a-f]{64}$/);

    allOnline = true;
    const onlineAliasRes = await app.inject({ method: 'GET', url: '/api/v1/house/ete' });
    assert.equal(onlineAliasRes.statusCode, 200);
    const onlineBody = onlineAliasRes.json();
    assert.equal(onlineBody.status, 'VERIFIED');
    assert.equal(onlineBody.houseBodySummary.aligned, true);
    assert.equal(onlineBody.taproot.status, 'VERIFIED');
    assert.equal(onlineBody.taproot.execution, 'NOT_EXECUTED');
    // Non-collapse: online runtime ports never fabricate household telemetry, physical control, or ledger mutation.
    assert.equal(onlineBody.householdTelemetry, 'UNKNOWN');
    assert.equal(onlineBody.consentRegistryStatus, 'LOCAL_STORE_EMPTY');
    assert.equal(onlineBody.physicalControl, 'NOT_EXECUTED');
    assert.equal(onlineBody.execution, 'NOT_EXECUTED');
    assert.equal(onlineBody.ledgerMutation, false);

    const divergentHouse = foldSingleHouseBody({
      status: 'VERIFIED',
      presenceDigest: '0'.repeat(64),
      ports: [],
      davInvariants: { verified: false, n4: null, n6: null, n8: null },
      ledger: { status: 'VERIFIED', count: 1 },
      voiceOrgans: [],
    });
    const divergentEte = foldEteHouseBody(divergentHouse);
    assert.equal(divergentEte.success, false);
    assert.equal(divergentEte.status, 'DIVERGENT');
    assert.equal(divergentEte.consentRegistryStatus, 'UNKNOWN');
    assert.equal(divergentEte.ledgerMutation, false);
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('ETE Slice 2 consent store enforces self-consent, youth safeguards, revocation, export, deletion, and Sanctuary gates across restarts', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'omega-ete-slice2-'));
  const dbPath = join(dir, 'house.db');

  let app = createApp(dbPath, false, { allowUnsignedCycle: true });
  try {
    await app.ready();

    // 1. Reject prohibited surveillance/training flags & silent proxy consent for adults.
    const adsBlocked = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/consents',
      payload: {
        participantId: 'adult-1',
        role: 'adult',
        scope: 'water-log',
        optIn: true,
        adExposure: true,
      },
    });
    assert.equal(adsBlocked.statusCode, 400);
    assert.equal(adsBlocked.json().error, 'PROHIBITED_HOUSEHOLD_PRACTICE');

    const crossAdultBlocked = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/consents',
      payload: {
        participantId: 'adult-1',
        actingParticipantId: 'adult-2',
        role: 'adult',
        scope: 'water-log',
        optIn: true,
      },
    });
    assert.equal(crossAdultBlocked.statusCode, 403);
    assert.equal(crossAdultBlocked.json().error, 'SELF_CONSENT_REQUIRED');

    const youthMissingMinimal = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/consents',
      payload: {
        participantId: 'youth-1',
        actingParticipantId: 'guardian-1',
        actingRole: 'guardian',
        guardianId: 'guardian-1',
        role: 'youth',
        scope: 'study-garden',
        optIn: true,
        ageSafeMinimalCollection: false,
      },
    });
    assert.equal(youthMissingMinimal.statusCode, 400);
    assert.equal(youthMissingMinimal.json().error, 'YOUTH_SAFEGUARD_REQUIRED');

    // 2. Grant valid adult consent + youth guardian-authorized consent.
    const adultGrant = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/consents',
      payload: {
        participantId: 'human-root',
        actingParticipantId: 'human-root',
        role: 'adult',
        scope: 'local-water-log',
        organIds: ['flow', 'origin'],
        purposeNote: 'Track rainwater cistern readings locally',
        optIn: true,
        contributorAttributed: true,
        retentionDays: 30,
      },
    });
    assert.equal(adultGrant.statusCode, 201);
    const adultConsent = adultGrant.json().consent;
    assert.equal(adultConsent.status, 'ACTIVE');
    assert.equal(adultConsent.retentionDays, 30);

    const youthGrant = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/consents',
      payload: {
        participantId: 'youth-1',
        actingParticipantId: 'guardian-1',
        actingRole: 'guardian',
        guardianId: 'guardian-1',
        role: 'youth',
        scope: 'study-garden',
        organIds: ['delta'],
        optIn: true,
        ageSafeMinimalCollection: true,
        retentionDays: 7,
      },
    });
    assert.equal(youthGrant.statusCode, 201);
    const youthConsent = youthGrant.json().consent;
    assert.equal(youthConsent.ageSafeMinimalCollection, true);

    // 3. GET /v1/house/ete reflects active local store without fabricating householdTelemetry.
    const summaryRes = await app.inject({ method: 'GET', url: '/v1/house/ete' });
    assert.equal(summaryRes.statusCode, 200);
    assert.equal(summaryRes.json().consentRegistryStatus, 'LOCAL_STORE_ACTIVE');
    assert.equal(summaryRes.json().consentSummary.active, 2);
    assert.equal(summaryRes.json().householdTelemetry, 'UNKNOWN');

    // 4. Listing denies unauthorized actors; permits participant/guardian.
    const listDenied = await app.inject({
      method: 'GET',
      url: '/v1/house/ete/consents?participantId=human-root&actorId=stranger',
    });
    assert.equal(listDenied.statusCode, 403);

    const listAllowed = await app.inject({
      method: 'GET',
      url: '/v1/house/ete/consents?participantId=youth-1&actorId=guardian-1',
    });
    assert.equal(listAllowed.statusCode, 200);
    assert.equal(listAllowed.json().count, 1);

    // 5. Evaluate transition against stored consent: verified local observation + Sanctuary egress block + scope mismatch.
    const evalOk = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/evaluate',
      payload: {
        intent: 'Reconcile rainwater gauge check',
        consentId: adultConsent.id,
        actorId: 'human-root',
        expectedScope: 'local-water-log',
        organIds: ['flow', 'origin'],
        sanctuaryMode: true,
        networkEgressRequested: false,
        observation: { source: 'manual-cistern-gauge', value: '60pct' },
        expectedOutcome: '60pct',
        observedOutcome: '60pct',
      },
    });
    assert.equal(evalOk.statusCode, 200);
    assert.equal(evalOk.json().status, 'VERIFIED');
    assert.equal(evalOk.json().execution, 'NOT_EXECUTED');
    assert.equal(evalOk.json().ledgerMutation, false);

    const evalEgressBlocked = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/evaluate',
      payload: {
        intent: 'Send water metric off-premise',
        consentId: adultConsent.id,
        actorId: 'human-root',
        sanctuaryMode: true,
        networkEgressRequested: true,
        observation: { source: 'manual-cistern-gauge', value: '60pct' },
      },
    });
    assert.equal(evalEgressBlocked.statusCode, 200);
    assert.equal(evalEgressBlocked.json().status, 'NOT_EXECUTED');
    assert.equal(evalEgressBlocked.json().reason, 'SANCTUARY_NO_EGRESS_BLOCK');

    const evalScopeMismatch = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/evaluate',
      payload: {
        intent: 'Read unrelated household finance scope',
        consentId: adultConsent.id,
        actorId: 'human-root',
        expectedScope: 'family-finance',
        observation: { source: 'ledger', value: '0' },
      },
    });
    assert.equal(evalScopeMismatch.statusCode, 200);
    assert.equal(evalScopeMismatch.json().status, 'NOT_EXECUTED');
    assert.equal(evalScopeMismatch.json().reason, 'CONSENT_SCOPE_MISMATCH');

    // 6. Expiry fails closed.
    const evalExpired = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/evaluate',
      payload: {
        intent: 'Reconcile rainwater after retention expires',
        consentId: adultConsent.id,
        actorId: 'human-root',
        nowIso: '2099-01-01T00:00:00.000Z',
        observation: { source: 'manual-cistern-gauge', value: '60pct' },
      },
    });
    assert.equal(evalExpired.statusCode, 200);
    assert.equal(evalExpired.json().status, 'NOT_EXECUTED');
    assert.equal(evalExpired.json().reason, 'CONSENT_EXPIRED');

    // 7. Revoke youth consent & confirm failure to execute.
    const revokeRes = await app.inject({
      method: 'POST',
      url: `/v1/house/ete/consents/${youthConsent.id}/revoke`,
      payload: { actorId: 'guardian-1', reason: 'term-ended' },
    });
    assert.equal(revokeRes.statusCode, 200);
    assert.equal(revokeRes.json().consent.status, 'REVOKED');

    const evalRevoked = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/evaluate',
      payload: {
        intent: 'Record study garden milestone',
        consentId: youthConsent.id,
        actorId: 'guardian-1',
        observation: { source: 'journal', value: 'day-1' },
      },
    });
    assert.equal(evalRevoked.json().status, 'NOT_EXECUTED');
    assert.equal(evalRevoked.json().reason, 'CONSENT_REVOKED');

    // 8. Export & metadata-tombstone deletion erase sensitive purpose/scope fields while keeping verifiable receipt.
    const deleteRes = await app.inject({
      method: 'POST',
      url: `/v1/house/ete/consents/${adultConsent.id}/delete`,
      payload: { actorId: 'human-root', reason: 'right-to-delete' },
    });
    assert.equal(deleteRes.statusCode, 200);
    const deletedConsent = deleteRes.json().consent;
    assert.equal(deletedConsent.status, 'DELETED');
    assert.equal(deletedConsent.scope, '[ERASED]');
    assert.deepEqual(deletedConsent.organIds, []);
    assert.equal(deletedConsent.purposeNote, null);
    assert.equal(deletedConsent.deletionModel, 'TOMBSTONE_METADATA_ERASED');
    assert.match(deletedConsent.redactionDigest, /^[0-9a-f]{64}$/);

    const exportRes = await app.inject({
      method: 'GET',
      url: `/v1/house/ete/consents/${adultConsent.id}/export?actorId=human-root`,
    });
    assert.equal(exportRes.statusCode, 200);
    assert.equal(exportRes.json().record.status, 'DELETED');
    assert.equal(exportRes.json().audit.length, 2);
    assert.equal(exportRes.json().audit[0].reason, null);
    assert.equal(exportRes.json().audit[1].action, 'DELETED');

    const evalDeleted = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/evaluate',
      payload: {
        intent: 'Attempt use after deletion',
        consentId: adultConsent.id,
        actorId: 'human-root',
        observation: { source: 'manual-cistern-gauge', value: '60pct' },
      },
    });
    assert.equal(evalDeleted.json().status, 'NOT_EXECUTED');
    assert.equal(evalDeleted.json().reason, 'CONSENT_DELETED');

    // 9. Restart API against same dbPath and verify SQLite state persisted.
    await app.close();
    app = createApp(dbPath, false, { allowUnsignedCycle: true });
    await app.ready();
    const afterRestart = await app.inject({ method: 'GET', url: '/v1/house/ete/consents/summary' });
    assert.equal(afterRestart.statusCode, 200);
    assert.equal(afterRestart.json().consentSummary.total, 2);
    assert.equal(afterRestart.json().consentSummary.revoked, 1);
    assert.equal(afterRestart.json().consentSummary.deleted, 1);
    assert.equal(afterRestart.json().consentSummary.active, 0);
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('ETE Slice 2 routes enforce required read vs admin bearer tokens without mutating on denial', async () => {
  const prevAuth = process.env.OMEGA_AUTH_MODE;
  const prevRead = process.env.OMEGA_READ_TOKEN;
  const prevAdmin = process.env.OMEGA_ADMIN_TOKEN;
  process.env.OMEGA_AUTH_MODE = 'required';
  process.env.OMEGA_READ_TOKEN = 'ete-read-token-0001';
  process.env.OMEGA_ADMIN_TOKEN = 'ete-admin-token-0001';

  const app = createApp(':memory:', false, { allowUnsignedCycle: true });
  try {
    await app.ready();

    const anonGet = await app.inject({ method: 'GET', url: '/v1/house/ete' });
    assert.equal(anonGet.statusCode, 401);

    const readGet = await app.inject({
      method: 'GET',
      url: '/v1/house/ete',
      headers: { authorization: 'Bearer ete-read-token-0001' },
    });
    assert.equal(readGet.statusCode, 200);
    assert.equal(readGet.json().consentRegistryStatus, 'LOCAL_STORE_EMPTY');

    const readPostDenied = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/consents',
      headers: { authorization: 'Bearer ete-read-token-0001' },
      payload: { participantId: 'adult-1', role: 'adult', scope: 'water-log', optIn: true },
    });
    assert.equal(readPostDenied.statusCode, 401);

    const adminPostOk = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/consents',
      headers: { authorization: 'Bearer ete-admin-token-0001' },
      payload: { participantId: 'adult-1', role: 'adult', scope: 'water-log', optIn: true },
    });
    assert.equal(adminPostOk.statusCode, 201);
  } finally {
    await app.close();
    if (prevAuth === undefined) delete process.env.OMEGA_AUTH_MODE;
    else process.env.OMEGA_AUTH_MODE = prevAuth;
    if (prevRead === undefined) delete process.env.OMEGA_READ_TOKEN;
    else process.env.OMEGA_READ_TOKEN = prevRead;
    if (prevAdmin === undefined) delete process.env.OMEGA_ADMIN_TOKEN;
    else process.env.OMEGA_ADMIN_TOKEN = prevAdmin;
  }
});

test('VerificationReplayEngine marks snapshot FAILED without changing provenance on replay error', async () => {
  const engine = new VerificationReplayEngine();
  const captured = engine.capture(
    'Replay failure boundary check',
    {
      observation: { id: 'obs-1', claim: 'Replay failure boundary check', confidence: 1 },
      verification: { summary: { passed: true, rulesApplied: 1, rulesPassed: 1 } },
      attestation: { id: 'att-1', signature: 'sig-1', verified: true },
    } as any,
    'Original',
  );
  const fingerprint = captured.fingerprint;

  await assert.rejects(
    engine.replay(captured.id, {
      runLoop: async () => {
        throw new Error('replay observer unavailable');
      },
    } as any),
    /replay observer unavailable/,
  );

  assert.equal(engine.getSnapshot(captured.id)?.status, 'FAILED');
  assert.equal(engine.getSnapshot(captured.id)?.fingerprint, fingerprint);
});

test('ETE Slice 3 enforces Sanctuary no-egress across outbound routes, emergency exceptions, /v1/house/async, and restarts', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'omega-ete-slice3-'));
  const dbPath = join(dir, 'sanctuary-house.db');
  let composioFetchCalls = 0;
  let githubFetchCalls = 0;
  let browserFetchCalls = 0;

  const prevBaseUrl = process.env.OMEGA_LLM_BASE_URL;
  const prevProvider = process.env.OMEGA_LLM_PROVIDER;

  const makeTestApp = (sanctuaryFlag?: boolean) =>
    createApp(dbPath, false, {
      allowUnsignedCycle: true,
      eteSanctuaryEnabled: sanctuaryFlag,
      composioGatewayConfig: {
        apiKey: 'composio-slice3-test-key',
        userId: 'ete-house-test',
        connectedAccounts: { github: 'ca_gh_test', notion: 'ca_nt_test' },
        toolkitVersions: { github: '20261115_00', notion: '20261115_00' },
      },
      composioFetch: async () => {
        composioFetchCalls += 1;
        return new Response(JSON.stringify({ successful: true, data: { ok: true } }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      },
      githubFetch: async () => {
        githubFetchCalls += 1;
        return new Response(JSON.stringify({ full_name: 'starofgodmayomi-droid/omega-v-oceanicos' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      },
      browserFetch: async (input) => {
        browserFetchCalls += 1;
        return new Response(`<html><title>Ok ${String(input)}</title><body>Bounded</body></html>`, {
          status: 200,
          headers: { 'content-type': 'text/html' },
        });
      },
      connectorAdmissionEvidence: () => ({
        authorityVerified: true,
        policySatisfied: true,
        approvalVerified: false,
      }),
      presenceOptions: {
        probeUrl: async () => true,
        companionFetch: async () =>
          new Response(
            JSON.stringify({ status: 'VERIFIED', size: 4, invariants: { checksum: 1536 }, sha256: 'e'.repeat(64) }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          ),
      },
    });

  let app = makeTestApp();
  try {
    await app.ready();

    const initialSanctuary = await app.inject({ method: 'GET', url: '/v1/house/ete/sanctuary' });
    assert.equal(initialSanctuary.statusCode, 200);
    assert.equal(initialSanctuary.json().sanctuary.enabled, false);
    assert.equal(initialSanctuary.json().sanctuary.enforcement, 'STANDBY_OPEN');
    assert.equal(initialSanctuary.json().sanctuary.enforcedRoutesCount, 4);

    const initialAsync = await app.inject({ method: 'GET', url: '/v1/house/async' });
    assert.equal(initialAsync.statusCode, 200);
    assert.equal(initialAsync.json().concurrentTasks, 5);
    assert.equal(initialAsync.json().tasks.length, 5);
    assert.equal(initialAsync.json().eteHouse.mode, 'ETE_GENERATIONAL_HOUSE_SLICE_7');
    assert.equal(initialAsync.json().eteHouse.sanctuaryRuntime.enforcement, 'STANDBY_OPEN');

    const enableRes = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/sanctuary',
      payload: {
        enabled: true,
        actorId: 'human-root',
        reason: 'Enforce strict Sanctuary no-egress boundary',
      },
    });
    assert.equal(enableRes.statusCode, 200);
    assert.equal(enableRes.json().sanctuary.enabled, true);
    assert.equal(enableRes.json().sanctuary.enforcement, 'NO_EGRESS_ENFORCED');

    // 1. Outbound Composio gateway is blocked with zero fetch calls.
    const composioBlocked = await app.inject({
      method: 'POST',
      url: '/v1/omega/composio/read',
      payload: {
        toolSlug: 'GITHUB_GET_A_REPOSITORY',
        arguments: { owner: 'starofgodmayomi-droid', repo: 'omega-v-oceanicos' },
      },
    });
    assert.equal(composioBlocked.statusCode, 200);
    assert.equal(composioBlocked.json().sanctuaryBlocked, true);
    assert.equal(composioBlocked.json().observation.status, 'NOT_EXECUTED');
    assert.equal(composioFetchCalls, 0);

    // 2. Outbound GitHub connector adapter is blocked with zero fetch calls.
    const githubBlocked = await app.inject({
      method: 'POST',
      url: '/v1/omega/connectors/observe',
      payload: {
        connector: {
          id: 'github.read-repository',
          version: '1.0.0',
          system: 'github',
          capability: 'read repository metadata',
          authRef: 'secret-ref:github-readonly',
          scope: ['repo:starofgodmayomi-droid/omega-v-oceanicos'],
          mode: 'read-only',
          policyRefs: ['policy:connector-read.v1'],
          stopCondition: 'stop after bounded read',
          expectedObservation: 'github:starofgodmayomi-droid/omega-v-oceanicos:metadata',
          timeoutMs: 5000,
          maxAttempts: 1,
          rollbackSupported: false,
        },
        liveAdapter: 'github-public-repository',
      },
    });
    assert.equal(githubBlocked.statusCode, 200);
    assert.equal(githubBlocked.json().sanctuaryBlocked, true);
    assert.equal(githubBlocked.json().status, 'NOT_EXECUTED');
    assert.equal(githubFetchCalls, 0);

    // 3. Outbound public HTTPS browse is blocked with 403 and zero fetch calls.
    const browserBlocked = await app.inject({
      method: 'POST',
      url: '/v1/reality/browser/browse',
      payload: { url: 'https://example.com/' },
    });
    assert.equal(browserBlocked.statusCode, 403);
    assert.equal(browserBlocked.json().error, 'SANCTUARY_NO_EGRESS_BLOCK');
    assert.equal(browserBlocked.json().sanctuaryBlocked, true);
    assert.equal(browserFetchCalls, 0);

    // 4. Local loopback ecosystem browse remains allowed under Sanctuary.
    const loopbackBrowse = await app.inject({
      method: 'POST',
      url: '/v1/reality/browser/browse',
      payload: { url: 'http://127.0.0.1:5000/health' },
    });
    assert.equal(loopbackBrowse.statusCode, 200);
    assert.equal(browserFetchCalls, 1);

    // 5. External LLM egress via /api/execute is blocked cleanly.
    process.env.OMEGA_LLM_BASE_URL = 'https://api.openai.com/v1';
    delete process.env.OMEGA_LLM_PROVIDER;
    const llmBlocked = await app.inject({
      method: 'POST',
      url: '/api/execute',
      payload: { intent: 'Test Sanctuary external model block', useExternalModel: true },
    });
    assert.equal(llmBlocked.statusCode, 200);
    assert.equal(llmBlocked.json().status, 'NOT_EXECUTED');
    assert.equal(llmBlocked.json().model_error, 'SANCTUARY_NO_EGRESS_BLOCK');
    assert.equal(llmBlocked.json().sanctuaryBlocked, true);

    const auditSummary = await app.inject({ method: 'GET', url: '/v1/house/ete/sanctuary' });
    assert.equal(auditSummary.statusCode, 200);
    assert.equal(auditSummary.json().sanctuary.blockedAttemptsCount, 4);

    const enforcedAsync = await app.inject({ method: 'GET', url: '/v1/house/async' });
    assert.equal(enforcedAsync.statusCode, 200);
    assert.equal(enforcedAsync.json().concurrentTasks, 5);
    assert.equal(enforcedAsync.json().eteHouse.sanctuaryRuntime.enforcement, 'NO_EGRESS_ENFORCED');
    assert.equal(enforcedAsync.json().eteHouse.sanctuaryRuntime.blockedAttemptsCount, 4);

    // Narrow visible auditable emergency exception permits ONLY example.com on reality-browser-public-web.
    const emergencySet = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/sanctuary',
      payload: {
        enabled: true,
        actorId: 'human-root',
        reason: 'Narrow public notice exception',
        emergencyException: {
          configured: true,
          visible: true,
          narrow: true,
          auditable: true,
          allowedRoutes: ['reality-browser-public-web'],
          allowedHosts: ['example.com'],
          reason: 'Inspect municipal storm advisory once',
        },
      },
    });
    assert.equal(emergencySet.statusCode, 200);
    assert.equal(emergencySet.json().sanctuary.emergencyExceptionActive, true);

    const allowedHostBrowse = await app.inject({
      method: 'POST',
      url: '/v1/reality/browser/browse',
      payload: { url: 'https://example.com/' },
    });
    assert.equal(allowedHostBrowse.statusCode, 200);
    assert.equal(browserFetchCalls, 2);

    const unallowedHostBrowse = await app.inject({
      method: 'POST',
      url: '/v1/reality/browser/browse',
      payload: { url: 'https://other.example.org/' },
    });
    assert.equal(unallowedHostBrowse.statusCode, 403);
    assert.equal(unallowedHostBrowse.json().error, 'SANCTUARY_NO_EGRESS_BLOCK');

    await app.close();
    app = makeTestApp();
    await app.ready();

    const persisted = await app.inject({ method: 'GET', url: '/v1/house/ete/sanctuary' });
    assert.equal(persisted.statusCode, 200);
    assert.equal(persisted.json().sanctuary.enabled, true);
    assert.equal(persisted.json().sanctuary.enforcement, 'NO_EGRESS_ENFORCED');
    assert.equal(persisted.json().sanctuary.emergencyExceptionActive, true);
    assert.ok(persisted.json().recentAudit.some((e: any) => e.action === 'EMERGENCY_EGRESS_ALLOWED'));
  } finally {
    if (prevBaseUrl === undefined) delete process.env.OMEGA_LLM_BASE_URL;
    else process.env.OMEGA_LLM_BASE_URL = prevBaseUrl;
    if (prevProvider === undefined) delete process.env.OMEGA_LLM_PROVIDER;
    else process.env.OMEGA_LLM_PROVIDER = prevProvider;
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('ETE Slice 4 read-only resource visibility enforces named sources, freshness, uncertainty, conflict divergence, erasure, and SOUL preflight integration', async () => {
  const medicalRefused = evaluateEteResourceVisibility({
    organId: 'vitality',
    resourceKey: 'sleep-rest',
    sourceId: 'sleep-journal',
    value: '7.5h',
    observedAt: '2026-12-26T08:00:00.000Z',
    nowIso: '2026-12-26T08:05:00.000Z',
    medicalDiagnosisClaim: true,
    consent: { optIn: true, participantId: 'adult-1', scope: 'vitality-log' },
  });
  assert.equal(medicalRefused.status, 'NOT_EXECUTED');
  assert.equal(medicalRefused.reason, 'MEDICAL_DIAGNOSIS_PROHIBITED');
  assert.equal(medicalRefused.physicalControl, 'NOT_EXECUTED');

  const staleEval = evaluateEteResourceVisibility({
    organId: 'flow',
    resourceKey: 'cistern-level',
    sourceId: 'manual-gauge',
    value: '420',
    unit: 'L',
    uncertainty: '±5L',
    observedAt: '2026-12-26T06:00:00.000Z',
    nowIso: '2026-12-26T08:30:00.000Z',
    maxAgeSeconds: 1800,
    consent: { optIn: true, participantId: 'adult-1', scope: 'water-log' },
  });
  assert.equal(staleEval.status, 'STALE');
  assert.equal(staleEval.freshnessStatus, 'STALE');

  const unknownEval = evaluateEteResourceVisibility({
    organId: 'flow',
    resourceKey: 'solar-battery',
    consent: { optIn: true, participantId: 'adult-1', scope: 'energy-log' },
  });
  assert.equal(unknownEval.status, 'UNKNOWN');
  assert.equal(unknownEval.freshnessStatus, 'UNKNOWN');

  assert.equal(DIMENSIONS_14D.length, 14);
  assert.equal(evaluateHarmonicPreflight({
    actionId: 'check-1',
    humanAuthorityVerified: true,
    humanConsentVerified: true,
    bodyEvidenceObserved: true,
    spiritEvidenceObserved: true,
    soulEvidenceObserved: true,
    presenceImpact: 0.9,
    mentalWellbeingImpact: 0.9,
    culturalVitalityImpact: 0.9,
    harmRisk: 0.05,
  }).status, 'ALLOW');
  assert.equal(soulHarmonicGate({
    actionId: 'check-harm',
    humanAuthorityVerified: true,
    humanConsentVerified: true,
    bodyEvidenceObserved: true,
    spiritEvidenceObserved: true,
    soulEvidenceObserved: true,
    presenceImpact: 0.9,
    mentalWellbeingImpact: 0.9,
    culturalVitalityImpact: 0.9,
    harmRisk: 0.9,
  }).status, 'DIVERGENT');
  const outbox = new ConsentGateOutbox();
  const outboxQueued = outbox.enqueue({
    id: 'flow-surplus-1',
    payloadCiphertext: 'cipher-surplus-1',
    consentVerified: true,
    soulEvidenceVerified: true,
  });
  assert.equal(outboxQueued.status, 'QUEUED');
  assert.equal(outboxQueued.transport, 'NONE');
  assert.equal(outbox.send('flow-surplus-1')?.status, 'NOT_EXECUTED');
  const localHouseStore = new EteHouseStore(':memory:');
  assert.equal(localHouseStore.putFlowState({ houseId: 'ete-001', consentId: 'c1', ciphertext: 'enc' }).ciphertext, 'enc');

  const dir = mkdtempSync(join(tmpdir(), 'omega-ete-slice4-'));
  const dbPath = join(dir, 'slice4-house.db');
  let app = createApp(dbPath, false, {
    allowUnsignedCycle: true,
    presenceOptions: {
      probeUrl: async () => true,
      companionFetch: async () =>
        new Response(
          JSON.stringify({ status: 'VERIFIED', size: 4, invariants: { checksum: 1536 }, sha256: 'e'.repeat(64) }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
    },
  });

  try {
    await app.ready();

    const consentRes = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/consents',
      payload: {
        participantId: 'adult-flow-1',
        role: 'adult',
        scope: 'household-water-rest',
        organIds: ['flow'],
        optIn: true,
        nowIso: '2026-12-26T08:00:00.000Z',
        expiresAt: '2027-01-25T08:00:00.000Z',
      },
    });
    assert.equal(consentRes.statusCode, 201);
    const consentId = consentRes.json().consent.id;

    // Organ outside consent scope (vitality) is rejected fail-closed.
    const organMismatch = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/resources/observe',
      payload: {
        consentId,
        actorId: 'adult-flow-1',
        organId: 'vitality',
        resourceKey: 'sleep-rhythm',
        sourceId: 'manual-journal',
        value: '8h',
        observedAt: '2026-12-26T08:00:00.000Z',
        nowIso: '2026-12-26T08:05:00.000Z',
      },
    });
    assert.equal(organMismatch.statusCode, 403);
    assert.equal(organMismatch.json().error, 'CONSENT_ORGAN_SCOPE_MISMATCH');

    // Fresh observation from named authorized source is persisted read-only.
    const obsFresh = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/resources/observe',
      payload: {
        consentId,
        actorId: 'adult-flow-1',
        organId: 'flow',
        resourceKey: 'cistern-water',
        sourceId: 'manual-dipstick-1',
        sourceKind: 'manual-gauge',
        value: '650',
        unit: 'L',
        uncertainty: '±10L',
        maxAgeSeconds: 3600,
        observedAt: '2026-12-26T08:00:00.000Z',
        nowIso: '2026-12-26T08:05:00.000Z',
      },
    });
    assert.equal(obsFresh.statusCode, 201);
    assert.equal(obsFresh.json().readOnly, true);
    assert.equal(obsFresh.json().physicalControl, 'NOT_EXECUTED');
    assert.equal(obsFresh.json().execution, 'NOT_EXECUTED');
    assert.equal(obsFresh.json().resource.status, 'OBSERVED');
    assert.equal(obsFresh.json().resource.freshnessStatus, 'FRESH');

    // Conflicting reading within window stays DIVERGENT rather than overwriting cleanly.
    const obsDivergent = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/resources/observe',
      payload: {
        consentId,
        actorId: 'adult-flow-1',
        organId: 'flow',
        resourceKey: 'cistern-water',
        sourceId: 'secondary-meter',
        value: '120',
        unit: 'L',
        uncertainty: '±15L',
        maxAgeSeconds: 3600,
        observedAt: '2026-12-26T08:04:00.000Z',
        nowIso: '2026-12-26T08:06:00.000Z',
      },
    });
    assert.equal(obsDivergent.statusCode, 201);
    assert.equal(obsDivergent.json().resource.status, 'DIVERGENT');

    // Wrong actor cannot read participant-scoped resources.
    const wrongActorList = await app.inject({
      method: 'GET',
      url: `/v1/house/ete/resources?consentId=${encodeURIComponent(consentId)}&actorId=other-adult`,
    });
    assert.equal(wrongActorList.statusCode, 403);
    assert.equal(wrongActorList.json().error, 'CONSENT_ACTOR_UNAUTHORIZED');

    // Authorized read preserves fresh + divergent records and transitions older observations to STALE when queried later.
    const listLater = await app.inject({
      method: 'GET',
      url: `/v1/house/ete/resources?consentId=${encodeURIComponent(consentId)}&actorId=adult-flow-1&nowIso=2026-12-26T10:30:00.000Z`,
    });
    assert.equal(listLater.statusCode, 200);
    assert.equal(listLater.json().count, 2);
    assert.ok(listLater.json().resources.some((r: any) => r.status === 'DIVERGENT'));
    assert.ok(listLater.json().resources.some((r: any) => r.status === 'STALE' && r.freshnessStatus === 'STALE'));

    const summaryRes = await app.inject({ method: 'GET', url: '/v1/house/ete/resources/summary' });
    assert.equal(summaryRes.statusCode, 200);
    assert.equal(summaryRes.json().readOnly, true);
    assert.equal(summaryRes.json().physicalControl, 'NOT_EXECUTED');
    assert.equal(summaryRes.json().resourceVisibility.divergent, 1);

    const houseEte = await app.inject({ method: 'GET', url: '/v1/house/ete' });
    assert.equal(houseEte.statusCode, 200);
    assert.equal(houseEte.json().mode, 'ETE_GENERATIONAL_HOUSE_SLICE_7');
    assert.ok(houseEte.json().resourceVisibility.total >= 2);

    const houseAsync = await app.inject({ method: 'GET', url: '/v1/house/async' });
    assert.equal(houseAsync.statusCode, 200);
    assert.equal(houseAsync.json().concurrentTasks, 5);
    assert.equal(houseAsync.json().tasks.length, 5);
    assert.equal(houseAsync.json().eteHouse.mode, 'ETE_GENERATIONAL_HOUSE_SLICE_7');

    // D13 SOUL preflight accepts consentId backed by active EteConsentStore and returns NOT_EXECUTED without executing.
    const soulOk = await app.inject({
      method: 'POST',
      url: '/v1/house/soul/preflight',
      payload: {
        actionId: 'neighborhood-water-share-check',
        consentId,
        humanAuthorityVerified: true,
        bodyEvidenceObserved: true,
        spiritEvidenceObserved: true,
        soulEvidenceObserved: true,
        presenceImpact: 0.9,
        mentalWellbeingImpact: 0.9,
        culturalVitalityImpact: 0.9,
        harmRisk: 0.05,
      },
    });
    assert.equal(soulOk.statusCode, 200);
    assert.equal(soulOk.json().status, 'UNKNOWN');
    assert.deepEqual(soulOk.json().reasons, ['CALLER_DECLARED_NOT_SOUL_EVIDENCE']);
    assert.equal(soulOk.json().execution, 'NOT_EXECUTED');

    // Deleting consent erases linked resource observations and blocks both resources & SOUL preflight.
    const deleteRes = await app.inject({
      method: 'POST',
      url: `/v1/house/ete/consents/${encodeURIComponent(consentId)}/delete`,
      payload: { actorId: 'adult-flow-1', reason: 'Remove household telemetry' },
    });
    assert.equal(deleteRes.statusCode, 200);

    const soulAfterDelete = await app.inject({
      method: 'POST',
      url: '/v1/house/soul/preflight',
      payload: {
        actionId: 'neighborhood-water-share-check',
        consentId,
        humanAuthorityVerified: true,
        bodyEvidenceObserved: true,
        spiritEvidenceObserved: true,
        soulEvidenceObserved: true,
        presenceImpact: 0.9,
        mentalWellbeingImpact: 0.9,
        culturalVitalityImpact: 0.9,
        harmRisk: 0.05,
      },
    });
    assert.equal(soulAfterDelete.statusCode, 200);
    assert.equal(soulAfterDelete.json().status, 'NOT_EXECUTED');

    await app.close();
    app = createApp(dbPath, false, { allowUnsignedCycle: true });
    await app.ready();

    const afterRestartSummary = await app.inject({ method: 'GET', url: '/v1/house/ete/resources/summary' });
    assert.equal(afterRestartSummary.statusCode, 200);
    assert.equal(afterRestartSummary.json().resourceVisibility.total, 0);
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('ETE Slice 5 human-approved actions enforce safety bounds, override, safe-failure, recovery, audit, and NOT_EXECUTED hardware boundary', async () => {
  // Pure contract evaluator checks
  const originBlocked = evaluateEteActionSafety({
    organId: 'origin',
    deviceId: 'odeli-vault',
    capability: 'unlock',
    requestedScope: 'origin:unlock',
    hazardClass: 'high',
    proposedMagnitude: 1,
    minMagnitude: 0,
    maxMagnitude: 1,
    safeFailureBehavior: 'keep-sealed',
    recoveryPath: 'human-inspect',
    telemetryFreshnessStatus: 'FRESH',
    telemetryStatus: 'OBSERVED',
    consent: { optIn: true, participantId: 'ada-1', scope: 'origin:unlock' },
  });
  assert.equal(originBlocked.admitted, false);
  assert.equal(originBlocked.reason, 'ACTION_ORGAN_INVALID');

  const hazardBlocked = evaluateEteActionSafety({
    organId: 'flow',
    deviceId: 'cistern-intake-valve',
    capability: 'set-flow-rate',
    requestedScope: 'flow:cistern:adjust',
    hazardClass: 'moderate',
    proposedMagnitude: 95,
    minMagnitude: 0,
    maxMagnitude: 40,
    safeFailureBehavior: 'close-intake-valve',
    recoveryPath: 'manual-gauge-check',
    telemetryFreshnessStatus: 'FRESH',
    telemetryStatus: 'OBSERVED',
    consent: { optIn: true, participantId: 'ada-1', scope: 'flow:cistern' },
  });
  assert.equal(hazardBlocked.admitted, false);
  assert.equal(hazardBlocked.status, 'DIVERGENT');
  assert.equal(hazardBlocked.reason, 'HAZARD_LIMIT_EXCEEDED');

  const dir = mkdtempSync(join(tmpdir(), 'omega-ete-slice5-'));
  const dbPath = join(dir, 'ete-slice5.db');
  let faultNextRun = false;
  const eteActionExecutor = async ({ action }: { action: { id: string } }) => {
    if (faultNextRun) {
      return { ok: false, outcome: 'SIMULATED_PRESSURE_SPIKE', detail: `Fault injected on ${action.id}` };
    }
    return { ok: true, outcome: 'DRY_RUN_BOUNDED_OK', detail: `Simulated dry-run passed on ${action.id}` };
  };

  let app = createApp(dbPath, false, { allowUnsignedCycle: true, eteActionExecutor });
  await app.ready();

  try {
    // 1. Grant scoped adult consent (flow + vitality organs, scoped to house:flow)
    const consentRes = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/consents',
      payload: {
        participantId: 'adult-action-1',
        actingParticipantId: 'adult-action-1',
        role: 'adult',
        scope: 'house:flow',
        organIds: ['flow', 'vitality'],
        optIn: true,
        nowIso: '2026-12-26T14:00:00.000Z',
      },
    });
    assert.equal(consentRes.statusCode, 201);
    const consentId = consentRes.json().consent.id as string;

    // 2. Without current FRESH telemetry, high-impact action proposal fails closed (UNKNOWN / 503)
    const missingTelemetry = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/actions',
      payload: {
        consentId,
        actorId: 'adult-action-1',
        proposerId: 'flow-planner-worker',
        organId: 'flow',
        deviceId: 'cistern-intake-valve',
        capability: 'set-flow-rate',
        requestedScope: 'house:flow:valve',
        hazardClass: 'moderate',
        proposedMagnitude: 20,
        minMagnitude: 0,
        maxMagnitude: 40,
        safeFailureBehavior: 'close-intake-valve',
        recoveryPath: 'verify-gauge-pressure',
        nowIso: '2026-12-26T14:01:00.000Z',
      },
    });
    assert.equal(missingTelemetry.statusCode, 503);
    assert.equal(missingTelemetry.json().error, 'CURRENT_TELEMETRY_REQUIRED');
    assert.equal(missingTelemetry.json().physicalControl, 'NOT_EXECUTED');

    // 3. Record FRESH authorized Slice 4 flow observation
    const obsFresh = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/resources/observe',
      payload: {
        consentId,
        actorId: 'adult-action-1',
        organId: 'flow',
        resourceKey: 'cistern.reserve.liters',
        sourceId: 'local-ultrasonic-level-1',
        value: '410',
        unit: 'L',
        uncertainty: '+/-3L',
        maxAgeSeconds: 600,
        observedAt: '2026-12-26T14:01:00.000Z',
        nowIso: '2026-12-26T14:01:30.000Z',
      },
    });
    assert.equal(obsFresh.statusCode, 201);
    const resourceId = obsFresh.json().resource.id as string;

    // 4. Reject preApprovedClaim, wildcard scope, harmful D13 SOUL impact, and hazard overflow
    const selfApprovedProposal = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/actions',
      payload: {
        consentId,
        actorId: 'adult-action-1',
        organId: 'flow',
        resourceId,
        deviceId: 'cistern-intake-valve',
        capability: 'set-flow-rate',
        requestedScope: 'house:flow:valve',
        hazardClass: 'low',
        proposedMagnitude: 10,
        minMagnitude: 0,
        maxMagnitude: 40,
        safeFailureBehavior: 'close-intake-valve',
        recoveryPath: 'verify-gauge-pressure',
        preApprovedClaim: true,
        nowIso: '2026-12-26T14:02:00.000Z',
      },
    });
    assert.equal(selfApprovedProposal.statusCode, 403);
    assert.equal(selfApprovedProposal.json().error, 'SELF_APPROVAL_PROHIBITED');

    const soulHarmBlocked = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/actions',
      payload: {
        consentId,
        actorId: 'adult-action-1',
        proposerId: 'flow-planner-worker',
        organId: 'flow',
        resourceId,
        deviceId: 'cistern-intake-valve',
        capability: 'set-flow-rate',
        requestedScope: 'house:flow:valve',
        hazardClass: 'moderate',
        proposedMagnitude: 15,
        minMagnitude: 0,
        maxMagnitude: 40,
        safeFailureBehavior: 'close-intake-valve',
        recoveryPath: 'verify-gauge-pressure',
        humanAuthorityVerified: true,
        presenceImpact: 0.9,
        mentalWellbeingImpact: 0.9,
        culturalVitalityImpact: 0.9,
        harmRisk: 0.45,
        nowIso: '2026-12-26T14:02:00.000Z',
      },
    });
    assert.equal(soulHarmBlocked.statusCode, 422);
    assert.equal(soulHarmBlocked.json().error, 'SOUL_HARMONIC_BLOCKED');

    // 5. Valid dry-run proposal enters PROPOSED (cannot run until separate human approves)
    const proposeRes = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/actions',
      payload: {
        consentId,
        actorId: 'adult-action-1',
        proposerId: 'flow-planner-worker',
        organId: 'flow',
        resourceId,
        deviceId: 'cistern-intake-valve',
        capability: 'set-flow-rate',
        requestedScope: 'house:flow:valve',
        hazardClass: 'moderate',
        proposedMagnitude: 20,
        minMagnitude: 0,
        maxMagnitude: 40,
        safeFailureBehavior: 'close-intake-valve',
        recoveryPath: 'verify-gauge-pressure',
        executionMode: 'dry-run',
        humanAuthorityVerified: true,
        spiritEvidenceObserved: true,
        soulEvidenceObserved: true,
        presenceImpact: 0.9,
        mentalWellbeingImpact: 0.9,
        culturalVitalityImpact: 0.9,
        harmRisk: 0.02,
        nowIso: '2026-12-26T14:02:00.000Z',
      },
    });
    assert.equal(proposeRes.statusCode, 201);
    const actionId = proposeRes.json().action.id as string;
    assert.equal(proposeRes.json().status, 'PROPOSED');
    assert.equal(proposeRes.json().physicalControl, 'NOT_EXECUTED');
    assert.equal(proposeRes.json().action.soulPreflightStatus, 'UNKNOWN');

    // Unapproved run fails closed
    const runUnapproved = await app.inject({
      method: 'POST',
      url: `/v1/house/ete/actions/${encodeURIComponent(actionId)}/run`,
      payload: { actorId: 'adult-action-1', nowIso: '2026-12-26T14:02:10.000Z' },
    });
    assert.equal(runUnapproved.statusCode, 403);
    assert.equal(runUnapproved.json().error, 'HUMAN_APPROVAL_REQUIRED');

    // Proposer cannot self-approve
    const selfApprove = await app.inject({
      method: 'POST',
      url: `/v1/house/ete/actions/${encodeURIComponent(actionId)}/approve`,
      payload: { actorId: 'flow-planner-worker', nowIso: '2026-12-26T14:02:15.000Z' },
    });
    assert.equal(selfApprove.statusCode, 403);

    // Explicit human approval succeeds
    const approveRes = await app.inject({
      method: 'POST',
      url: `/v1/house/ete/actions/${encodeURIComponent(actionId)}/approve`,
      payload: { actorId: 'adult-action-1', note: 'Verified cistern fill tolerance', nowIso: '2026-12-26T14:02:20.000Z' },
    });
    assert.equal(approveRes.statusCode, 200);
    assert.equal(approveRes.json().status, 'APPROVED');

    // 6. Dry-run fault triggers SAFE_FAILED -> blocks re-run -> requires explicit recovery -> transitions to RECOVERED
    faultNextRun = true;
    const faultRun = await app.inject({
      method: 'POST',
      url: `/v1/house/ete/actions/${encodeURIComponent(actionId)}/run`,
      payload: { actorId: 'adult-action-1', nowIso: '2026-12-26T14:02:30.000Z' },
    });
    assert.equal(faultRun.statusCode, 200);
    assert.equal(faultRun.json().status, 'SAFE_FAILED');
    assert.equal(faultRun.json().safeFailureApplied, true);
    assert.equal(faultRun.json().physicalControl, 'NOT_EXECUTED');
    assert.match(faultRun.json().action.runDetail, /close-intake-valve/);

    const missingRecoveryNote = await app.inject({
      method: 'POST',
      url: `/v1/house/ete/actions/${encodeURIComponent(actionId)}/recover`,
      payload: { actorId: 'adult-action-1', nowIso: '2026-12-26T14:02:40.000Z' },
    });
    assert.equal(missingRecoveryNote.statusCode, 400);
    assert.equal(missingRecoveryNote.json().error, 'RECOVERY_VERIFICATION_REQUIRED');

    const recoverRes = await app.inject({
      method: 'POST',
      url: `/v1/house/ete/actions/${encodeURIComponent(actionId)}/recover`,
      payload: {
        actorId: 'adult-action-1',
        resourceId,
        recoveryNote: 'Confirmed intake valve seated and line pressure normal',
        nowIso: '2026-12-26T14:02:50.000Z',
      },
    });
    assert.equal(recoverRes.statusCode, 200);
    assert.equal(recoverRes.json().status, 'RECOVERED');
    assert.deepEqual(
      recoverRes.json().audit.map((a: { eventType: string }) => a.eventType),
      ['PROPOSED', 'APPROVED', 'SAFE_FAILED', 'RECOVERED'],
    );

    // 7. Manual override halts an APPROVED action, and physical mode always fails closed with NOT_EXECUTED
    faultNextRun = false;
    const secondProposal = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/actions',
      payload: {
        consentId,
        actorId: 'adult-action-1',
        proposerId: 'flow-planner-worker',
        organId: 'flow',
        resourceId,
        deviceId: 'cistern-intake-valve',
        capability: 'set-flow-rate',
        requestedScope: 'house:flow:valve',
        hazardClass: 'moderate',
        proposedMagnitude: 25,
        minMagnitude: 0,
        maxMagnitude: 40,
        safeFailureBehavior: 'close-intake-valve',
        recoveryPath: 'verify-gauge-pressure',
        executionMode: 'physical',
        nowIso: '2026-12-26T14:03:00.000Z',
      },
    });
    assert.equal(secondProposal.statusCode, 201);
    const physActionId = secondProposal.json().action.id as string;

    await app.inject({
      method: 'POST',
      url: `/v1/house/ete/actions/${encodeURIComponent(physActionId)}/approve`,
      payload: { actorId: 'adult-action-1', nowIso: '2026-12-26T14:03:05.000Z' },
    });

    const physicalBlocked = await app.inject({
      method: 'POST',
      url: `/v1/house/ete/actions/${encodeURIComponent(physActionId)}/run`,
      payload: { actorId: 'adult-action-1', nowIso: '2026-12-26T14:03:10.000Z' },
    });
    assert.equal(physicalBlocked.statusCode, 501);
    assert.equal(physicalBlocked.json().error, 'PHYSICAL_DRIVER_NOT_ATTACHED');
    assert.equal(physicalBlocked.json().physicalControl, 'NOT_EXECUTED');

    // Manual override halts a third approved dry-run action before execution
    const thirdProposal = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/actions',
      payload: {
        consentId,
        actorId: 'adult-action-1',
        proposerId: 'flow-planner-worker',
        organId: 'flow',
        resourceId,
        deviceId: 'cistern-intake-valve',
        capability: 'dry-run-check',
        requestedScope: 'house:flow:valve',
        hazardClass: 'low',
        proposedMagnitude: 5,
        minMagnitude: 0,
        maxMagnitude: 40,
        safeFailureBehavior: 'close-intake-valve',
        recoveryPath: 'verify-gauge-pressure',
        executionMode: 'dry-run',
        nowIso: '2026-12-26T14:03:15.000Z',
      },
    });
    const thirdId = thirdProposal.json().action.id as string;
    const overrideRes = await app.inject({
      method: 'POST',
      url: `/v1/house/ete/actions/${encodeURIComponent(thirdId)}/override`,
      payload: { actorId: 'adult-action-1', reason: 'Manual household quiet-hours stop', nowIso: '2026-12-26T14:03:20.000Z' },
    });
    assert.equal(overrideRes.statusCode, 200);
    assert.equal(overrideRes.json().status, 'OVERRIDDEN');

    const runOverridden = await app.inject({
      method: 'POST',
      url: `/v1/house/ete/actions/${encodeURIComponent(thirdId)}/run`,
      payload: { actorId: 'adult-action-1', nowIso: '2026-12-26T14:03:25.000Z' },
    });
    assert.equal(runOverridden.statusCode, 409);
    assert.equal(runOverridden.json().error, 'ACTION_OVERRIDDEN');

    // 8. Non-PII summary & GET /v1/house/ete / async fold report Slice 5 cleanly
    const actionsSummary = await app.inject({ method: 'GET', url: '/v1/house/ete/actions/summary' });
    assert.equal(actionsSummary.statusCode, 200);
    assert.equal(actionsSummary.json().actionGovernance.recovered, 1);
    assert.equal(actionsSummary.json().actionGovernance.overridden, 1);
    assert.equal(actionsSummary.json().actionGovernance.notExecuted, 1);
    assert.equal(actionsSummary.json().physicalControl, 'NOT_EXECUTED');

    const eteAfter = await app.inject({ method: 'GET', url: '/v1/house/ete' });
    assert.equal(eteAfter.statusCode, 200);
    assert.equal(eteAfter.json().mode, 'ETE_GENERATIONAL_HOUSE_SLICE_7');
    assert.equal(eteAfter.json().actionGovernance.total, 3);
    assert.equal(eteAfter.json().physicalControl, 'NOT_EXECUTED');

    // 9. Restart persistence preserves action governance records & audit log
    await app.close();
    app = createApp(dbPath, false, { allowUnsignedCycle: true, eteActionExecutor });
    await app.ready();

    const getAfterRestart = await app.inject({
      method: 'GET',
      url: `/v1/house/ete/actions/${encodeURIComponent(actionId)}?actorId=adult-action-1`,
    });
    assert.equal(getAfterRestart.statusCode, 200);
    assert.equal(getAfterRestart.json().action.lifecycleStatus, 'RECOVERED');
    assert.equal(getAfterRestart.json().audit.length, 4);

    // 10. Deleting consent erases linked action details and excludes deleted entries from summary
    const delConsent = await app.inject({
      method: 'POST',
      url: `/v1/house/ete/consents/${encodeURIComponent(consentId)}/delete`,
      payload: { actorId: 'adult-action-1', reason: 'Participant data erasure' },
    });
    assert.equal(delConsent.statusCode, 200);

    const getAfterDelete = await app.inject({
      method: 'GET',
      url: `/v1/house/ete/actions/${encodeURIComponent(actionId)}?actorId=adult-action-1`,
    });
    assert.equal(getAfterDelete.statusCode, 403);
    assert.equal(getAfterDelete.json().error, 'CONSENT_DELETED');

    const summaryAfterDelete = await app.inject({ method: 'GET', url: '/v1/house/ete/actions/summary' });
    assert.equal(summaryAfterDelete.statusCode, 200);
    assert.equal(summaryAfterDelete.json().actionGovernance.total, 0);
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('ETE Slice 6 generational memory enforces privacy lifecycle controls, attribution, correction, withdrawal, export, erasure, and non-truth epistemic bounds', async () => {
  const claimFactRejected = evaluateEteGenerationalMemory({
    organId: 'resonance',
    kind: 'oral-history',
    claimType: 'CONTRIBUTOR_STORY',
    contributorId: 'elder-etete-1',
    title: 'Founding river proverb',
    contentText: 'Remembered proverb spoken at Jakpa.',
    contextNote: 'Recorded by elder after supper',
    privacyLifecyclePassed: true,
    claimVerifiedFact: true,
    consent: { optIn: true, participantId: 'elder-etete-1', contributorAttributed: true, scope: 'house:resonance' },
  });
  assert.equal(claimFactRejected.admitted, false);
  assert.equal(claimFactRejected.status, 'DIVERGENT');
  assert.equal(claimFactRejected.reason, 'MEMORY_NOT_VERIFIED_FACT');
  assert.equal(claimFactRejected.verifiedFact, false);

  const genealogyBlocked = evaluateEteGenerationalMemory({
    organId: 'resonance',
    kind: 'family-story',
    contributorId: 'elder-etete-1',
    title: 'Scraped lineage claim',
    contentText: 'Inferred tree.',
    contextNote: 'Automated pass',
    privacyLifecyclePassed: true,
    genealogyScraping: true,
    consent: { optIn: true, participantId: 'elder-etete-1', contributorAttributed: true, scope: 'house:resonance' },
  });
  assert.equal(genealogyBlocked.admitted, false);
  assert.equal(genealogyBlocked.reason, 'GENEALOGY_SCRAPING_PROHIBITED');

  const dir = mkdtempSync(join(tmpdir(), 'omega-ete-slice6-'));
  const dbPath = join(dir, 'ete-slice6.db');
  let app = createApp(dbPath, false, { allowUnsignedCycle: true });
  await app.ready();

  try {
    // 1. Consent without contributor attribution fails privacy lifecycle check
    const unattributedConsent = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/consents',
      payload: {
        participantId: 'adult-anon-1',
        actingParticipantId: 'adult-anon-1',
        role: 'adult',
        scope: 'house:resonance',
        organIds: ['resonance'],
        optIn: true,
        contributorAttributed: false,
        nowIso: '2026-12-26T14:25:00.000Z',
      },
    });
    assert.equal(unattributedConsent.statusCode, 201);
    const blockedCreate = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/memories',
      payload: {
        consentId: unattributedConsent.json().consent.id,
        actorId: 'adult-anon-1',
        organId: 'resonance',
        kind: 'oral-history',
        title: 'Anonymous story',
        contentText: 'Should be rejected without attribution consent.',
        contextNote: 'Test attribution gate',
        nowIso: '2026-12-26T14:25:10.000Z',
      },
    });
    assert.equal(blockedCreate.statusCode, 403);
    assert.equal(blockedCreate.json().error, 'CONTRIBUTOR_ATTRIBUTION_REQUIRED');

    // 2. Grant attributed opt-in elder consent for resonance + delta
    const elderConsent = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/consents',
      payload: {
        participantId: 'elder-etete-1',
        actingParticipantId: 'elder-etete-1',
        role: 'elder',
        scope: 'house:resonance house:delta',
        organIds: ['resonance', 'delta'],
        optIn: true,
        contributorAttributed: true,
        nowIso: '2026-12-26T14:26:00.000Z',
      },
    });
    assert.equal(elderConsent.statusCode, 201);
    const consentId = elderConsent.json().consent.id as string;

    // 3. Reject verified-truth promotion and inference flags
    const factClaimRes = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/memories',
      payload: {
        consentId,
        actorId: 'elder-etete-1',
        organId: 'resonance',
        kind: 'proverb',
        title: 'Benin River Proverb',
        contentText: 'Water remembers its bend.',
        contextNote: 'Spoken at dusk near Jakpa landing',
        claimVerifiedFact: true,
        nowIso: '2026-12-26T14:26:10.000Z',
      },
    });
    assert.equal(factClaimRes.statusCode, 422);
    assert.equal(factClaimRes.json().error, 'MEMORY_NOT_VERIFIED_FACT');

    // 4. Create attributed oral-history memory (SUPPORTED, verifiedFact=false, privacyLifecycle passed)
    const createRes = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/memories',
      payload: {
        consentId,
        actorId: 'elder-etete-1',
        organId: 'resonance',
        kind: 'oral-history',
        claimType: 'CONTRIBUTOR_STORY',
        title: 'Jakpa Canoe Landing Evening Song',
        contentText: 'Told by elder-etete-1 about repairing cedar canoes before wet season.',
        contextNote: 'Shared aloud with evening lamp at ETETE Sanctuary',
        requestedScope: 'house:resonance:stories',
        nowIso: '2026-12-26T14:26:20.000Z',
      },
    });
    assert.equal(createRes.statusCode, 201);
    const memoryId = createRes.json().memory.id as string;
    assert.equal(createRes.json().status, 'SUPPORTED');
    assert.equal(createRes.json().epistemicStatus, 'CONTRIBUTOR_ATTRIBUTED_UNVERIFIED');
    assert.equal(createRes.json().verifiedFact, false);
    assert.equal(createRes.json().privacyLifecycle.passed, true);
    assert.equal(createRes.json().physicalControl, 'NOT_EXECUTED');
    assert.equal(createRes.json().ledgerMutation, false);

    // Unauthorized actor cannot list or export
    const wrongActorList = await app.inject({
      method: 'GET',
      url: `/v1/house/ete/memories?consentId=${encodeURIComponent(consentId)}&actorId=other-adult`,
    });
    assert.equal(wrongActorList.statusCode, 403);
    assert.equal(wrongActorList.json().error, 'CONSENT_ACTOR_UNAUTHORIZED');

    // 5. Correct memory with explicit reason -> version 2 + immutable revision trail
    const missingReason = await app.inject({
      method: 'POST',
      url: `/v1/house/ete/memories/${encodeURIComponent(memoryId)}/correct`,
      payload: {
        actorId: 'elder-etete-1',
        contentText: 'Updated note',
        nowIso: '2026-12-26T14:26:25.000Z',
      },
    });
    assert.equal(missingReason.statusCode, 400);
    assert.equal(missingReason.json().error, 'CORRECTION_REASON_REQUIRED');

    const correctRes = await app.inject({
      method: 'POST',
      url: `/v1/house/ete/memories/${encodeURIComponent(memoryId)}/correct`,
      payload: {
        actorId: 'elder-etete-1',
        contentText: 'Told by elder-etete-1 about caulking cedar canoes with palm pitch before rains.',
        reason: 'Clarified traditional palm-pitch caulking detail',
        nowIso: '2026-12-26T14:26:30.000Z',
      },
    });
    assert.equal(correctRes.statusCode, 200);
    assert.equal(correctRes.json().memory.version, 2);
    assert.equal(correctRes.json().epistemicStatus, 'CORRECTED_ATTRIBUTED');
    assert.equal(correctRes.json().verifiedFact, false);
    assert.deepEqual(
      correctRes.json().revisions.map((r: { action: string }) => r.action),
      ['CREATED', 'CORRECTED'],
    );

    // 6. Export portable attributed memory with full revisions
    const exportRes = await app.inject({
      method: 'GET',
      url: `/v1/house/ete/memories/${encodeURIComponent(memoryId)}/export?actorId=elder-etete-1`,
    });
    assert.equal(exportRes.statusCode, 200);
    assert.equal(exportRes.json().export.version, 'ete-memory-export.v1');
    assert.equal(exportRes.json().export.verifiedFact, false);
    assert.equal(exportRes.json().export.revisions.length, 2);

    // 7. Create a second Delta learning lesson + withdraw the first memory
    const secondRes = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/memories',
      payload: {
        consentId,
        actorId: 'elder-etete-1',
        organId: 'delta',
        kind: 'lesson',
        claimType: 'LEARNING_REFLECTION',
        title: 'First tide chart reading lesson',
        contentText: 'Children traced low and high water marks at dawn.',
        contextNote: 'Voluntary morning learning reflection',
        nowIso: '2026-12-26T14:26:40.000Z',
      },
    });
    assert.equal(secondRes.statusCode, 201);
    const secondId = secondRes.json().memory.id as string;

    const withdrawRes = await app.inject({
      method: 'POST',
      url: `/v1/house/ete/memories/${encodeURIComponent(memoryId)}/withdraw`,
      payload: { actorId: 'elder-etete-1', reason: 'Keep family version private offline', nowIso: '2026-12-26T14:26:50.000Z' },
    });
    assert.equal(withdrawRes.statusCode, 200);
    assert.equal(withdrawRes.json().memory.lifecycleStatus, 'WITHDRAWN');

    const correctAfterWithdraw = await app.inject({
      method: 'POST',
      url: `/v1/house/ete/memories/${encodeURIComponent(memoryId)}/correct`,
      payload: { actorId: 'elder-etete-1', contentText: 'Should fail', reason: 'Post-withdraw', nowIso: '2026-12-26T14:26:55.000Z' },
    });
    assert.equal(correctAfterWithdraw.statusCode, 409);
    assert.equal(correctAfterWithdraw.json().error, 'MEMORY_WITHDRAWN');

    // Active listing excludes withdrawn memory and keeps only second memory
    const activeList = await app.inject({
      method: 'GET',
      url: `/v1/house/ete/memories?consentId=${encodeURIComponent(consentId)}&actorId=elder-etete-1`,
    });
    assert.equal(activeList.statusCode, 200);
    assert.equal(activeList.json().count, 1);
    assert.equal(activeList.json().memories[0].id, secondId);

    // 8. House fold & summary reflect Slice 6 cleanly with verifiedFactsClaimed = 0
    const memSummary = await app.inject({ method: 'GET', url: '/v1/house/ete/memories/summary' });
    assert.equal(memSummary.statusCode, 200);
    assert.equal(memSummary.json().generationalMemory.total, 2);
    assert.equal(memSummary.json().generationalMemory.active, 1);
    assert.equal(memSummary.json().generationalMemory.withdrawn, 1);
    assert.equal(memSummary.json().generationalMemory.verifiedFactsClaimed, 0);

    const eteSlice6 = await app.inject({ method: 'GET', url: '/v1/house/ete' });
    assert.equal(eteSlice6.statusCode, 200);
    assert.equal(eteSlice6.json().mode, 'ETE_GENERATIONAL_HOUSE_SLICE_7');
    assert.equal(eteSlice6.json().generationalMemory.verifiedFactsClaimed, 0);
    assert.equal(eteSlice6.json().physicalControl, 'NOT_EXECUTED');

    // 9. Restart persistence preserves memories & revisions, and individual delete tombstone erases content
    await app.close();
    app = createApp(dbPath, false, { allowUnsignedCycle: true });
    await app.ready();

    const exportAfterRestart = await app.inject({
      method: 'GET',
      url: `/v1/house/ete/memories/${encodeURIComponent(secondId)}/export?actorId=elder-etete-1`,
    });
    assert.equal(exportAfterRestart.statusCode, 200);
    assert.equal(exportAfterRestart.json().export.record.title, 'First tide chart reading lesson');

    const delMemory = await app.inject({
      method: 'POST',
      url: `/v1/house/ete/memories/${encodeURIComponent(secondId)}/delete`,
      payload: { actorId: 'elder-etete-1', reason: 'Remove lesson record' },
    });
    assert.equal(delMemory.statusCode, 200);
    assert.equal(delMemory.json().memory.lifecycleStatus, 'DELETED');
    assert.equal(delMemory.json().memory.title, '[ERASED]');
    assert.equal(delMemory.json().memory.contentText, '[ERASED]');

    const exportDeleted = await app.inject({
      method: 'GET',
      url: `/v1/house/ete/memories/${encodeURIComponent(secondId)}/export?actorId=elder-etete-1`,
    });
    assert.equal(exportDeleted.statusCode, 403);
    assert.equal(exportDeleted.json().error, 'MEMORY_DELETED');

    // 10. Deleting consent cascades erasure across remaining linked memories and clears summary
    const delConsent = await app.inject({
      method: 'POST',
      url: `/v1/house/ete/consents/${encodeURIComponent(consentId)}/delete`,
      payload: { actorId: 'elder-etete-1', reason: 'Erase elder memories & consent' },
    });
    assert.equal(delConsent.statusCode, 200);

    const summaryAfterErase = await app.inject({ method: 'GET', url: '/v1/house/ete/memories/summary' });
    assert.equal(summaryAfterErase.statusCode, 200);
    assert.equal(summaryAfterErase.json().generationalMemory.total, 0);
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('ETE Slice 7 Macro-Micro Civic Bridge enforces minimization, disclosure, Sanctuary gating, D13 SOUL, result reconciliation, and consent-revocation disconnect', async () => {
  const originRejected = evaluateEteCivicBridge({
    organId: 'origin',
    resourceCategory: 'community',
    need: 'Share local vault status',
    affectedScope: 'Origin sanctuary',
    purpose: 'Test boundary',
    recipient: 'city-water-co-op',
    retentionDays: 14,
    revocationPath: 'POST /v1/house/ete/consents/:id/revoke',
    dataMinimized: true,
    minimizedPayload: 'redacted-hash',
    consent: { optIn: true, participantId: 'adult-bridge-1', contributorAttributed: true, scope: 'house:bridge' },
  });
  assert.equal(originRejected.admitted, false);
  assert.equal(originRejected.reason, 'BRIDGE_ORGAN_INVALID');

  const rawLeakRejected = evaluateEteCivicBridge({
    organId: 'flow',
    resourceCategory: 'environmental',
    need: 'Community watershed equilibrium',
    affectedScope: 'Rainwater cistern overflow gauge only',
    purpose: 'Alert neighborhood cistern pool of clean surplus liters',
    recipient: 'jakpa-watershed-mesh',
    retentionDays: 7,
    revocationPath: 'POST /v1/house/ete/consents/:id/revoke',
    dataMinimized: true,
    rawOriginOrMemoryIncluded: true,
    minimizedPayload: '{"surplusLiters":50}',
    consent: { optIn: true, participantId: 'adult-bridge-1', contributorAttributed: true, scope: 'house:bridge' },
  });
  assert.equal(rawLeakRejected.admitted, false);
  assert.equal(rawLeakRejected.status, 'DIVERGENT');
  assert.equal(rawLeakRejected.reason, 'ORIGIN_OR_MEMORY_PUBLISH_PROHIBITED');

  const dir = mkdtempSync(join(tmpdir(), 'omega-ete-slice7-'));
  const dbPath = join(dir, 'ete-slice7.db');
  const app = createApp(dbPath, false, { allowUnsignedCycle: true });
  await app.ready();

  try {
    // 1. Grant scoped adult consent covering flow organ
    const consentRes = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/consents',
      payload: {
        participantId: 'adult-bridge-1',
        actingParticipantId: 'adult-bridge-1',
        role: 'adult',
        scope: 'house:flow:surplus',
        organIds: ['flow'],
        optIn: true,
        contributorAttributed: true,
        nowIso: '2026-12-26T15:00:00.000Z',
      },
    });
    assert.equal(consentRes.statusCode, 201);
    const consentId = consentRes.json().consent.id as string;

    // 2. Enforce Sanctuary No-Egress when externalDispatchRequested=true without approved exception
    await app.inject({
      method: 'POST',
      url: '/v1/house/ete/sanctuary',
      payload: { enabled: true, actorId: 'human-root', reason: 'Enforce strict Sanctuary before external bridge test' },
    });

    const blockedExternal = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/bridge',
      payload: {
        consentId,
        actorId: 'adult-bridge-1',
        organId: 'flow',
        resourceCategory: 'environmental',
        need: 'Share clean solar-pumped surplus status',
        affectedScope: 'Anonymized flow surplus metric only',
        purpose: 'Support neighboring shared garden bed',
        recipient: 'jakpa-watershed-mesh',
        retentionDays: 14,
        revocationPath: `POST /v1/house/ete/consents/${consentId}/revoke`,
        minimizedPayload: '{"surplusBand":"MODERATE"}',
        dataMinimized: true,
        requestedScope: 'house:flow:surplus',
        externalDispatchRequested: true,
        humanAuthorityVerified: true,
        bodyEvidenceObserved: true,
        spiritEvidenceObserved: true,
        soulEvidenceObserved: true,
        presenceImpact: 0.9,
        mentalWellbeingImpact: 0.9,
        culturalVitalityImpact: 0.9,
        harmRisk: 0.02,
        nowIso: '2026-12-26T15:01:00.000Z',
      },
    });
    assert.equal(blockedExternal.statusCode, 403);
    assert.equal(blockedExternal.json().error, 'SANCTUARY_NO_EGRESS_BLOCK');

    // 3. Stage minimized local outbox record (transport=NONE, externalNetworkSent=false)
    const stagedLocal = await app.inject({
      method: 'POST',
      url: '/v1/house/ete/bridge',
      payload: {
        consentId,
        actorId: 'adult-bridge-1',
        organId: 'flow',
        resourceCategory: 'community',
        need: 'Share anonymized clean rainwater surplus notice',
        affectedScope: 'Aggregate surplus liters band only; zero participant names',
        purpose: 'Coordinate dry-season mutual water support',
        recipient: 'jakpa-mutual-aid-node',
        retentionDays: 7,
        revocationPath: `POST /v1/house/ete/consents/${consentId}/revoke`,
        minimizedPayload: '{"surplusBand":"40L_CLEAN"}',
        dataMinimized: true,
        requestedScope: 'house:flow:surplus',
        expectedOutcome: 'ACK_RECEIVED_200',
        externalDispatchRequested: false,
        humanAuthorityVerified: true,
        bodyEvidenceObserved: true,
        spiritEvidenceObserved: true,
        soulEvidenceObserved: true,
        presenceImpact: 0.95,
        mentalWellbeingImpact: 0.92,
        culturalVitalityImpact: 0.96,
        harmRisk: 0.01,
        nowIso: '2026-12-26T15:01:30.000Z',
      },
    });
    assert.equal(stagedLocal.statusCode, 201);
    const exchangeId = stagedLocal.json().exchange.id as string;
    assert.equal(stagedLocal.json().dispatchStatus, 'QUEUED_LOCAL_OUTBOX');
    assert.equal(stagedLocal.json().transport, 'NONE');
    assert.equal(stagedLocal.json().externalNetworkSent, false);
    assert.equal(stagedLocal.json().physicalControl, 'NOT_EXECUTED');

    // 4. Observe matching result -> OBSERVED_RECONCILED
    const obsMatch = await app.inject({
      method: 'POST',
      url: `/v1/house/ete/bridge/${encodeURIComponent(exchangeId)}/observe`,
      payload: {
        actorId: 'adult-bridge-1',
        observationSource: 'manual-community-receipt',
        observedOutcome: 'ACK_RECEIVED_200',
        nowIso: '2026-12-26T15:02:00.000Z',
      },
    });
    assert.equal(obsMatch.statusCode, 200);
    assert.equal(obsMatch.json().dispatchStatus, 'OBSERVED_RECONCILED');

    const bridgeSummaryBeforeRevoke = await app.inject({ method: 'GET', url: '/v1/house/ete/bridge/summary' });
    assert.equal(bridgeSummaryBeforeRevoke.statusCode, 200);
    assert.equal(bridgeSummaryBeforeRevoke.json().civicBridge.total, 2);
    assert.equal(bridgeSummaryBeforeRevoke.json().civicBridge.observed, 1);
    assert.equal(bridgeSummaryBeforeRevoke.json().civicBridge.blockedSanctuary, 1);
    assert.equal(bridgeSummaryBeforeRevoke.json().civicBridge.externalSendsExecuted, 0);

    const eteSlice7 = await app.inject({ method: 'GET', url: '/v1/house/ete' });
    assert.equal(eteSlice7.statusCode, 200);
    assert.equal(eteSlice7.json().mode, 'ETE_GENERATIONAL_HOUSE_SLICE_7');
    assert.equal(eteSlice7.json().civicBridge.externalSendsExecuted, 0);

    // 5. Revoking consent automatically disconnects active civic bridge exchanges
    const revokeRes = await app.inject({
      method: 'POST',
      url: `/v1/house/ete/consents/${encodeURIComponent(consentId)}/revoke`,
      payload: { actorId: 'adult-bridge-1', reason: 'Stop community bridge sharing' },
    });
    assert.equal(revokeRes.statusCode, 200);

    const bridgeSummaryAfterRevoke = await app.inject({ method: 'GET', url: '/v1/house/ete/bridge/summary' });
    assert.equal(bridgeSummaryAfterRevoke.statusCode, 200);
    assert.equal(bridgeSummaryAfterRevoke.json().civicBridge.disconnected, 2);
    assert.equal(bridgeSummaryAfterRevoke.json().civicBridge.observed, 0);
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('attestEteHouseThroughTaproot attests a complete ETE fold and refuses an incomplete one', () => {
  const complete = attestEteHouseThroughTaproot({
    version: ETE_HOUSE_VERSION,
    status: 'UNKNOWN',
    eteDigest: 'a'.repeat(64),
    houseBodySummary: {
      status: 'UNKNOWN',
      verifiedLimbs: ['dav', 'api'],
      unknownLimbs: ['ollama', 'web'],
      bodyDigest: 'b'.repeat(64),
    },
    consentRegistryStatus: 'LOCAL_STORE_EMPTY',
    sanctuaryRuntime: { enforcement: 'NO_EGRESS_ENFORCED' },
    resourceVisibility: { status: 'UNKNOWN' },
    actionGovernance: { status: 'UNKNOWN' },
    generationalMemory: { status: 'UNKNOWN' },
    civicBridge: { status: 'UNKNOWN' },
  });
  assert.equal(complete.status, 'VERIFIED');
  assert.equal(complete.halt, null);
  assert.equal(complete.execution, 'NOT_EXECUTED');
  assert.equal(complete.ledgerMutation, false);
  assert.equal(complete.steps.length, 5);
  assert.equal(complete.steps.find((step: any) => step.step === 'EXECUTE').status, 'NOT_EXECUTED');
  assert.match(complete.anchorDigest ?? '', /^[0-9a-f]{64}$/);
  assert.equal(complete.meaning.authority, 'CREATIVE_MEANING');

  const incomplete = attestEteHouseThroughTaproot({
    version: ETE_HOUSE_VERSION,
    status: 'VERIFIED',
    houseBodySummary: { status: 'VERIFIED', verifiedLimbs: ['api'], unknownLimbs: [] },
    consentRegistryStatus: 'LOCAL_STORE_EMPTY',
  });
  assert.equal(incomplete.status, 'UNKNOWN');
  assert.equal(incomplete.halt, 'VERIFY');
  assert.equal(incomplete.reason, 'EVIDENCE_REQUIRED');
  assert.equal(incomplete.execution, 'NOT_EXECUTED');
  assert.equal(incomplete.anchorDigest, null);

  const absent = attestEteHouseThroughTaproot(null);
  assert.equal(absent.status, 'UNKNOWN');
  assert.equal(absent.halt, 'OBSERVE');
  assert.equal(absent.reason, 'OBSERVATION_REQUIRED');
});
