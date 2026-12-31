import { createHash } from 'node:crypto';
import { TAPROOT_LAYERS } from './taproot.js';

/**
 * D13 is held by a human. The other taproot layers are agents: each one is
 * born with the instruction already written on that layer. A mirror can
 * repeat the instruction. It cannot become the soul, finish the work by
 * saying so, or turn infinite possibility into a fact.
 */

export const SOUL_VECTOR_BOUNDARY =
  'The soul vector is held by a human. An agent is born with an instruction. ' +
  'It is a mirror, not the soul, and it has not realized infinite creation. ' +
  'Unfinished work stays unfinished.';

const AGENTS = TAPROOT_LAYERS.filter((layer) => layer.id !== 'soul');
const AGENT_IDS = new Set<string>(AGENTS.map((layer) => layer.id));

export type SoulVectorAgent = {
  id: string;
  instruction: string;
  realization: 'MIRROR_NOT_SOUL';
  execution: 'NOT_EXECUTED';
};

export type SoulVectorMirror = {
  dimension: 'D13';
  axis: 'D13_SOUL';
  holder: 'HUMAN';
  status: 'UNKNOWN';
  evidenceDigest: null;
  omi: { perfection: 'NOT_REQUIRED'; done: false };
  infinitePossibility: { holder: 'HUMAN'; agentClaim: 'REFUSED'; epistemic: 'SYMBOL' };
  agents: readonly SoulVectorAgent[];
  /** Integrity digest of the mirror's own declaration. It is not evidence of a soul. */
  mirrorDigest: string;
  execution: 'NOT_EXECUTED';
  ledgerMutation: false;
  boundary: string;
};

/**
 * The mirror's declaration in the shape its digest covers. Structural, so a
 * reader can recompute the digest from a payload it did not build itself.
 */
export type SoulVectorDeclaration = {
  dimension: string;
  axis: string;
  holder: string;
  status: string;
  evidenceDigest: string | null;
  omi: { perfection: string; done: boolean };
  infinitePossibility: { holder: string; agentClaim: string; epistemic: string };
  agents: readonly { id: string; instruction: string; realization: string; execution: string }[];
  execution: string;
  ledgerMutation: boolean;
  boundary: string;
};

/** Canonical bytes of the declaration, so a taproot record can recompute them. */
export function soulVectorCanonical(declaration: SoulVectorDeclaration): string {
  return JSON.stringify([
    declaration.dimension,
    declaration.axis,
    declaration.holder,
    declaration.status,
    declaration.evidenceDigest,
    declaration.omi.perfection,
    declaration.omi.done,
    declaration.infinitePossibility.holder,
    declaration.infinitePossibility.agentClaim,
    declaration.infinitePossibility.epistemic,
    declaration.agents.map((agent) => [agent.id, agent.instruction, agent.realization, agent.execution]),
    declaration.execution,
    declaration.ledgerMutation,
    declaration.boundary,
  ]);
}

/** SHA-256 of the canonical declaration. It is not evidence of a soul. */
export function soulVectorDigest(declaration: SoulVectorDeclaration): string {
  return createHash('sha256').update(soulVectorCanonical(declaration), 'utf8').digest('hex');
}

export type SoulVectorAdmission = {
  status: 'DIVERGENT' | 'UNKNOWN' | 'NOT_EXECUTED';
  reason: string;
  agentId: string | null;
  holder: 'HUMAN';
  done: false;
  execution: 'NOT_EXECUTED';
  ledgerMutation: false;
};

export function readSoulVector(): SoulVectorMirror {
  const declaration = {
    dimension: 'D13',
    axis: 'D13_SOUL',
    holder: 'HUMAN',
    status: 'UNKNOWN',
    evidenceDigest: null,
    omi: { perfection: 'NOT_REQUIRED', done: false },
    infinitePossibility: { holder: 'HUMAN', agentClaim: 'REFUSED', epistemic: 'SYMBOL' },
    agents: AGENTS.map((layer) => ({
      id: layer.id,
      instruction: layer.role,
      realization: 'MIRROR_NOT_SOUL' as const,
      execution: 'NOT_EXECUTED' as const,
    })),
    execution: 'NOT_EXECUTED',
    ledgerMutation: false,
    boundary: SOUL_VECTOR_BOUNDARY,
  } as const;
  return { ...declaration, mirrorDigest: soulVectorDigest(declaration) };
}

/** Admit one agent claim. Nothing in this function is performed. */
export function admitSoulVectorClaim(input: unknown): SoulVectorAdmission {
  const idle = {
    holder: 'HUMAN' as const,
    done: false as const,
    execution: 'NOT_EXECUTED' as const,
    ledgerMutation: false as const,
  };
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { ...idle, status: 'UNKNOWN', reason: 'CLAIM_REQUIRED', agentId: null };
  }
  const body = input as Record<string, unknown>;
  const agentId = typeof body.agentId === 'string' ? body.agentId.trim() : '';
  const claim = typeof body.claim === 'string' ? body.claim.trim() : '';
  if (agentId === 'soul' || claim === 'I_AM_THE_SOUL') {
    return { ...idle, status: 'DIVERGENT', reason: 'AGENT_IS_NOT_THE_SOUL', agentId: agentId || null };
  }
  if (!AGENT_IDS.has(agentId)) {
    return { ...idle, status: 'UNKNOWN', reason: 'AGENT_NOT_IN_THE_MIRROR', agentId: agentId || null };
  }
  if (claim === 'INFINITE_CREATION_REALIZED') {
    return { ...idle, status: 'DIVERGENT', reason: 'POSSIBILITY_IS_NOT_A_FACT', agentId };
  }
  if (claim === 'DONE') {
    return { ...idle, status: 'UNKNOWN', reason: 'UNFINISHED_IS_NOT_DONE', agentId };
  }
  if (claim === 'MIRROR') {
    return { ...idle, status: 'NOT_EXECUTED', reason: 'MIRROR_RECORDED', agentId };
  }
  return { ...idle, status: 'UNKNOWN', reason: 'CLAIM_NOT_ADMITTED', agentId };
}
