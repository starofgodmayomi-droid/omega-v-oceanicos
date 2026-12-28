/**
 * ΔVRØ Taproot Kernel — OCEANICOS Ω∞v
 *
 * Reality is final authority. The kernel attests a record; it never asserts a
 * truth and never performs the action it records.
 *
 *   OBSERVE → VERIFY → AUTHORIZE → EXECUTE → REMEMBER
 *
 * Every step is bound to one layer of the five-layer body (soul → hands) and to
 * one of the four anchors, so the anchors are mechanical checks rather than
 * slogans:
 *
 *   Ọríṣẹ́ Tó    God is enough        → no verdict is final. The kernel returns
 *                                     a record verdict (`VERIFIED` for this
 *                                     payload), never "TRUE", and every result
 *                                     carries its proof boundary.
 *   Omi          clean-water clarity  → a step whose evidence is not legible
 *                                     (no source, no detail) cannot pass.
 *   Ìwà          daily discipline     → authority is declared per run and never
 *                                     assumed; capability is not permission.
 *   Garri-in-Rice discernment         → symbols and dreams are welcome as
 *                                     creative meaning, but a symbol offered as
 *                                     evidence is DIVERGENT: the grain stays
 *                                     identifiable.
 *
 * Evidence boundary: `VERIFIED` here means the payload's digest recomputes and
 * its declared expectation was met. It is a statement about this local record,
 * not about deployment, a physical outcome, or human impact. `execution` is
 * always NOT_EXECUTED — the kernel records a declared action, it does not act.
 */
import { createHash } from 'node:crypto';

export const TAPROOT_NOTATION = 'ΔVRØ TAPROOT';
export const TAPROOT_ENTITY = 'OCEANICOS Ω∞v';

export const TAPROOT_BOUNDARY =
  'A VERIFIED taproot record means this payload is internally consistent: the ' +
  'digest recomputes and the declared expectation was met. It is not a claim ' +
  'about the world, a deployment, or a human outcome, and it executes nothing.';

export const TAPROOT_ANCHORS = Object.freeze([
  {
    id: 'orise-to',
    name: 'Ọríṣẹ́ Tó',
    gloss: 'God is enough',
    rule: 'No verdict is final: the kernel returns a record verdict and its boundary, never "TRUE".',
  },
  {
    id: 'omi',
    name: 'Omi',
    gloss: 'Clean-water clarity',
    rule: 'Evidence must be legible: a step without a source or a detail cannot pass.',
  },
  {
    id: 'iwa',
    name: 'Ìwà',
    gloss: 'Daily discipline over momentary choice',
    rule: 'Authority is declared per run and never assumed; capability is not permission.',
  },
  {
    id: 'garri-in-rice',
    name: 'Garri-in-Rice',
    gloss: 'Discernment',
    rule: 'Symbols may sit beside evidence as creative meaning; a symbol offered as evidence is DIVERGENT.',
  },
] as const);

export type TaprootAnchorId = (typeof TAPROOT_ANCHORS)[number]['id'];

export const TAPROOT_LAYERS = Object.freeze([
  { id: 'soul', name: 'Human Root', role: 'Intent, values, and the authority that is granted — never inferred.' },
  { id: 'mind', name: 'Immune System', role: 'KAI observes and refuses a known fraud pattern before anything runs.' },
  { id: 'voice', name: 'Muscle & Voice', role: 'The declared action and its composer; output stays subordinate to verification.' },
  { id: 'spine', name: 'Fastify Spine', role: 'The bounded gate on :5000 that recomputes evidence and fails closed.' },
  { id: 'hands', name: 'React Surface', role: 'The glass that mirrors a receipt and its uncertainty; not an authority source.' },
] as const);

export type TaprootLayerId = (typeof TAPROOT_LAYERS)[number]['id'];

export const TAPROOT_STEPS = Object.freeze([
  { id: 'OBSERVE', layer: 'mind', anchor: 'omi' },
  { id: 'VERIFY', layer: 'spine', anchor: 'garri-in-rice' },
  { id: 'AUTHORIZE', layer: 'soul', anchor: 'iwa' },
  { id: 'EXECUTE', layer: 'voice', anchor: 'orise-to' },
  { id: 'REMEMBER', layer: 'hands', anchor: 'orise-to' },
] as const);

export type TaprootStepId = (typeof TAPROOT_STEPS)[number]['id'];
export type TaprootStatus = 'VERIFIED' | 'UNKNOWN' | 'DIVERGENT' | 'NOT_EXECUTED';
export type TaprootAuthority = 'READ_ONLY' | 'AUTONOMOUS';
export type TaprootEpistemic = 'FACT' | 'INFERENCE' | 'SPECULATION' | 'SYMBOL';

const STEP_BY_ID = new Map(TAPROOT_STEPS.map((step) => [step.id, step]));

export type TaprootObservation = {
  source: string;
  detail: string;
  epistemic?: TaprootEpistemic;
};

export type TaprootEvidence = {
  kind: string;
  digest: string | null;
};

export type TaprootSurface = {
  claim: string;
  observation?: TaprootObservation | null;
  expectation?: string | null;
  observed?: string | null;
  evidence?: TaprootEvidence | null;
  authority?: { granted?: string; required?: string } | null;
  action?: { declared: string; performed?: boolean } | null;
  symbols?: readonly string[];
};

export type TaprootStepRecord = {
  step: TaprootStepId;
  layer: TaprootLayerId;
  anchor: TaprootAnchorId;
  status: TaprootStatus;
  detail: string;
};

export type TaprootVerdict = {
  notation: typeof TAPROOT_NOTATION;
  entity: typeof TAPROOT_ENTITY;
  status: TaprootStatus;
  steps: readonly TaprootStepRecord[];
  halt: TaprootStepId | null;
  reason: string | null;
  meaning: {
    symbols: readonly string[];
    authority: 'CREATIVE_MEANING';
    note: string;
  };
  execution: 'NOT_EXECUTED';
  ledgerMutation: false;
  anchorDigest: string | null;
  boundary: string;
};

const AUTHORITY_ORDER: readonly TaprootAuthority[] = ['READ_ONLY', 'AUTONOMOUS'];
const SYMBOLIC_EVIDENCE_KINDS = new Set(['symbol', 'symbols', 'dream', 'dreams', 'metaphor', 'myth']);

const sha256Hex = (value: string): string => createHash('sha256').update(value, 'utf8').digest('hex');

const asAuthority = (value: unknown): TaprootAuthority | null =>
  value === 'READ_ONLY' || value === 'AUTONOMOUS' ? value : null;

const authoritySatisfies = (granted: TaprootAuthority, required: TaprootAuthority): boolean =>
  AUTHORITY_ORDER.indexOf(granted) >= AUTHORITY_ORDER.indexOf(required);

/** Canonical payload: fixed key order, so the digest is reproducible. */
function canonicalPayload(surface: TaprootSurface): string {
  return JSON.stringify([
    surface.claim,
    surface.observation ? [surface.observation.source, surface.observation.detail, surface.observation.epistemic ?? null] : null,
    surface.expectation ?? null,
    surface.observed ?? null,
    surface.evidence ? [surface.evidence.kind, surface.evidence.digest] : null,
    surface.authority ? [surface.authority.granted ?? null, surface.authority.required ?? null] : null,
    surface.action ? [surface.action.declared, surface.action.performed === true] : null,
    [...(surface.symbols ?? [])],
  ]);
}

/**
 * Run one surface through the five-step taproot loop.
 *
 * The order is fixed and fail-closed: the first step that cannot pass halts the
 * record, the remaining steps are recorded as not reached, and nothing is
 * remembered. `EXECUTE` is always NOT_EXECUTED — the kernel records the declared
 * action and returns the digest a caller may use as a receipt.
 */
export function runTaprootKernel(surface: TaprootSurface): TaprootVerdict {
  const steps: TaprootStepRecord[] = [];
  const symbols = [...(surface.symbols ?? [])].filter((symbol) => typeof symbol === 'string' && symbol.trim().length > 0);

  const record = (id: TaprootStepId, status: TaprootStatus, detail: string) => {
    const step = STEP_BY_ID.get(id)!;
    steps.push({ step: id, layer: step.layer, anchor: step.anchor, status, detail });
  };

  const finish = (
    status: TaprootStatus,
    halt: TaprootStepId | null,
    reason: string | null,
    anchorDigest: string | null
  ): TaprootVerdict => {
    for (const step of TAPROOT_STEPS) {
      if (steps.some((entry) => entry.step === step.id)) continue;
      steps.push({
        step: step.id,
        layer: step.layer,
        anchor: step.anchor,
        status: 'NOT_EXECUTED',
        detail: halt ? `Not reached: the record halted at ${halt}.` : 'Not reached.',
      });
    }
    return {
      notation: TAPROOT_NOTATION,
      entity: TAPROOT_ENTITY,
      status,
      steps,
      halt,
      reason,
      meaning: {
        symbols,
        authority: 'CREATIVE_MEANING',
        note: 'Dreams and symbols are carried as creative meaning. They are never evidence and never raise a verdict.',
      },
      execution: 'NOT_EXECUTED',
      ledgerMutation: false,
      anchorDigest,
      boundary: TAPROOT_BOUNDARY,
    };
  };

  // ── OBSERVE · mind · Omi ────────────────────────────────────────────────
  const claim = typeof surface.claim === 'string' ? surface.claim.trim() : '';
  if (!claim) {
    record('OBSERVE', 'UNKNOWN', 'Nothing was claimed, so there is nothing to observe.');
    return finish('UNKNOWN', 'OBSERVE', 'CLAIM_REQUIRED', null);
  }

  const observation = surface.observation ?? null;
  if (!observation) {
    record('OBSERVE', 'UNKNOWN', 'A claim alone is not an observation; no source was supplied.');
    return finish('UNKNOWN', 'OBSERVE', 'OBSERVATION_REQUIRED', null);
  }

  const source = typeof observation.source === 'string' ? observation.source.trim() : '';
  const detail = typeof observation.detail === 'string' ? observation.detail.trim() : '';
  if (!source || !detail) {
    record('OBSERVE', 'UNKNOWN', 'Omi: the observation is not legible — it needs a source and a detail.');
    return finish('UNKNOWN', 'OBSERVE', 'OBSERVATION_ILLEGIBLE', null);
  }

  const epistemic = observation.epistemic ?? 'FACT';
  if (epistemic === 'SYMBOL') {
    record(
      'OBSERVE',
      'DIVERGENT',
      'Garri-in-Rice: a symbol was offered as an observation. It is kept as creative meaning, not evidence.'
    );
    return finish('DIVERGENT', 'OBSERVE', 'SYMBOL_IS_NOT_OBSERVATION', null);
  }

  record('OBSERVE', 'VERIFIED', `Observed from ${source} as ${epistemic}: ${detail}`);

  // ── VERIFY · spine · Garri-in-Rice ──────────────────────────────────────
  const evidence = surface.evidence ?? null;
  const observed = typeof surface.observed === 'string' ? surface.observed : '';
  const digest = typeof evidence?.digest === 'string' ? evidence.digest.trim().toLowerCase() : '';
  if (!evidence || !digest) {
    record('VERIFY', 'UNKNOWN', 'No evidence digest was supplied, so nothing can be recomputed.');
    return finish('UNKNOWN', 'VERIFY', 'EVIDENCE_REQUIRED', null);
  }
  if (SYMBOLIC_EVIDENCE_KINDS.has(evidence.kind.trim().toLowerCase())) {
    record(
      'VERIFY',
      'DIVERGENT',
      `Garri-in-Rice: "${evidence.kind}" is creative meaning, not evidence. The grain must stay identifiable.`
    );
    return finish('DIVERGENT', 'VERIFY', 'SYMBOL_IS_NOT_EVIDENCE', null);
  }
  if (!observed) {
    record('VERIFY', 'UNKNOWN', 'The observed payload is empty, so its digest cannot recompute.');
    return finish('UNKNOWN', 'VERIFY', 'OBSERVED_REQUIRED', null);
  }
  const recomputed = sha256Hex(observed);
  if (recomputed !== digest) {
    record(
      'VERIFY',
      'DIVERGENT',
      `Digest mismatch: expected ${digest.slice(0, 12)}…, recomputed ${recomputed.slice(0, 12)}….`
    );
    return finish('DIVERGENT', 'VERIFY', 'DIGEST_MISMATCH', null);
  }
  if (typeof surface.expectation === 'string' && surface.expectation !== observed) {
    record('VERIFY', 'DIVERGENT', 'Expected ≠ Observed: the payload does not match its declared expectation.');
    return finish('DIVERGENT', 'VERIFY', 'EXPECTATION_MISMATCH', null);
  }
  record('VERIFY', 'VERIFIED', 'The SHA-256 digest recomputes and the declared expectation was met.');

  // ── AUTHORIZE · soul · Ìwà ──────────────────────────────────────────────
  const performed = surface.action?.performed === true;
  const required = asAuthority(surface.authority?.required) ?? (performed ? 'AUTONOMOUS' : 'READ_ONLY');
  const granted = asAuthority(surface.authority?.granted);
  if (!granted) {
    record('AUTHORIZE', 'NOT_EXECUTED', 'Ìwà: no authority was declared. Authority is granted per run, never assumed.');
    return finish('NOT_EXECUTED', 'AUTHORIZE', 'AUTHORITY_REQUIRED', null);
  }
  if (!authoritySatisfies(granted, required)) {
    record('AUTHORIZE', 'NOT_EXECUTED', `Granted ${granted} is below the required ${required}. Nothing is executed.`);
    return finish('NOT_EXECUTED', 'AUTHORIZE', 'AUTHORITY_INSUFFICIENT', null);
  }
  record('AUTHORIZE', 'VERIFIED', `Granted ${granted} meets the required ${required}.`);

  // ── EXECUTE · voice · Ọríṣẹ́ Tó ──────────────────────────────────────────
  const declared = surface.action?.declared?.trim();
  record(
    'EXECUTE',
    'NOT_EXECUTED',
    declared
      ? `Kernel boundary: the declared action "${declared}" is recorded, not performed.`
      : 'Kernel boundary: no action was declared, and the kernel performs none.'
  );

  // ── REMEMBER · hands · Ọríṣẹ́ Tó ─────────────────────────────────────────
  const anchorDigest = sha256Hex(canonicalPayload(surface));
  record('REMEMBER', 'VERIFIED', `Evidence remembered as ${anchorDigest.slice(0, 12)}… for this record only.`);

  return finish('VERIFIED', null, null, anchorDigest);
}

export type CentFlowAttestation = {
  fileState: 'OBSERVED' | 'UNKNOWN' | 'DIVERGENT';
  orderExecution: 'NOT_EXECUTED';
  mt5Compile: 'NOT_EXECUTED';
  brokerRuntime: 'UNKNOWN';
  ledgerMutation: false;
  execution: 'NOT_EXECUTED';
  status: TaprootStatus;
  reason: string | null;
  fileSha256: string | null;
  verdict: TaprootVerdict | null;
};

/**
 * Attest the DeltaVRO cent-flow source as a taproot record.
 * VERIFIED means the file digest matches the declared digest and the kernel
 * sentence recomputes. It does not compile MetaTrader and it does not send an order.
 */
export function attestCentFlowRecord(input: {
  fileText: string | null;
  declaredSha256: string | null;
}): CentFlowAttestation {
  const idle = {
    orderExecution: 'NOT_EXECUTED' as const,
    mt5Compile: 'NOT_EXECUTED' as const,
    brokerRuntime: 'UNKNOWN' as const,
    ledgerMutation: false as const,
    execution: 'NOT_EXECUTED' as const,
  };
  if (typeof input.fileText !== 'string' || !input.declaredSha256?.trim()) {
    return {
      ...idle,
      fileState: 'UNKNOWN',
      status: 'UNKNOWN',
      reason: 'CENT_FLOW_SOURCE_UNOBSERVED',
      fileSha256: null,
      verdict: null,
    };
  }
  const fileSha256 = sha256Hex(input.fileText);
  if (fileSha256 !== input.declaredSha256.trim().toLowerCase()) {
    return {
      ...idle,
      fileState: 'DIVERGENT',
      status: 'DIVERGENT',
      reason: 'FILE_DIGEST_MISMATCH',
      fileSha256,
      verdict: null,
    };
  }
  const observed = `taproot/DeltaVRO_Cent_Flow.mq5 sha256=${fileSha256} orderExecution=NOT_EXECUTED`;
  const verdict = runTaprootKernel({
    claim: 'The DeltaVRO cent-flow expert source is present and no order was sent',
    observation: {
      source: 'taproot/DeltaVRO_Cent_Flow.mq5',
      detail: 'File bytes were read in this process. MetaTrader and the broker were not attached.',
      epistemic: 'FACT',
    },
    expectation: observed,
    observed,
    evidence: { kind: 'digest', digest: sha256Hex(observed) },
    authority: { granted: 'READ_ONLY', required: 'READ_ONLY' },
    action: { declared: 'record the source; do not send a broker order', performed: false },
    symbols: ['🌊'],
  });
  return {
    ...idle,
    fileState: 'OBSERVED',
    status: verdict.status,
    reason: verdict.reason,
    fileSha256,
    verdict,
  };
}
