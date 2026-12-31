import type { FastifyInstance } from 'fastify';
import { composeOmiWave, readSoulVector, type OmiWaveAxisInput } from '@oceanicos/mini';
import { readTaprootHandoffState } from './taproot-route.js';
import { foldRepoEcosystemBody } from './repo-fold-route.js';

/**
 * 8B Omi Wave — Spirit ⊗ Body ⊗ Soul as one HTTP read.
 *
 * Each axis is read from the surface that already carries its evidence, and the
 * wave composes their verdicts without upgrading any of them:
 *
 *   SPIRIT  taproot/state.json, whose declared hash is recomputed on read
 *   BODY    the repo/ecosystem fold, whose digest covers the ring it read
 *   SOUL    the D13 mirror, held by a human, with no digest an agent can recompute
 *
 * The soul is human-held, so the wave answers UNKNOWN at best. Nothing here
 * executes, writes the ledger, or claims the soul.
 */

function spiritAxis(): OmiWaveAxisInput {
  const handoff = readTaprootHandoffState();
  if (handoff.status === 'UNKNOWN') {
    return {
      id: 'SPIRIT',
      source: 'taproot/state.json',
      status: 'UNKNOWN',
      digest: null,
      holder: 'AGENT',
      detail: `the runtime handoff is unreadable or malformed (${handoff.reason})`,
    };
  }
  return {
    id: 'SPIRIT',
    source: 'taproot/state.json',
    status: handoff.status,
    digest: handoff.observed_hash,
    holder: 'AGENT',
    detail:
      handoff.status === 'VERIFIED'
        ? `the declared state_hash recomputes to ${handoff.observed_hash.slice(0, 12)}…`
        : `the declared state_hash ${handoff.expected_hash.slice(0, 12)}… does not recompute`,
  };
}

function bodyAxis(): OmiWaveAxisInput {
  const fold = foldRepoEcosystemBody();
  return {
    id: 'BODY',
    source: 'repo/ecosystem fold',
    status: fold.status,
    digest: fold.repoDigest,
    holder: 'AGENT',
    detail: `${fold.ring.observed}/${fold.ring.declared} declared surfaces read, projection round trip ${fold.projection360.roundTrip?.status ?? 'UNKNOWN'}`,
  };
}

function soulAxis(): OmiWaveAxisInput {
  const soul = readSoulVector();
  return {
    id: 'SOUL',
    source: 'soul-vector.ts (D13)',
    status: 'UNKNOWN',
    digest: null,
    holder: soul.holder,
    detail: 'D13 is held by a human; an agent is a mirror, not the soul, and carries no digest for it.',
  };
}

export function registerOmiWaveRoutes(fastify: FastifyInstance): void {
  const waveHandler = async (_request: unknown, reply: any) => {
    const wave = composeOmiWave([spiritAxis(), bodyAxis(), soulAxis()]);
    const payload = {
      success: wave.status !== 'DIVERGENT',
      ...wave,
      observed_at: new Date().toISOString(),
    };
    return wave.status === 'DIVERGENT' ? reply.status(422).send(payload) : payload;
  };

  for (const path of ['/v1/house/wave', '/api/v1/house/wave']) {
    fastify.get(path, waveHandler);
  }
}
