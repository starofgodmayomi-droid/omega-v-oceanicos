import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import { createApp } from '../../apps/api/dist/index.js';
import { foldEteHouseBody, foldSingleHouseBody } from '../../apps/api/dist/single-house-body.js';
import { VerificationReplayEngine } from '../../packages/replay/src/index.ts';

const require = createRequire(import.meta.url);
const {
  ETE_14D_COORDINATES,
  ETE_HOUSEHOLD_ORGANS,
  ETE_MACRO_DIMENSIONS,
  evaluateEteTransition,
  mapWorkersToEteEcology,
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

    allOnline = true;
    const onlineAliasRes = await app.inject({ method: 'GET', url: '/api/v1/house/ete' });
    assert.equal(onlineAliasRes.statusCode, 200);
    const onlineBody = onlineAliasRes.json();
    assert.equal(onlineBody.status, 'VERIFIED');
    assert.equal(onlineBody.houseBodySummary.aligned, true);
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
