import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { FastifyInstance } from 'fastify';
import {
  attestCentFlowRecord,
  runTaprootKernel,
  TAPROOT_ANCHORS,
  TAPROOT_BOUNDARY,
  TAPROOT_ENTITY,
  TAPROOT_LAYERS,
  TAPROOT_NOTATION,
  TAPROOT_STEPS,
  type TaprootStatus,
  type TaprootSurface,
} from '@oceanicos/mini';

/**
 * ΔVRØ Taproot Kernel — the five-step loop as an HTTP surface.
 *
 *   GET  /v1/taproot/kernel   the law: anchors, layers, order, and a live
 *                             self-check of the kernel over five fixtures.
 *   POST /v1/taproot/kernel   run one caller-supplied surface through
 *                             OBSERVE → VERIFY → AUTHORIZE → EXECUTE → REMEMBER.
 *
 * Neither route mutates the ledger, calls a model, or executes anything. The
 * GET's `status` is the self-check's verdict, not a claim that the kernel is
 * true; the POST's `status` is a verdict about the supplied record only.
 */

const sha256Hex = (value: string): string => createHash('sha256').update(value, 'utf8').digest('hex');

const TAPROOT_MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));

/**
 * Candidate directories containing bundled Taproot assets: checkout root
 * first, then packaged `dist/taproot`, then the current working directory.
 */
export function taprootCandidateDirs(
  moduleDir: string = TAPROOT_MODULE_DIR,
  cwd: string = process.cwd()
): string[] {
  return [
    path.resolve(moduleDir, '../../../taproot'),
    path.resolve(moduleDir, 'taproot'),
    path.resolve(cwd, 'taproot'),
  ];
}

/**
 * Resolves a Taproot artifact from the first candidate directory that exists.
 * A file missing there stays missing: falling through to the copy a past build
 * left in `dist` would report a stale handoff as VERIFIED.
 */
export function resolveTaprootFile(
  filename: string,
  candidateDirs: readonly string[] = taprootCandidateDirs()
): string | null {
  const dir = candidateDirs.find((candidate) => existsSync(candidate));
  if (!dir) return null;
  const file = path.join(dir, filename);
  return existsSync(file) ? file : null;
}

function readCentFlowAttestation() {
  let fileText: string | null = null;
  let declaredSha256: string | null = null;
  try {
    const sourcePath = resolveTaprootFile('DeltaVRO_Cent_Flow.mq5');
    const observationPath = resolveTaprootFile('delta-vro-cent-flow.observation.json');
    if (sourcePath && observationPath) {
      fileText = readFileSync(sourcePath, 'utf8');
      const observation = JSON.parse(readFileSync(observationPath, 'utf8'));
      declaredSha256 = typeof observation?.sha256 === 'string' ? observation.sha256 : null;
    }
  } catch {
    fileText = null;
    declaredSha256 = null;
  }
  return attestCentFlowRecord({ fileText, declaredSha256 });
}

/**
 * Taproot handoff state — the attributed runtime handoff recorded in
 * `taproot/state.json`.
 *
 * The file declares its own `state_hash`. A declaration is not evidence, so the
 * reader recomputes the digest over the canonical fields and compares. A file
 * whose declared hash does not match is DIVERGENT: the state is still returned
 * (a tampered file is a fact worth seeing), but it is never called VERIFIED.
 */
export type TaprootHandoffState = {
  kernel: string;
  bus: {
    mode: 'ASYNC' | 'SYNC';
    peer: string;
  };
  active_vector: string;
  hard_constraints: readonly string[];
  state_hash: string;
  next_finite_action: string;
};

export type TaprootHandoffRead =
  | { status: 'VERIFIED'; state: TaprootHandoffState; expected_hash: string; observed_hash: string }
  | {
      status: 'DIVERGENT';
      state: TaprootHandoffState;
      reason: 'STATE_HASH_MISMATCH';
      expected_hash: string;
      observed_hash: string;
    }
  | { status: 'UNKNOWN'; state: null; reason: 'STATE_FILE_UNREADABLE' | 'STATE_SCHEMA_INVALID' };

/**
 * The canonical form the handoff digest covers: every declared field except
 * `state_hash`, in a fixed order. Changing this shape changes every hash, so it
 * is versioned by the route contract rather than by convention.
 */
export function canonicalHandoffPayload(state: Omit<TaprootHandoffState, 'state_hash'>): string {
  return JSON.stringify({
    kernel: state.kernel,
    bus: { mode: state.bus.mode, peer: state.bus.peer },
    active_vector: state.active_vector,
    hard_constraints: [...state.hard_constraints],
    next_finite_action: state.next_finite_action,
  });
}

/** Recomputes the handoff digest for a parsed state object. */
export function handoffStateDigest(state: Omit<TaprootHandoffState, 'state_hash'>): string {
  return sha256Hex(canonicalHandoffPayload(state));
}

/** Validates a parsed `state.json` and recomputes its declared digest. */
export function verifyTaprootHandoffState(parsed: unknown): TaprootHandoffRead {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { status: 'UNKNOWN', state: null, reason: 'STATE_SCHEMA_INVALID' };
  }

  const value = parsed as Record<string, unknown>;
  const bus = value.bus;
  if (
    value.kernel !== '🌊ΔVRØ_Ω∞v' ||
    !bus ||
    typeof bus !== 'object' ||
    Array.isArray(bus) ||
    !['ASYNC', 'SYNC'].includes((bus as Record<string, unknown>).mode as string) ||
    typeof (bus as Record<string, unknown>).peer !== 'string' ||
    typeof value.active_vector !== 'string' ||
    !Array.isArray(value.hard_constraints) ||
    !value.hard_constraints.every((entry) => typeof entry === 'string') ||
    typeof value.state_hash !== 'string' ||
    typeof value.next_finite_action !== 'string'
  ) {
    return { status: 'UNKNOWN', state: null, reason: 'STATE_SCHEMA_INVALID' };
  }

  const state: TaprootHandoffState = {
    kernel: value.kernel,
    bus: {
      mode: (bus as Record<string, unknown>).mode as 'ASYNC' | 'SYNC',
      peer: (bus as Record<string, unknown>).peer as string,
    },
    active_vector: value.active_vector,
    hard_constraints: value.hard_constraints as readonly string[],
    state_hash: value.state_hash,
    next_finite_action: value.next_finite_action,
  };

  const { state_hash: declared, ...rest } = state;
  const expected_hash = declared.trim().toLowerCase();
  const observed_hash = handoffStateDigest(rest);

  if (!/^[0-9a-f]{64}$/.test(expected_hash) || expected_hash !== observed_hash) {
    return {
      status: 'DIVERGENT',
      state,
      reason: 'STATE_HASH_MISMATCH',
      expected_hash,
      observed_hash,
    };
  }

  return { status: 'VERIFIED', state, expected_hash, observed_hash };
}

/** Reads `taproot/state.json` and verifies its declared digest. */
export function readTaprootHandoffState(statePath?: string): TaprootHandoffRead {
  const configured =
    typeof statePath === 'string' ? statePath : process.env.OMEGA_TAPROOT_STATE_PATH?.trim();
  const resolvedPath = configured ? configured : resolveTaprootFile('state.json');
  if (!resolvedPath) {
    return { status: 'UNKNOWN', state: null, reason: 'STATE_FILE_UNREADABLE' };
  }
  try {
    const parsed = JSON.parse(readFileSync(resolvedPath, 'utf8')) as unknown;
    return verifyTaprootHandoffState(parsed);
  } catch {
    return { status: 'UNKNOWN', state: null, reason: 'STATE_FILE_UNREADABLE' };
  }
}

const FIXTURE_OBSERVED = 'the gate recomputed the digest and met the declared expectation';

function verifiedFixture(): TaprootSurface {
  return {
    claim: 'The taproot kernel attests a record',
    observation: { source: 'taproot-self-check', detail: 'fixture observed in process', epistemic: 'FACT' },
    expectation: FIXTURE_OBSERVED,
    observed: FIXTURE_OBSERVED,
    evidence: { kind: 'digest', digest: sha256Hex(FIXTURE_OBSERVED) },
    authority: { granted: 'READ_ONLY', required: 'READ_ONLY' },
    action: { declared: 'record the fixture' },
    symbols: ['omi'],
  };
}

type SelfCheckCase = {
  id: string;
  expected: TaprootStatus;
  observed: TaprootStatus;
  halt: string | null;
  matches: boolean;
};

export type TaprootSelfCheck = {
  status: 'VERIFIED' | 'DIVERGENT';
  cases: readonly SelfCheckCase[];
};

/** Runs the kernel over fixtures whose verdicts are known, at request time. */
export function runTaprootSelfCheck(): TaprootSelfCheck {
  const fixtures: Array<{ id: string; expected: TaprootStatus; surface: TaprootSurface }> = [
    { id: 'verified-record', expected: 'VERIFIED', surface: verifiedFixture() },
    {
      id: 'digest-mismatch',
      expected: 'DIVERGENT',
      surface: { ...verifiedFixture(), evidence: { kind: 'digest', digest: sha256Hex('a different payload') } },
    },
    {
      id: 'symbol-as-evidence',
      expected: 'DIVERGENT',
      surface: { ...verifiedFixture(), evidence: { kind: 'symbol', digest: sha256Hex(FIXTURE_OBSERVED) } },
    },
    {
      id: 'authority-absent',
      expected: 'NOT_EXECUTED',
      surface: { ...verifiedFixture(), authority: null },
    },
    {
      id: 'no-observation',
      expected: 'UNKNOWN',
      surface: { ...verifiedFixture(), observation: null },
    },
  ];

  const cases = fixtures.map((fixture) => {
    const verdict = runTaprootKernel(fixture.surface);
    return {
      id: fixture.id,
      expected: fixture.expected,
      observed: verdict.status,
      halt: verdict.halt,
      matches: verdict.status === fixture.expected,
    };
  });

  return { status: cases.every((entry) => entry.matches) ? 'VERIFIED' : 'DIVERGENT', cases };
}

function parseObject(body: unknown): Record<string, unknown> | null {
  return body && typeof body === 'object' && !Array.isArray(body)
    ? (body as Record<string, unknown>)
    : null;
}

export function registerTaprootRoutes(fastify: FastifyInstance): void {
  const kernelHandler = async () => {
    const selfCheck = runTaprootSelfCheck();
    return {
      success: true,
      notation: TAPROOT_NOTATION,
      entity: TAPROOT_ENTITY,
      status: selfCheck.status,
      order: TAPROOT_STEPS.map((step) => ({ step: step.id, layer: step.layer, anchor: step.anchor })),
      anchors: TAPROOT_ANCHORS,
      layers: TAPROOT_LAYERS,
      verdicts: ['VERIFIED', 'DIVERGENT', 'UNKNOWN', 'NOT_EXECUTED'],
      selfCheck,
      execution: 'NOT_EXECUTED',
      ledgerMutation: false,
      boundary: TAPROOT_BOUNDARY,
      observed_at: new Date().toISOString(),
    };
  };

  const runHandler = async (request: any, reply: any) => {
    const body = parseObject(request.body);
    if (!body) {
      return reply.status(400).send({
        success: false,
        status: 'UNKNOWN',
        error: 'SURFACE_REQUIRED',
        detail: 'POST a surface object: { claim, observation, observed, evidence, authority, action, symbols }.',
      });
    }
    const verdict = runTaprootKernel(body as unknown as TaprootSurface);
    return reply.status(200).send({ success: true, ...verdict, observed_at: new Date().toISOString() });
  };

  for (const routePath of ['/v1/taproot/kernel', '/api/v1/taproot/kernel', '/taproot/kernel']) {
    fastify.get(routePath, kernelHandler);
    fastify.post(routePath, runHandler);
  }

  const centFlowHandler = async (_request: unknown, reply: any) => {
    const attestation = readCentFlowAttestation();
    const handoff = readTaprootHandoffState();
    const observedAt = new Date().toISOString();
    if (attestation.status === 'DIVERGENT' || handoff.status === 'DIVERGENT') {
      return reply.status(422).send({
        success: false,
        notation: TAPROOT_NOTATION,
        ...attestation,
        status: 'DIVERGENT',
        error: handoff.status === 'DIVERGENT' ? 'STATE_HASH_MISMATCH' : attestation.reason ?? 'CENT_FLOW_DIVERGENT',
        centFlowStatus: attestation.status,
        handoff,
        observed_at: observedAt,
        boundary: 'File presence is not a trade. orderExecution stays NOT_EXECUTED.',
      });
    }
    if (attestation.fileState === 'UNKNOWN' || attestation.status !== 'VERIFIED' || handoff.status !== 'VERIFIED') {
      return reply.status(503).send({
        success: false,
        notation: TAPROOT_NOTATION,
        ...attestation,
        status: 'UNKNOWN',
        error:
          handoff.status !== 'VERIFIED'
            ? 'HANDOFF_STATE_UNAVAILABLE'
            : attestation.reason ?? 'CENT_FLOW_SOURCE_UNOBSERVED',
        reason: handoff.status !== 'VERIFIED' ? handoff.reason : attestation.reason,
        centFlowStatus: attestation.status,
        handoff,
        observed_at: observedAt,
        boundary: 'File presence is not a trade. orderExecution stays NOT_EXECUTED.',
      });
    }
    return reply.status(200).send({
      success: true,
      notation: TAPROOT_NOTATION,
      ...attestation,
      handoff,
      observed_at: observedAt,
      boundary: 'File presence is not a trade. orderExecution stays NOT_EXECUTED.',
    });
  };

  for (const routePath of ['/v1/taproot/cent-flow', '/api/v1/taproot/cent-flow', '/taproot/cent-flow']) {
    fastify.get(routePath, centFlowHandler);
  }

  const handoffStateHandler = async (_request: unknown, reply: any) => {
    const handoff = readTaprootHandoffState();

    if (handoff.status === 'DIVERGENT') {
      return reply.status(422).send({
        success: false,
        status: 'DIVERGENT',
        error: 'STATE_HASH_MISMATCH',
        expected_hash: handoff.expected_hash,
        observed_hash: handoff.observed_hash,
        declared_state: handoff.state,
        execution: 'NOT_EXECUTED',
        ledgerMutation: false,
        observed_at: new Date().toISOString(),
        boundary: 'The declared state_hash does not recompute. The handoff is reported, never verified.',
      });
    }

    if (handoff.status !== 'VERIFIED') {
      return reply.status(503).send({
        success: false,
        status: 'UNKNOWN',
        error: 'HANDOFF_STATE_UNAVAILABLE',
        reason: handoff.reason,
        execution: 'NOT_EXECUTED',
        ledgerMutation: false,
        observed_at: new Date().toISOString(),
      });
    }

    return {
      success: true,
      status: 'VERIFIED',
      ...handoff.state,
      state_hash_verified: true,
      recomputed_hash: handoff.observed_hash,
      execution: 'NOT_EXECUTED',
      ledgerMutation: false,
      observed_at: new Date().toISOString(),
      boundary: 'This handoff is attributed runtime state, not deployment or human authorization.',
    };
  };

  for (const routePath of ['/v1/taproot/state', '/api/v1/taproot/state', '/taproot/state']) {
    fastify.get(routePath, handoffStateHandler);
  }
}
