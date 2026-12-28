/**
 * Whole-house Brain–Mind–Soul–Water sync as the Taproot kernel observes it.
 *
 * `GET /v1/house/water-sync` folds the live house limbs into Brain, Mind, and
 * Soul organs and runs the bounded local water flow. This module folds that
 * report into a ΔVRØ Taproot record, so the water sync carries the same
 * five-step verdict as the ETE, single-body, and async folds.
 *
 * Evidence boundary: the attested projection is the fold's own report — organ
 * statuses, the water flow's stage names and symbolic provenance, and the
 * digests it already computed. `VERIFIED` means that projection recomputes to
 * the digest carried with it; it is not a claim about physical water, the
 * house's health, or deployment, and a `UNKNOWN` fold is reported faithfully.
 * The water stages keep `provenance.verified = false`: they are creative
 * meaning beside the record, never evidence. The kernel executes nothing and
 * mutates no ledger.
 */
import { createHash } from 'node:crypto';
import { runTaprootKernel, type TaprootSurface, type TaprootVerdict } from './taproot.js';

export type WholeHouseWaterSyncOrganInput = {
  id?: string | null;
  status?: string | null;
};

export type WholeHouseWaterSyncStageInput = {
  stage?: string | null;
  sequence?: number | null;
  provenance?: { verified?: boolean | null } | null;
};

export type WholeHouseWaterSyncAttestationInput =
  | {
      status?: string | null;
      mode?: string | null;
      intent?: string | null;
      aligned?: boolean | null;
      waterSyncDigest?: string | null;
      bodyDigest?: string | null;
      presenceDigest?: string | null;
      organs?: readonly WholeHouseWaterSyncOrganInput[] | null;
      water?: {
        stagesCount?: number | null;
        flow?: readonly WholeHouseWaterSyncStageInput[] | null;
        properties?: { incompressibility?: string | null } | null;
      } | null;
      davInvariants?: { verified?: boolean | null; n4?: number | null; n6?: number | null; n8?: number | null } | null;
      projection360?: { filled?: number | null; capacity?: number | null; roundTrip?: { status?: string | null } | null } | null;
      verifiedLimbs?: readonly string[] | null;
      unknownLimbs?: readonly string[] | null;
      ledgerMutation?: boolean | null;
      execution?: string | null;
    }
  | null
  | undefined;

const KNOWN_SYNC_STATUSES = new Set(['VERIFIED', 'UNKNOWN', 'DIVERGENT']);
const DIGEST_PATTERN = /^[0-9a-f]{64}$/;

function text(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : fallback;
}

function digestText(value: unknown): string | null {
  const digest = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return DIGEST_PATTERN.test(digest) ? digest : null;
}

function limbList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((limb): limb is string => typeof limb === 'string' && limb.trim().length > 0);
}

function organRecords(organs: readonly WholeHouseWaterSyncOrganInput[] | null | undefined) {
  if (!Array.isArray(organs)) return [];
  return organs
    .filter((organ): organ is WholeHouseWaterSyncOrganInput => Boolean(organ) && typeof organ === 'object')
    .map((organ) => ({
      id: text(organ.id, 'unknown-organ'),
      status: text(organ.status, 'UNKNOWN').toUpperCase(),
    }));
}

function stageRecords(flow: readonly WholeHouseWaterSyncStageInput[] | null | undefined) {
  if (!Array.isArray(flow)) return [];
  return flow
    .filter((frame): frame is WholeHouseWaterSyncStageInput => Boolean(frame) && typeof frame === 'object')
    .map((frame, index) => ({
      stage: text(frame.stage, 'UNKNOWN_STAGE').toUpperCase(),
      sequence: typeof frame.sequence === 'number' ? frame.sequence : index,
      // The water flow is symbolic: this records what the frame claims, never a
      // physical observation.
      verified: frame.provenance?.verified === true,
    }));
}

/**
 * Attest `GET /v1/house/water-sync` through the five-step ΔVRØ Taproot loop. The
 * fold must carry a known status and a 64-hex `waterSyncDigest` before anything
 * can be recomputed; otherwise the record stays UNKNOWN at VERIFY.
 */
export function attestWholeHouseWaterSyncThroughTaproot(
  sync: WholeHouseWaterSyncAttestationInput
): TaprootVerdict {
  const record = sync && typeof sync === 'object' ? sync : null;
  const syncStatus = text(record?.status, 'UNRECORDED').toUpperCase();
  const waterSyncDigest = text(record?.waterSyncDigest, '').toLowerCase();
  const complete = KNOWN_SYNC_STATUSES.has(syncStatus) && DIGEST_PATTERN.test(waterSyncDigest);

  const organs = organRecords(record?.organs);
  const stages = stageRecords(record?.water?.flow);
  const symbolicStages = stages.filter((stage) => !stage.verified).length;

  const projection = complete
    ? {
        status: syncStatus,
        mode: text(record?.mode, 'BRAIN_MIND_SOUL_WATER_SYNC'),
        intent: text(record?.intent, 'UNRECORDED'),
        aligned: record?.aligned === true,
        organs: organs.map((organ) => `${organ.id}:${organ.status}`),
        stages: stages.map((stage) => `${stage.sequence}:${stage.stage}:${stage.verified ? 'verified' : 'symbolic'}`),
        stagesCount: typeof record?.water?.stagesCount === 'number' ? record.water.stagesCount : stages.length,
        incompressibility: text(record?.water?.properties?.incompressibility, 'UNKNOWN'),
        waterSyncDigest,
        bodyDigest: digestText(record?.bodyDigest),
        presenceDigest: digestText(record?.presenceDigest),
        davVerified: record?.davInvariants?.verified === true,
        dav: `${record?.davInvariants?.n4 ?? 'ERR'}/${record?.davInvariants?.n6 ?? 'ERR'}/${
          record?.davInvariants?.n8 ?? 'ERR'
        }`,
        projection360: `${record?.projection360?.filled ?? 0}/${record?.projection360?.capacity ?? 0}(${text(
          record?.projection360?.roundTrip?.status,
          'UNKNOWN'
        )})`,
        verifiedLimbs: limbList(record?.verifiedLimbs),
        unknownLimbs: limbList(record?.unknownLimbs),
        ledgerMutation: record?.ledgerMutation === true,
        execution: text(record?.execution, 'UNKNOWN'),
      }
    : null;
  const observed = projection ? JSON.stringify(projection) : '';
  const observationDetail = projection
    ? `whole-house water sync ${waterSyncDigest.slice(0, 12)}… reports ${projection.status} with ${organs
        .map((organ) => `${organ.id}=${organ.status}`)
        .join(', ') || 'no organs'} and ${stages.length} stages (${symbolicStages} symbolic)`
    : 'the water sync carries no known status or water sync digest to recompute';

  const surface: TaprootSurface = {
    claim: 'The ΔVRØ HOUSE folds Brain, Mind, Soul, and the bounded water flow from one live house read',
    observation: record
      ? { source: 'whole-house-water-sync', detail: observationDetail, epistemic: 'FACT' }
      : null,
    expectation: observed || null,
    observed: observed || null,
    evidence: observed ? { kind: 'digest', digest: createHash('sha256').update(observed, 'utf8').digest('hex') } : null,
    authority: { granted: 'READ_ONLY', required: 'READ_ONLY' },
    action: { declared: 'read the ΔVRØ whole-house water sync' },
    symbols: ['omi'],
  };

  return runTaprootKernel(surface);
}
