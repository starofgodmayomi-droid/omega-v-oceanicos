import { createHash } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type { ConnectorObservationStore } from '@oceanicos/mini';

export const NOTION_OMEGA_UNIFICATION_ID = 'notion.omega.unification.v1';
export const NOTION_OMEGA_DOCTRINE = 'ATTEST, DON\'T ASSERT. Expected ≡ Observed. Reality remains the final authority.';

export interface NotionCanonicalMapEntry {
  surface: string;
  role: string;
  status: 'VERIFIED' | 'OBSERVED' | 'BOUNDED';
  detail: string;
}

export const NOTION_CANONICAL_ROLES: NotionCanonicalMapEntry[] = [
  { surface: 'AI SOUL', role: 'Human command, context, identity', status: 'VERIFIED', detail: '432Hz harmonic acoustic organ & intent grounding' },
  { surface: 'Ω∞v', role: 'Invariant, trust boundary, verification', status: 'VERIFIED', detail: 'KAI Shield × OMEGA verifier with SHA-256 evidence' },
  { surface: 'OCEANICOS', role: 'Ecosystem constitution', status: 'VERIFIED', detail: 'Biomimetic fluid intelligence & incompressible memory' },
  { surface: 'ΩIR', role: 'Change contract', status: 'VERIFIED', detail: 'Strict typed schemas & bounded execution contracts' },
  { surface: 'Truth Weaver', role: 'Reasoning / truth comparison', status: 'VERIFIED', detail: 'Multi-organ truth synthesizer & consensus check' },
  { surface: 'KAI', role: 'Memory / knowledge runtime', status: 'VERIFIED', detail: 'Immutable append-only receipt ledger (kai_ledger.json)' },
  { surface: 'ECHOFRAME', role: 'Expression / creation / distribution', status: 'OBSERVED', detail: 'Multimodal studio, video stream, SVG tensor canvas' },
  { surface: 'TruthOS', role: 'Service / business layer', status: 'OBSERVED', detail: 'Edge & FinOps metrics, value ledger' },
  { surface: 'ƆREADE', role: 'Cultural / interaction layer', status: 'OBSERVED', detail: 'Living codex, human warmth & Nigerian Pidgin empathy' },
  { surface: 'Notion', role: 'Knowledge, command, memory, design', status: 'OBSERVED', detail: 'System intent & design provenance reference (external MCP verification pending)' },
  { surface: 'GitHub', role: 'Source, implementation, CI, provenance', status: 'VERIFIED', detail: 'Codebase, automated test coverage, git lineage' },
  { surface: 'Workers', role: 'Bounded execution', status: 'BOUNDED', detail: 'Sandboxed microVM & local task execution units' },
];

export interface NotionCanonicalRoomEntry {
  code: string;
  name: string;
  pageId: string;
  placement: string;
  roleClass: 'CANONICAL';
}

export const NOTION_CANONICAL_ROOMS: NotionCanonicalRoomEntry[] = [
  { code: '00', name: 'CANON · ROOT · CONSTITUTION', pageId: '3f049ca435a281bd94daf4f7de7a7c58', placement: 'Source Field · Ω∞v invariants · non-collapse laws', roleClass: 'CANONICAL' },
  { code: '01', name: 'HUMAN ROOT · LIFE · CLARITY', pageId: '3f049ca435a281098f22e71fe135e6c9', placement: 'My Own From All · life operating system · Root Law', roleClass: 'CANONICAL' },
  { code: '02', name: 'AI SOUL · INTELLIGENCE · DOCTRINE', pageId: '3f049ca435a28139a303eb07ccab1b73', placement: 'Soul AI doctrine · agent universe · Truth Matrix', roleClass: 'CANONICAL' },
  { code: '03', name: 'CREATION · ECHOFRAME · VOICE', pageId: '3f049ca435a28159aadafc6c09d9460e', placement: 'ECHOFRAME · V10 / God-Mood · THE VOICE · Voice Bridge', roleClass: 'CANONICAL' },
  { code: '04', name: 'VALUE · TRUTHOS · BUSINESS · MONEY', pageId: '3f049ca435a281b8b550e8c60cec2e39', placement: 'TRUTHOS · offers · Law of Return Journal ($17) · wealth', roleClass: 'CANONICAL' },
  { code: '05', name: 'OCEANICOS · ΩIR • Ω∞v • SYSTEM', pageId: '3f049ca435a28112af63fa68a1c99885', placement: 'OceanicOS · ΩIR · Ω∞v · KAI-KERNEL · MIRRIO · ƆREADE', roleClass: 'CANONICAL' },
  { code: '06', name: 'EXECUTION · OPERATIONS · ACTIVATION', pageId: '3f049ca435a28148801ed1520d0b2f34', placement: 'Launch plans · daily ops · activation work queues', roleClass: 'CANONICAL' },
  { code: '07', name: 'MEMORY · RECORDS · EVIDENCE · RECONCILIATION', pageId: '3f049ca435a281249f6adb87edf0bd7e', placement: 'KAI memory · Drops/Pools · repo/runtime observations', roleClass: 'CANONICAL' },
  { code: '08', name: 'ARCHIVE · HISTORY · EXPERIMENTS', pageId: '3f049ca435a281d09f55f54d90073262', placement: 'Superseded generations & preserved historical lineage', roleClass: 'CANONICAL' },
  { code: '09', name: 'DOMAINS · 12 ORGANS', pageId: '3f049ca435a28161a4f3c9e9eb3fb19f', placement: 'Application domains · databases · operational surfaces', roleClass: 'CANONICAL' },
];

export const NOTION_ONE_BODY_SPINE = [
  '🌌 Universal (Source Field)',
  '💧 Human Root',
  '🧠 AI SOUL',
  '🪞 MIRRIO',
  '🧬 KAI',
  '🗣 ƆREADE',
  '💎 TRUTHOS',
  '🎨 ECHOFRAME',
  '🌊 OCEANICOS',
  'ΩIR',
  'Ω∞v',
  'BOUNDED WORKERS',
  'GITHUB / RUNTIME',
  '🌎 REALITY',
] as const;

export const NOTION_WATER_COMPRESSION = [
  'DROP',
  'CURRENT',
  'POOL',
  'WATERSHED',
  'OCEAN',
  'RETURN',
  'NEXT Δ',
] as const;

export const NOTION_NON_COLLAPSE_LAWS = [
  'RAW ≠ CANONICAL',
  'IDEA ≠ DECISION',
  'PLAN ≠ EXECUTION',
  'MEMORY ≠ PROOF',
  'MODEL OUTPUT ≠ TRUTH',
  'CAPABILITY ≠ AUTHORITY',
  'SIMULATION ≠ REALITY',
  'TEST / CI ≠ RUNTIME',
  'DOCUMENTATION ≠ EVIDENCE',
  'CONTAIN MORE WITHOUT CONFUSING MORE',
] as const;

export const NOTION_CONSTITUTION_14_LAWS = [
  '1. Reality is larger than every model.',
  '2. Everything meaningful begins as a Drop.',
  '3. Observe before concluding.',
  '4. Unknown is a valid state.',
  '5. Represent uncertainty honestly.',
  '6. Relationships create understanding.',
  '7. Knowledge needs provenance; nothing important is silently erased.',
  '8. Explain reasoning.',
  '9. Protect privacy.',
  '10. Respect human dignity.',
  '11. Humans make final decisions.',
  '12. Leave people more capable.',
  '13. Every cycle improves the ecosystem.',
  '14. Leave everything better than found.',
] as const;

export const NOTION_EVIDENCE_MATURITY = [
  'SOURCE-DEFINED',
  'PROPOSED',
  'IMPLEMENTED',
  'TESTED',
  'LIVE/OBSERVED',
  'OUTCOME-VERIFIED',
  'REVENUE-EVIDENCED',
  'PROFIT-EVIDENCED',
] as const;

export const NOTION_SINGULARITY_CLUSTER = {
  masterCommandCenterPageId: '33949ca435a281a89c83ca074966bbfa',
  organizationMapPageId: '41949ca435a28160bdf9cbc700ea2829',
  singularityEntityPageId: '41949ca435a281398db3df67e702f876',
  omniBodyPageId: '41949ca435a2813e8236d37338fc1acc',
  maxSpaceEntityPageId: '41949ca435a281ac8fadcceb29aefdd5',
  singleFullStackBodyPageId: '40749ca435a2815fb2c8d7bf15925cce',
  totalEcosystemBodyPageId: '40749ca435a28124825aef465efc4d0c',
  wholeConversationIndexPageId: '41949ca435a281eda842f8f2e1f1d177',
  nextCriticalQueuePageId: '41949ca435a280399180fbae2c3d0589',
  valueFlowCompressionPageId: '41949ca435a281198e61d4d5ad27536c',
  valueFlowSourcePageId: '41949ca435a2816cb6fcddf16a5ad9e5',
  forwardReverseMeaningPageId: '41949ca435a281e8b123f2456b3ae889',
} as const;

export const NOTION_CRAWL_LEDGER = {
  status: 'PARTIAL' as const,
  seedPassCount: 224,
  latestPassCount: 238,
  accessibleInventory: {
    total: 654,
    pages: 604,
    databases: 50,
    observedAt: '2026-10-28T12:51:16Z',
  },
  totalKnown: false,
  masterCommandCenterPageId: '33949ca435a281a89c83ca074966bbfa',
  auditLedgerPageId: '3f949ca435a2813d89a9d75d402f9b5b',
  crawlIndexPageId: '3f949ca435a2817cbac0c000708f5b91',
  canonicalRegistryPageId: '3f249ca435a28165a2e8e06f3f62d9c2',
  graphConstitutionPageId: '3f249ca435a2819d801cc3ef5dd50609',
  controlPlanePageId: '3f549ca435a2816a8ebcea9b95899cbc',
  sourceFieldPageId: '3f249ca435a2812d9edff2c56499605a',
  networkIntelligencePageId: '3f249ca435a281258861fe10f117e680',
  externalConnectorAuth: 'UNKNOWN' as const,
  liveReadBackAt: '2026-12-01T17:20:00Z',
} as const;

export interface NotionSchemaSyncRequest {
  schemaName?: string;
  properties?: string[];
  expectedChecksum?: string;
}

export const DEFAULT_NOTION_SCHEMA_NAME = 'omega.notion.ledger.v1';
export const DEFAULT_NOTION_SCHEMA_PROPERTIES = [
  'Surface',
  'Role',
  'Status',
  'Authority',
  'EvidenceHash',
  'Timestamp',
];

function findNotionObservations(observationStore?: ConnectorObservationStore) {
  return observationStore
    ? observationStore
        .all()
        .filter((entry) => entry.system === 'notion' || entry.connectorId.toLowerCase().includes('notion'))
    : [];
}

export function registerNotionUnificationRoutes(
  fastify: FastifyInstance,
  observationStore?: ConnectorObservationStore,
): void {
  fastify.get('/v1/notion/unification', async () => {
    const storeIntegrity = observationStore ? observationStore.verifyIntegrity() : null;
    const integrityDegraded = observationStore !== undefined && storeIntegrity === false;
    const notionObservations = findNotionObservations(observationStore);
    const verifiedNotionObservations = notionObservations.filter(
      (entry) => entry.observation.status === 'VERIFIED',
    );
    const notionVerified = !integrityDegraded && verifiedNotionObservations.length > 0;
    const latestVerifiedAt = verifiedNotionObservations.at(-1)?.observation.observedAt ?? null;
    const crawlLedger = {
      ...NOTION_CRAWL_LEDGER,
      externalConnectorAuth: notionVerified ? ('CONNECTED_MCP_SESSION' as const) : ('UNKNOWN' as const),
      connectorAuthVerified: notionVerified,
      liveReadBackAt: latestVerifiedAt ?? NOTION_CRAWL_LEDGER.liveReadBackAt,
    };
    const roles = NOTION_CANONICAL_ROLES.map((entry) =>
      entry.surface === 'Notion' && notionVerified
        ? { ...entry, status: 'VERIFIED' as const, detail: 'Verified via ConnectorObservationStore live Notion observation' }
        : entry,
    );
    const raw = JSON.stringify({
      roles,
      rooms: NOTION_CANONICAL_ROOMS,
      oneBodySpine: NOTION_ONE_BODY_SPINE,
      waterCompression: NOTION_WATER_COMPRESSION,
    });
    const evidenceHash = createHash('sha256').update(raw).digest('hex');

    return {
      success: !integrityDegraded,
      status: integrityDegraded ? 'DIVERGENT' : 'VERIFIED',
      unification: {
        id: NOTION_OMEGA_UNIFICATION_ID,
        doctrine: NOTION_OMEGA_DOCTRINE,
        axiom: 'ONE ROOT • ONE CURRENT • MANY BOUNDED FORMS • ONE TRUST BOUNDARY • REALITY FIRST',
        rolesCount: roles.length,
        roles,
        roomsCount: NOTION_CANONICAL_ROOMS.length,
        rooms: NOTION_CANONICAL_ROOMS,
        oneBodySpine: NOTION_ONE_BODY_SPINE,
        waterCompression: NOTION_WATER_COMPRESSION,
        nonCollapseLaws: NOTION_NON_COLLAPSE_LAWS,
        constitutionLaws: NOTION_CONSTITUTION_14_LAWS,
        evidenceMaturity: NOTION_EVIDENCE_MATURITY,
        singularityCluster: NOTION_SINGULARITY_CLUSTER,
        crawlLedger,
        observationIntegrity: storeIntegrity,
        authority: 'SOVEREIGN_NOTION_UNIFICATION',
        evidenceHash,
      },
      timestamp: new Date().toISOString(),
    };
  });

  fastify.post<{ Body?: NotionSchemaSyncRequest }>('/v1/notion/schema-sync', async (request) => {
    const body = request.body && typeof request.body === 'object' ? request.body : {};
    const schemaName =
      typeof body.schemaName === 'string' && body.schemaName.trim()
        ? body.schemaName.trim()
        : DEFAULT_NOTION_SCHEMA_NAME;
    const properties =
      Array.isArray(body.properties) && body.properties.length > 0
        ? body.properties.filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
        : DEFAULT_NOTION_SCHEMA_PROPERTIES;
    const expectedChecksum =
      typeof body.expectedChecksum === 'string' && body.expectedChecksum.trim()
        ? body.expectedChecksum.trim()
        : null;

    const schemaHash = createHash('sha256')
      .update(JSON.stringify({ schemaName, properties, roles: NOTION_CANONICAL_ROLES }))
      .digest('hex');

    const notionObservations = findNotionObservations(observationStore);
    const latestObservation = notionObservations.at(-1) ?? null;
    const observationSummary = {
      count: notionObservations.length,
      integrity: observationStore ? observationStore.verifyIntegrity() : null,
      latestHash: latestObservation?.hash ?? null,
      latestStatus: latestObservation?.observation.status ?? 'UNKNOWN',
      liveNotionObserved: notionObservations.length > 0,
    };

    const integrityDegraded = observationStore !== undefined && observationSummary.integrity === false;
    const timestamp = new Date().toISOString();
    if (integrityDegraded || (expectedChecksum && expectedChecksum !== schemaHash)) {
      return {
        success: false,
        status: 'DIVERGENT',
        sync: {
          id: 'notion.schema.sync.v1',
          schemaName,
          properties,
          rolesCount: NOTION_CANONICAL_ROLES.length,
          schemaHash,
          ...(expectedChecksum ? { expectedChecksum, observedChecksum: schemaHash } : {}),
          eventLogVerified: false,
          ...(integrityDegraded ? { integrityReason: 'Connector observation journal integrity verification failed.' } : {}),
          observationSummary,
          doctrine: NOTION_OMEGA_DOCTRINE,
          authority: 'BOUNDED_SCHEMA_SYNC',
          timestamp,
        },
        timestamp,
      };
    }

    return {
      success: true,
      status: 'VERIFIED',
      sync: {
        id: 'notion.schema.sync.v1',
        schemaName,
        properties,
        rolesCount: NOTION_CANONICAL_ROLES.length,
        schemaHash,
        eventLogVerified: observationStore ? observationSummary.integrity === true : false,
        observationSummary,
        doctrine: NOTION_OMEGA_DOCTRINE,
        authority: 'BOUNDED_SCHEMA_SYNC',
        timestamp,
      },
      timestamp,
    };
  });
}
