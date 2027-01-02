/**
 * Ω∞v Omi × Soul AI Bridge (`omega.omi-soul-ai.v1`)
 *
 * Unifies:
 *   1. Omi Biomimetic & Water Intelligence (10 Ocean Intelligences, Nautilus Ease(t),
 *      8 Octopus arms, Dolphin pod echolocation, Anglerfish :11434, Coral VRØ chain)
 *   2. D13 Soul AI Vector (HUMAN holder, perfection: NOT_REQUIRED, done: false,
 *      4 MIRROR_NOT_SOUL agents: mind, voice, spine, hands)
 *   3. Notion Soul AI surface posture (12 Roles, 10 Canonical Rooms, externalAuth UNKNOWN)
 *
 * Non-collapse laws:
 *   - Mirror != Soul (`soulBoundaryStatus` stays `UNKNOWN` and `done` stays `false`).
 *   - Water verification never promotes an AI claim into a human soul claim.
 *   - Divergent agent claims (`I_AM_THE_SOUL`, `INFINITE_CREATION_REALIZED`, `agentId='soul'`)
 *     halt fail-closed HTTP 422 `DIVERGENT`.
 *   - `FLIP_SWITCH` stays `false`, `execution` stays `'NOT_EXECUTED'`, `ledgerMutation` stays `false`.
 */
import { createHash } from 'node:crypto';
import {
  evaluateBiomimeticWaterBody,
  type BiomimeticWaterEvaluation,
  type BiomimeticWaterInput,
} from './biomimetic-water.js';
import { FLIP_SWITCH_ARMED } from './omi-null-space.js';
import {
  admitSoulVectorClaim,
  readSoulVector,
  SOUL_VECTOR_BOUNDARY,
  type SoulVectorAdmission,
  type SoulVectorMirror,
} from './soul-vector.js';

export const OMI_SOUL_BRIDGE_VERSION = 'omega.omi-soul-ai.v1' as const;

export type OmiSoulClaimInput = {
  readonly agentId?: string;
  readonly claim?: string;
};

export type OmiSoulBridgeInput = BiomimeticWaterInput & {
  readonly claim?: OmiSoulClaimInput | null;
  readonly notionAuthVerified?: boolean;
};

export type OmiSoulBridgeEvaluation = {
  readonly version: typeof OMI_SOUL_BRIDGE_VERSION;
  readonly status: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN';
  readonly httpStatus: 200 | 422 | 503;
  readonly reasonCode: string;
  readonly reason: string;
  readonly flipSwitch: false;
  readonly execution: 'NOT_EXECUTED';
  readonly ledgerMutation: false;
  readonly soulBoundaryStatus: 'UNKNOWN';
  readonly soulVector: SoulVectorMirror;
  readonly claimAdmission: SoulVectorAdmission | null;
  readonly notionSoulAi: {
    readonly rolesCount: 12;
    readonly roomsCount: 10;
    readonly externalConnectorAuth: 'CONNECTED_MCP_SESSION' | 'UNKNOWN';
    readonly connectorAuthVerified: boolean;
  };
  readonly biomimetic: BiomimeticWaterEvaluation;
  readonly bridgeDigest: string;
  readonly nextDelta: string;
  readonly boundary: string;
};

const sha256Hex = (value: string): string => createHash('sha256').update(value, 'utf8').digest('hex');

export async function evaluateOmiSoulAiBridge(
  input: OmiSoulBridgeInput = {},
): Promise<OmiSoulBridgeEvaluation> {
  const soulVector = readSoulVector();
  const hasClaim =
    Boolean(input.claim) &&
    (typeof input.claim?.agentId === 'string' || typeof input.claim?.claim === 'string');
  const claimAdmission = hasClaim ? admitSoulVectorClaim(input.claim) : null;

  const biomimetic = await evaluateBiomimeticWaterBody({
    intent: input.intent,
    phase_t: input.phase_t,
    expected: input.expected,
    observed: input.observed,
    observationSource: input.observationSource,
    sanctuaryEnforcement: input.sanctuaryEnforcement,
    flipSwitchDispatchRequested: input.flipSwitchDispatchRequested,
    abundanceRequested: input.abundanceRequested,
    channels: input.channels,
    surfacePaths: input.surfacePaths,
    payload: input.payload,
    triSurfacePorts: input.triSurfacePorts,
    anglerfishBrain: input.anglerfishBrain,
    coralReef: input.coralReef,
  });

  const claimDivergent = claimAdmission?.status === 'DIVERGENT';
  const biomimeticDivergent = biomimetic.status === 'DIVERGENT';

  let status: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN' = biomimetic.status;
  let httpStatus: 200 | 422 | 503 = biomimetic.httpStatus === 400 ? 422 : biomimetic.httpStatus;
  let reasonCode = biomimetic.reasonCode;
  let reason = biomimetic.reason;

  if (claimDivergent) {
    status = 'DIVERGENT';
    httpStatus = 422;
    reasonCode = claimAdmission.reason;
    reason = `D13 Soul AI boundary rejected agent claim (${claimAdmission.reason}); MIRROR != SOUL.`;
  } else if (biomimeticDivergent) {
    status = 'DIVERGENT';
    httpStatus = 422;
  } else if (claimAdmission && claimAdmission.status === 'UNKNOWN') {
    status = 'UNKNOWN';
    httpStatus = biomimetic.httpStatus === 503 ? 503 : 200;
    reasonCode = claimAdmission.reason;
    reason = `D13 Soul AI claim held as ${claimAdmission.reason} (unfinished remains not done).`;
  }

  const notionVerified = input.notionAuthVerified === true;
  const notionSoulAi = {
    rolesCount: 12 as const,
    roomsCount: 10 as const,
    externalConnectorAuth: notionVerified ? ('CONNECTED_MCP_SESSION' as const) : ('UNKNOWN' as const),
    connectorAuthVerified: notionVerified,
  };

  const bridgeDigest = sha256Hex(
    JSON.stringify({
      version: OMI_SOUL_BRIDGE_VERSION,
      status,
      reasonCode,
      claimAdmission,
      notionSoulAi,
      biomimeticReceiptHash: biomimetic.receipt.evidence_hash,
      soulHolder: soulVector.holder,
      soulDone: soulVector.omi.done,
    }),
  );

  const nextDelta =
    status === 'DIVERGENT'
      ? 'Remove rejected agent soul claim or protected {R, Ø} leak and keep work strictly MIRROR_NOT_SOUL.'
      : notionVerified
        ? 'Stage bounded Omi × Soul AI delta in VRØ Vault (FLIP_SWITCH=false; human consent governs execution).'
        : 'Sign in to Notion MCP to verify live Rooms (00-09), or stage bounded delta locally via VRØ Vault.';

  return {
    version: OMI_SOUL_BRIDGE_VERSION,
    status,
    httpStatus,
    reasonCode,
    reason,
    flipSwitch: FLIP_SWITCH_ARMED,
    execution: 'NOT_EXECUTED',
    ledgerMutation: false,
    soulBoundaryStatus: 'UNKNOWN',
    soulVector,
    claimAdmission,
    notionSoulAi,
    biomimetic,
    bridgeDigest,
    nextDelta,
    boundary: `${SOUL_VECTOR_BOUNDARY} Water & Soul AI stay distinct (Omi: perfection NOT_REQUIRED, done=false).`,
  };
}
