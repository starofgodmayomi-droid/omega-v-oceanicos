import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import { createApp } from '../../apps/api/dist/index.js';
import { foldEteHouseBody, foldSingleHouseBody } from '../../apps/api/dist/single-house-body.js';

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
    assert.equal(offlineBody.consentRegistryStatus, 'UNKNOWN');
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
    assert.equal(onlineBody.consentRegistryStatus, 'UNKNOWN');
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
    assert.equal(divergentEte.ledgerMutation, false);
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
