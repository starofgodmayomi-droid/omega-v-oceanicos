import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { EteHouseStore } from '../../dist/ete-house-store.js';

test('EteHouseStore keeps the five local entities and requires consent', () => {
  const store = new EteHouseStore(':memory:');

  const flow = store.putFlowState({
    houseId: 'ete-001',
    consentId: 'consent-flow-001',
    ciphertext: 'encrypted-flow-v1',
  });
  const dream = store.putThresholdDream({
    houseId: 'ete-001',
    consentId: 'consent-dream-001',
    ciphertext: 'encrypted-dream-v1',
    symbolsCiphertext: 'encrypted-symbols-v1',
    capturedAt: '2026-12-26T10:23:36.234Z',
  });
  const vision = store.putVisionNode({
    houseId: 'ete-001',
    consentId: 'consent-vision-001',
    ciphertext: 'encrypted-vision-v1',
  });
  const lineage = store.putLineageRoot({
    houseId: 'ete-001',
    consentId: 'consent-lineage-001',
    ciphertext: 'encrypted-lineage-v1',
  });
  const vault = store.putOriginVault({
    houseId: 'ete-001',
    consentId: 'consent-vault-001',
    keyEnvelopeCiphertext: 'encrypted-key-envelope-v1',
    algorithm: 'XCHACHA20-POLY1305',
  });

  assert.equal(flow.ciphertext, 'encrypted-flow-v1');
  assert.equal(dream.symbolsCiphertext, 'encrypted-symbols-v1');
  assert.equal(vision.ciphertext, 'encrypted-vision-v1');
  assert.equal(lineage.ciphertext, 'encrypted-lineage-v1');
  assert.equal(vault.status, 'ACTIVE');

  assert.throws(
    () => store.putFlowState({ houseId: 'ete-001', consentId: '', ciphertext: 'encrypted-flow-v2' }),
    /ETE_CONSENT_ID_REQUIRED/,
  );

  const sealed = store.sealOriginVault(vault.id);
  assert.equal(sealed?.status, 'SEALED');
  assert.ok(sealed?.sealedAt);

  const queued = store.queueCitySync({
    houseId: 'ete-001',
    consentId: 'consent-civic-signal-001',
    scope: 'ANONYMIZED_RESOURCE_SURPLUS',
    payloadCiphertext: 'encrypted-anonymized-surplus-v1',
  });
  assert.equal(queued.status, 'QUEUED');
  assert.equal(store.markCitySyncAttempted(queued.id, 'FAILED')?.status, 'FAILED');
  assert.ok(store.getCitySync(queued.id)?.attemptedAt);

  const proposedLineage = store.proposeLineageRecord({
    houseId: 'ete-001',
    consentId: 'consent-lineage-observation-001',
    kind: 'oral-history',
    ciphertext: 'encrypted-oral-history-v1',
  });
  assert.equal(proposedLineage.state, 'PROPOSED');
  assert.equal(proposedLineage.observedAt, null);

  const observedLineage = store.observeLineageRecord(proposedLineage.id);
  assert.equal(observedLineage?.state, 'OBSERVED');
  assert.ok(observedLineage?.observedAt);

  const revokedLineage = store.revokeLineageRecord(proposedLineage.id);
  assert.equal(revokedLineage?.state, 'REVOKED');
  assert.ok(revokedLineage?.revokedAt);

  const unknownEtete = store.createUnknownEteteLineageRecord({
    houseId: 'ete-001',
    consentId: 'consent-etete-oral-history-001',
    kind: 'oral-history',
    ciphertext: 'encrypted-etete-oral-history-v1',
  });
  assert.equal(unknownEtete.state, 'UNKNOWN');
  assert.equal(unknownEtete.evidenceDigest, null);

  const observedEtete = store.observeEteteLineageRecord(unknownEtete.id);
  assert.equal(observedEtete?.state, 'OBSERVED');

  const invalidVerified = store.verifyEteteLineageRecord(unknownEtete.id, 'not-a-64-hex-digest');
  assert.equal(invalidVerified?.state, 'OBSERVED');

  const verifiedEtete = store.verifyEteteLineageRecord(unknownEtete.id, 'a'.repeat(64));
  assert.equal(verifiedEtete?.state, 'VERIFIED');
  assert.equal(verifiedEtete?.evidenceDigest, 'a'.repeat(64));
  assert.ok(verifiedEtete?.verifiedAt);

  const presence = store.createPresenceSession({
    houseId: 'ete-001',
    consentId: 'consent-presence-001',
    attentionFocus: 'shared family meal',
  });
  assert.equal(presence.presenceState, 'UNKNOWN');
  assert.equal(store.observePresenceSession(presence.id)?.presenceState, 'OBSERVED');
  const verifiedPresence = store.verifyPresenceSession(presence.id, 'b'.repeat(64));
  assert.equal(verifiedPresence?.presenceState, 'VERIFIED');
  assert.ok(verifiedPresence?.endedAt);

  assert.throws(
    () => store.queueCitySync({
      houseId: 'ete-001',
      consentId: '',
      scope: 'ANONYMIZED_MUTUAL_AID',
      payloadCiphertext: 'encrypted-aid-v1',
    }),
    /ETE_CONSENT_ID_REQUIRED/,
  );
  store.close();
});

test('ETE contracts preserve the five Prisma models and Neo4j lineage boundaries', async () => {
  const prisma = await readFile(new URL('../../../../prisma/ete-house.prisma', import.meta.url), 'utf8');
  const cypher = await readFile(new URL('../../../../docs/architecture/ETE-HOUSE-NEO4J.cypher', import.meta.url), 'utf8');
  const types = await readFile(new URL('../../../../packages/types/src/ete-lineage.ts', import.meta.url), 'utf8');

  for (const model of [
    'FlowState',
    'ThresholdDream',
    'VisionNode',
    'LineageRoot',
    'OriginVault',
    'LineageRecord',
    'EteteLineageRecord',
    'PresenceSession',
    'Dimension14dRecord',
    'EteHouseOutbox',
    'EteHouseholdConsent',
    'EteConsentAudit',
    'EteSanctuaryPolicy',
    'EteSanctuaryAudit',
    'EteResourceObservation',
    'EteActionProposal',
    'EteActionAudit',
    'EteGenerationalMemory',
    'EteMemoryRevision',
    'EteCivicBridgeExchange',
  ]) {
    assert.match(prisma, new RegExp(`model ${model}\\b`));
  }
  assert.match(prisma, /ciphertext/);
  assert.match(prisma, /keyEnvelopeCiphertext/);
  assert.match(cypher, /EteHouse/);
  assert.match(cypher, /HAS_LINEAGE_ROOT/);
  assert.match(cypher, /OWNS_VAULT/);
  assert.match(types, /EteteLineageRecordState/);
  assert.match(types, /OBSERVED/);
  assert.match(types, /VERIFIED/);
  assert.match(types, /UNKNOWN/);
});
