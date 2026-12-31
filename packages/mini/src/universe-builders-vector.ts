import type { RepoUpgradeCompression } from './ecosystem-body-equation.ts';
import {
  mirrorRepositoryState,
  unknownMirrorObservation,
  type MirrorObservation,
  type MirrorRepositorySnapshot,
} from './mirror-worker.ts';
import { proposeRepositoryChange, type RepositoryChangeProposal } from './repo-builder.ts';

/**
 * Omi observes. Soul authorizes. `readSoulVector()` already holds that:
 * the human holds the soul, an agent claim of infinite creation is refused,
 * and execution stays NOT_EXECUTED. This module repeats that contract without
 * importing `soul-vector.ts`, because that file imports `./taproot.js` and
 * cannot load under type-stripping. The test checks the two stay the same.
 */
const SOUL_MINDSET = Object.freeze({
  holder: 'HUMAN' as const,
  agentClaim: 'REFUSED' as const,
  execution: 'NOT_EXECUTED' as const,
});

export const UNIVERSE_BUILDERS_VECTOR = 'universe.builders.v1' as const;

export type UniverseBuildersVector = {
  readonly id: typeof UNIVERSE_BUILDERS_VECTOR;
  readonly mindset: { readonly observe: 'omi'; readonly authorize: 'soul' };
  readonly soul: { readonly holder: 'HUMAN'; readonly agentClaim: 'REFUSED'; readonly execution: 'NOT_EXECUTED' };
  readonly status: 'MIRRORED' | 'UNKNOWN';
  readonly deployment: 'NOT_EXECUTED';
  readonly execution: 'NOT_EXECUTED';
  readonly asksFor: string;
  readonly upgradeId: string | null;
  readonly evidenceHash: string | null;
  readonly mirror: MirrorObservation;
  readonly proposal: RepositoryChangeProposal | null;
  readonly reason: string;
};

const DIGEST = /^[0-9a-f]{64}$/;

const soulMirror = () => SOUL_MINDSET;

const idle = (
  reason: string,
  mirror: MirrorObservation,
  upgradeId: string | null = null,
  evidenceHash: string | null = null,
): UniverseBuildersVector =>
  Object.freeze({
    id: UNIVERSE_BUILDERS_VECTOR,
    mindset: Object.freeze({ observe: 'omi' as const, authorize: 'soul' as const }),
    soul: soulMirror(),
    status: 'UNKNOWN' as const,
    deployment: 'NOT_EXECUTED' as const,
    execution: 'NOT_EXECUTED' as const,
    asksFor: 'Nothing. A vector without a legible review candidate does not ask the House to change.',
    upgradeId,
    evidenceHash,
    mirror,
    proposal: null,
    reason,
  });

/**
 * Mirror the House upgrade into one repo-builder proposal.
 * Omi requires a legible review candidate. Soul does not treat a deploy
 * request as authority. The proposal is not written and nothing is deployed.
 */
export function mirrorUniverseBuildersVector(input: {
  upgrade: RepoUpgradeCompression | null;
  repository?: MirrorRepositorySnapshot | null;
  deployRequested?: boolean;
}): UniverseBuildersVector {
  const mirror = input.repository
    ? mirrorRepositoryState(input.repository)
    : unknownMirrorObservation('no repository snapshot was supplied');

  if (input.deployRequested === true) {
    return idle(
      'Soul does not infer deployment authority. The vector stays NOT_EXECUTED.',
      mirror,
    );
  }

  const upgrade = input.upgrade;
  const selected = upgrade?.selected ?? null;
  if (
    !upgrade ||
    upgrade.execution !== 'NOT_EXECUTED' ||
    upgrade.authority !== 'compression-is-not-permission' ||
    !selected ||
    selected.kind !== 'review-verified-repo' ||
    !DIGEST.test(selected.evidenceHash)
  ) {
    return idle('Omi found no legible review-verified-repo candidate.', mirror);
  }

  const proposal = proposeRepositoryChange([
    {
      path: 'docs/universe-builders-vector.proposal.txt',
      content: [
        UNIVERSE_BUILDERS_VECTOR,
        `upgrade=${selected.id}`,
        `kind=${selected.kind}`,
        `evidence=${selected.evidenceHash}`,
        'deployment=NOT_EXECUTED',
        'authority=compression-is-not-permission',
        '',
      ].join('\n'),
    },
  ]);

  return Object.freeze({
    id: UNIVERSE_BUILDERS_VECTOR,
    mindset: Object.freeze({ observe: 'omi' as const, authorize: 'soul' as const }),
    soul: soulMirror(),
    status: 'MIRRORED' as const,
    deployment: 'NOT_EXECUTED' as const,
    execution: 'NOT_EXECUTED' as const,
    asksFor: `Review ${selected.id}. The repo-builder may hold the proposal. It may not write, merge, or deploy.`,
    upgradeId: selected.id,
    evidenceHash: selected.evidenceHash,
    mirror,
    proposal,
    reason: 'The House upgrade was mirrored. Selection is not permission and nothing was deployed.',
  });
}
