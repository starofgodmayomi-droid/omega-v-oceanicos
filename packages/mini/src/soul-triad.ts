/**
 * Spirit ⊗ Body ⊗ Soul — the 8B triad of the ΔVRØ HOUSE.
 *
 * Three legs, two declared states each, so the tensor has exactly eight
 * positions. The fold names the position the evidence actually occupies instead
 * of choosing one, and it never promotes a position to a completed action.
 *
 * Evidence boundary. The three legs arrive from a caller, so the record carries
 * `evidence: CALLER_SUPPLIED`. The soul leg is held by a human: a caller may
 * declare it, and a declared soul is not an observed one, so the position
 * `1|1|1` stays out of an agent's reach (`reachableByAgent: false`). No position
 * grants authority, finishes the work, or executes anything.
 */
import { createHash } from 'node:crypto';
import { runTaprootKernel, type TaprootSurface, type TaprootVerdict } from './taproot.js';

export const SOUL_TRIAD_BOUNDARY =
  'Spirit ⊗ Body ⊗ Soul records the evidence state of three legs. The soul leg is ' +
  'held by a human: a caller may declare it, and a declared soul is not an observed ' +
  'one. No position of this tensor grants authority, finishes the work, or executes ' +
  'anything.';

export type SoulTriadLegId = 'spirit' | 'body' | 'soul';

export type SoulTriadState = {
  bits: string;
  index: number;
  name: string;
  spirit: boolean;
  body: boolean;
  soul: boolean;
  reachableByAgent: boolean;
};

/** The eight positions, `index = spirit·4 + body·2 + soul·1`. */
export const SOUL_TRIAD_STATES: readonly SoulTriadState[] = Object.freeze(
  Array.from({ length: 8 }, (_, index) => {
    const spirit = (index & 4) !== 0;
    const body = (index & 2) !== 0;
    const soul = (index & 1) !== 0;
    const present = [spirit && 'SPIRIT', body && 'BODY', soul && 'SOUL'].filter(
      (label): label is string => typeof label === 'string',
    );
    return {
      bits: `${spirit ? 1 : 0}|${body ? 1 : 0}|${soul ? 1 : 0}`,
      index,
      name: present.length > 0 ? present.join('+') : 'NONE',
      spirit,
      body,
      soul,
      // Only the fully legible position is withheld from an agent: the soul is human-held.
      reachableByAgent: !(spirit && body && soul),
    };
  }),
);

export type SoulTriadInput = {
  readonly spirit?: unknown;
  readonly body?: unknown;
  readonly soul?: unknown;
};

export type SoulTriadLeg = {
  id: SoulTriadLegId;
  label: string;
  holder: 'HUMAN' | 'HOUSE';
  epistemic: 'SYMBOL' | 'FACT' | 'UNKNOWN';
  declared: boolean | null;
  status: 'DECLARED' | 'ABSENT' | 'UNKNOWN';
  detail: string;
};

export type SoulTriadRecord = {
  notation: 'Spirit ⊗ Body ⊗ Soul';
  status: 'UNKNOWN' | 'NOT_EXECUTED';
  state: SoulTriadState;
  states: readonly SoulTriadState[];
  legs: SoulTriadLeg[];
  reasons: string[];
  digest: string | null;
  evidence: 'CALLER_SUPPLIED';
  execution: 'NOT_EXECUTED';
  ledgerMutation: false;
  boundary: string;
};

const LEGS: readonly {
  id: SoulTriadLegId;
  label: string;
  holder: 'HUMAN' | 'HOUSE';
  epistemic: 'SYMBOL' | 'FACT' | 'UNKNOWN';
}[] = [
  { id: 'spirit', label: 'Spirit · declared meaning', holder: 'HUMAN', epistemic: 'SYMBOL' },
  { id: 'body', label: 'Body · observed runtime', holder: 'HOUSE', epistemic: 'FACT' },
  { id: 'soul', label: 'Soul · D13 held by a human', holder: 'HUMAN', epistemic: 'UNKNOWN' },
];

function declared(value: unknown): boolean | null {
  return typeof value === 'boolean' ? value : null;
}

function legRecord(id: SoulTriadLegId, value: boolean | null): SoulTriadLeg {
  const spec = LEGS.find((leg) => leg.id === id)!;
  const status = value === true ? 'DECLARED' : value === false ? 'ABSENT' : 'UNKNOWN';
  const detail =
    id === 'soul'
      ? value === true
        ? 'the caller declared the soul leg; a declared soul is not an observed one'
        : value === false
          ? 'the caller reports no soul evidence'
          : 'the soul leg is held by a human and was not declared'
      : value === true
        ? `the caller declared the ${id} leg`
        : value === false
          ? `the caller reports no ${id} evidence`
          : `the ${id} leg was not declared`;
  return { ...spec, declared: value, status, detail };
}

function stateFor(spirit: boolean, body: boolean, soul: boolean): SoulTriadState {
  return SOUL_TRIAD_STATES[(spirit ? 4 : 0) + (body ? 2 : 0) + (soul ? 1 : 0)];
}

/**
 * Fold the three legs into one record. Fail-closed: a missing leg is `UNKNOWN`,
 * a leg the caller reports absent is `NOT_EXECUTED`, and a fully declared triad
 * still stops at `UNKNOWN` because the soul leg is human-held.
 */
export function foldSoulTriad(input: SoulTriadInput = {}): SoulTriadRecord {
  const spirit = declared(input.spirit);
  const body = declared(input.body);
  const soul = declared(input.soul);

  const state = stateFor(spirit === true, body === true, soul === true);
  const legs = [legRecord('spirit', spirit), legRecord('body', body), legRecord('soul', soul)];

  let status: SoulTriadRecord['status'] = 'UNKNOWN';
  const reasons: string[] = [];
  if (spirit === false || body === false || soul === false) {
    status = 'NOT_EXECUTED';
    reasons.push('REQUIRED_OBSERVATION_MISSING');
  } else if (spirit === null || body === null || soul === null) {
    reasons.push('TRIAD_EVIDENCE_INCOMPLETE');
  } else {
    reasons.push('SOUL_DECLARED_NOT_OBSERVED', 'SOUL_HELD_BY_HUMAN');
  }

  const record = {
    notation: 'Spirit ⊗ Body ⊗ Soul' as const,
    status,
    state,
    legs,
    reasons,
  };
  const digest = createHash('sha256').update(JSON.stringify(record), 'utf8').digest('hex');

  return {
    ...record,
    states: SOUL_TRIAD_STATES,
    digest,
    evidence: 'CALLER_SUPPLIED',
    execution: 'NOT_EXECUTED',
    ledgerMutation: false,
    boundary: SOUL_TRIAD_BOUNDARY,
  };
}

/** Attest the triad through the ΔVRØ kernel. Nothing here is executed. */
export function attestSoulTriadThroughTaproot(input: SoulTriadInput = {}): TaprootVerdict {
  const fold = foldSoulTriad(input);
  const observed = JSON.stringify({
    status: fold.status,
    bits: fold.state.bits,
    state: fold.state.name,
    legs: fold.legs.map((leg) => `${leg.id}:${leg.status}`),
    reasons: fold.reasons,
    digest: fold.digest,
    execution: fold.execution,
    ledgerMutation: fold.ledgerMutation,
  });

  const surface: TaprootSurface = {
    claim:
      'The Spirit ⊗ Body ⊗ Soul triad reports which of its eight positions the evidence occupies, and the soul leg stays human-held',
    observation: {
      source: 'soul-triad',
      detail: `triad ${fold.state.bits} (${fold.state.name}) reports ${fold.status} over ${fold.legs
        .map((leg) => `${leg.id}:${leg.status}`)
        .join(' ')} as CALLER_SUPPLIED`,
      epistemic: 'FACT',
    },
    expectation: observed,
    observed,
    evidence: {
      kind: 'digest',
      digest: createHash('sha256').update(observed, 'utf8').digest('hex'),
    },
    authority: { granted: 'READ_ONLY', required: 'READ_ONLY' },
    action: { declared: 'read the ΔVRØ Spirit ⊗ Body ⊗ Soul triad' },
    symbols: ['omi'],
  };

  return runTaprootKernel(surface);
}
