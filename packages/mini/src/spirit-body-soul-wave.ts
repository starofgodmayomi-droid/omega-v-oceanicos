import { createHash } from 'node:crypto';
import {
  ECOSYSTEM_BODY_EQUATION_ID,
  ECOSYSTEM_BODY_EQUATION_SOURCE,
  ECOSYSTEM_BODY_REALITY,
  compressRepoEquation,
  expandRepoEquation,
  reconcileOutwardExpansionAsync,
  type EquationBody,
  type EquationExpansion,
  type EquationHalt,
  type EquationIssue,
  type EquationMemoryEntry,
  type OutwardReconciliation,
  type OutwardSurface,
  type RepoOutwardRole,
  type RepoSurfaceObservation,
} from './ecosystem-body-equation.js';

/**
 * 8B Omi Wave — Spirit ⊗ Body ⊗ Soul.
 *
 * The three axes are a declared projection of the same outward ring the repo
 * equation already reads, not an inference:
 *
 *   spirit = contract                  the written law
 *   body   = kernel · api · web · cli  what runs
 *   soul   = docs · skill · test       what remembers and guides
 *
 * Each axis is folded by the same equation, so a wave inherits its containment,
 * its Evidence = ∅ halt, and its refusal to call compression permission. The wave
 * digest is the fold of the three axis digests; the wave is expandable only when
 * every axis body still matches its own digest.
 *
 * Spirit here is the law read as bytes from disk. It is not a claim of
 * consciousness, spiritual fact, authority or consent, and nothing is executed.
 */
export const SPIRIT_BODY_SOUL_LAW = 'omega.spirit-body-soul-wave.v1' as const;

export const WAVE_AXIS_ROLES = Object.freeze({
  spirit: Object.freeze(['contract'] as const),
  body: Object.freeze(['kernel', 'api', 'web', 'cli'] as const),
  soul: Object.freeze(['docs', 'skill', 'test'] as const),
});

export type WaveAxis = keyof typeof WAVE_AXIS_ROLES;

export const WAVE_AXES: readonly WaveAxis[] = Object.freeze(['spirit', 'body', 'soul'] as const);

export type WaveAxisBody = {
  readonly axis: WaveAxis;
  readonly roles: readonly RepoOutwardRole[];
  readonly paths: readonly string[];
  readonly status: EquationBody['status'];
  readonly digest: string;
  readonly memory: readonly EquationMemoryEntry[];
  readonly halt: EquationHalt | null;
};

export type WaveBody = {
  readonly law: typeof SPIRIT_BODY_SOUL_LAW;
  readonly source: typeof ECOSYSTEM_BODY_EQUATION_SOURCE;
  readonly reality: typeof ECOSYSTEM_BODY_REALITY;
  readonly status: EquationBody['status'];
  readonly axes: Readonly<Record<WaveAxis, WaveAxisBody>>;
  readonly digest: string;
  readonly halt: (EquationHalt & { readonly axis: WaveAxis }) | null;
};

export type WaveCompression = {
  readonly status: EquationBody['status'] | 'INVALID';
  readonly body: WaveBody | null;
  readonly issues: readonly EquationIssue[];
};

export type WaveExpansion = {
  readonly status: 'EXPANDED' | 'INVALID';
  readonly entries: readonly EquationMemoryEntry[];
  readonly axes: Readonly<Record<WaveAxis, EquationExpansion>> | null;
  readonly digest: string | null;
  readonly digestMatches: boolean;
  readonly issues: readonly EquationIssue[];
};

export type WaveReconciliation = {
  readonly status: OutwardReconciliation['status'];
  readonly compared: number;
  readonly axes: Readonly<Record<WaveAxis, OutwardReconciliation['status']>>;
  readonly issues: readonly EquationIssue[];
};

const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex');

const axisOf = (role: RepoOutwardRole): WaveAxis | null => {
  for (const axis of WAVE_AXES) {
    if ((WAVE_AXIS_ROLES[axis] as readonly string[]).includes(role)) return axis;
  }
  return null;
};

const waveDigestOf = (digests: Record<WaveAxis, string>): string =>
  sha256(
    JSON.stringify({
      law: SPIRIT_BODY_SOUL_LAW,
      axes: { spirit: digests.spirit, body: digests.body, soul: digests.soul },
    }),
  );

const issue = (code: EquationIssue['code'], field: string, message: string): EquationIssue => ({
  code,
  field,
  message,
});

/** Declared projection of the outward ring onto the three axes. */
export function partitionRing(
  ring: readonly OutwardSurface[],
): Record<WaveAxis, OutwardSurface[]> {
  const partition: Record<WaveAxis, OutwardSurface[]> = { spirit: [], body: [], soul: [] };
  for (const surface of ring) {
    const axis = axisOf(surface.role);
    if (axis) partition[axis].push(surface);
  }
  return partition;
}

const emptyAxis = (axis: WaveAxis): EquationIssue[] => [
  issue('EMPTY_BODY', `axes.${axis}`, `${axis} has no surface on the outward ring`),
];

/**
 * Fold each axis through the equation and combine the three digests.
 * A shape error refuses the whole wave; a semantic halt keeps the verified
 * prefix of each axis and names the first halted axis.
 */
export function compressSpiritBodySoulWave(
  observed: readonly RepoSurfaceObservation[],
): WaveCompression {
  const byAxis: Record<WaveAxis, RepoSurfaceObservation[]> = { spirit: [], body: [], soul: [] };
  const unplaced: EquationIssue[] = [];
  for (const surface of observed) {
    const axis = axisOf(surface.role);
    if (!axis) {
      unplaced.push(issue('INVALID_ROLE', surface.id, 'role is not on any wave axis'));
      continue;
    }
    byAxis[axis].push(surface);
  }
  if (unplaced.length) {
    return { status: 'INVALID', body: null, issues: Object.freeze(unplaced) };
  }

  const axes: Partial<Record<WaveAxis, WaveAxisBody>> = {};
  const digests: Partial<Record<WaveAxis, string>> = {};
  let halt: (EquationHalt & { readonly axis: WaveAxis }) | null = null;

  for (const axis of WAVE_AXES) {
    if (byAxis[axis].length === 0) {
      return { status: 'INVALID', body: null, issues: Object.freeze(emptyAxis(axis)) };
    }
    const fold = compressRepoEquation(byAxis[axis]);
    if (fold.status === 'INVALID' || !fold.body) {
      return { status: 'INVALID', body: null, issues: fold.issues };
    }
    axes[axis] = Object.freeze({
      axis,
      roles: WAVE_AXIS_ROLES[axis],
      paths: Object.freeze(byAxis[axis].map((surface) => surface.path)),
      status: fold.body.status,
      digest: fold.body.digest,
      memory: fold.body.memory,
      halt: fold.body.halt,
    });
    digests[axis] = fold.body.digest;
    if (!halt && fold.body.halt) {
      halt = Object.freeze({ ...fold.body.halt, axis });
    }
  }

  const complete = axes as Record<WaveAxis, WaveAxisBody>;
  const status: EquationBody['status'] = halt ? 'HALTED' : 'COMPRESSED';
  const body: WaveBody = Object.freeze({
    law: SPIRIT_BODY_SOUL_LAW,
    source: ECOSYSTEM_BODY_EQUATION_SOURCE,
    reality: ECOSYSTEM_BODY_REALITY,
    status,
    axes: Object.freeze(complete),
    digest: waveDigestOf(digests as Record<WaveAxis, string>),
    halt,
  });
  return { status, body, issues: Object.freeze([]) };
}

const unwrapWave = (input: unknown): unknown => {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) return input;
  const record = input as Record<string, unknown>;
  if (typeof record.wave === 'object' && record.wave !== null) return record.wave;
  if (typeof record.body === 'object' && record.body !== null) return record.body;
  return input;
};

const invalidWaveExpansion = (issues: readonly EquationIssue[]): WaveExpansion => ({
  status: 'INVALID',
  entries: Object.freeze([]),
  axes: null,
  digest: null,
  digestMatches: false,
  issues: Object.freeze([...issues]),
});

/**
 * Restore the three axes. Every axis body is re-checked by the equation's own
 * expansion, then the combined digest must equal the fold of the axis digests.
 */
export function expandSpiritBodySoulWave(input: unknown): WaveExpansion {
  const candidate = unwrapWave(input);
  if (typeof candidate !== 'object' || candidate === null || Array.isArray(candidate)) {
    return invalidWaveExpansion([
      issue('INVALID_COMPRESSED_BODY', '$', 'wave body must be an object'),
    ]);
  }
  const record = candidate as Record<string, unknown>;
  if (record.law !== SPIRIT_BODY_SOUL_LAW) {
    return invalidWaveExpansion([
      issue('UNKNOWN_LAW', '$.law', `law must be ${SPIRIT_BODY_SOUL_LAW}`),
    ]);
  }
  const axesInput = record.axes;
  if (typeof axesInput !== 'object' || axesInput === null || Array.isArray(axesInput)) {
    return invalidWaveExpansion([
      issue('INVALID_COMPRESSED_BODY', '$.axes', 'axes must be an object'),
    ]);
  }

  const axes: Partial<Record<WaveAxis, EquationExpansion>> = {};
  const digests: Partial<Record<WaveAxis, string>> = {};
  const issues: EquationIssue[] = [];

  for (const axis of WAVE_AXES) {
    const value = (axesInput as Record<string, unknown>)[axis];
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      issues.push(
        issue('INVALID_COMPRESSED_BODY', `$.axes.${axis}`, `${axis} axis must be an object`),
      );
      continue;
    }
    const axisRecord = value as Record<string, unknown>;
    const expanded = expandRepoEquation({
      law: ECOSYSTEM_BODY_EQUATION_ID,
      source: ECOSYSTEM_BODY_EQUATION_SOURCE,
      reality: ECOSYSTEM_BODY_REALITY,
      status: axisRecord.status,
      memory: axisRecord.memory,
      halt: axisRecord.halt,
      digest: axisRecord.digest,
    });
    if (expanded.status !== 'EXPANDED' || !expanded.digest) {
      issues.push(
        ...expanded.issues.map((item) => ({
          ...item,
          field: `$.axes.${axis}${item.field.replace('$', '')}`,
        })),
      );
      continue;
    }
    axes[axis] = expanded;
    digests[axis] = expanded.digest;
  }

  if (issues.length) return invalidWaveExpansion(issues);

  const complete = axes as Record<WaveAxis, EquationExpansion>;
  const digest = waveDigestOf(digests as Record<WaveAxis, string>);
  if (record.digest !== digest) {
    return invalidWaveExpansion([
      issue('DIGEST_MISMATCH', '$.digest', 'wave digest does not match the three axis digests'),
    ]);
  }

  return {
    status: 'EXPANDED',
    entries: Object.freeze([
      ...complete.spirit.entries,
      ...complete.body.entries,
      ...complete.soul.entries,
    ]),
    axes: Object.freeze(complete),
    digest,
    digestMatches: true,
    issues: Object.freeze([]),
  };
}

/**
 * Re-read every expanded path from disk, one axis at a time, and combine the
 * verdicts. One divergent axis makes the whole wave DIVERGENT.
 */
export async function reconcileSpiritBodySoulWaveAsync(
  root: string,
  expansion: WaveExpansion,
): Promise<WaveReconciliation> {
  if (expansion.status !== 'EXPANDED' || !expansion.axes) {
    return {
      status: 'INVALID',
      compared: 0,
      axes: Object.freeze({ spirit: 'INVALID', body: 'INVALID', soul: 'INVALID' }),
      issues: expansion.issues,
    };
  }
  const axes: Partial<Record<WaveAxis, OutwardReconciliation['status']>> = {};
  const issues: EquationIssue[] = [];
  let compared = 0;
  for (const axis of WAVE_AXES) {
    const reconciled = await reconcileOutwardExpansionAsync(root, expansion.axes[axis]);
    axes[axis] = reconciled.status;
    compared += reconciled.compared;
    issues.push(
      ...reconciled.issues.map((item) => ({
        ...item,
        field: `axes.${axis}${item.field.replace('$', '')}`,
      })),
    );
  }
  const verdicts = WAVE_AXES.map((axis) => axes[axis]);
  const status: OutwardReconciliation['status'] = verdicts.includes('DIVERGENT')
    ? 'DIVERGENT'
    : verdicts.includes('UNKNOWN')
      ? 'UNKNOWN'
      : verdicts.includes('INVALID')
        ? 'INVALID'
        : 'VERIFIED';
  return {
    status,
    compared,
    axes: Object.freeze(axes as Record<WaveAxis, OutwardReconciliation['status']>),
    issues: Object.freeze(issues),
  };
}
