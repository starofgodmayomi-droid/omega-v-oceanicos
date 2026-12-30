import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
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

function readCentFlowAttestation() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
  let fileText: string | null = null;
  let declaredSha256: string | null = null;
  try {
    fileText = readFileSync(path.join(root, 'taproot', 'DeltaVRO_Cent_Flow.mq5'), 'utf8');
    const observation = JSON.parse(readFileSync(path.join(root, 'taproot', 'delta-vro-cent-flow.observation.json'), 'utf8'));
    declaredSha256 = typeof observation?.sha256 === 'string' ? observation.sha256 : null;
  } catch {
    fileText = null;
    declaredSha256 = null;
  }
  return attestCentFlowRecord({ fileText, declaredSha256 });
}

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
  | { status: 'VERIFIED'; state: TaprootHandoffState }
  | { status: 'DIVERGENT'; state: null; reason: 'STATE_HASH_MISMATCH' }
  | { status: 'UNKNOWN'; state: null; reason: 'STATE_FILE_UNREADABLE' | 'STATE_SCHEMA_INVALID' };

export function canonicalTaprootHandoffDigest(state: {
  kernel: string;
  bus: { mode: string; peer: string };
  active_vector: string;
  hard_constraints: readonly string[];
  next_finite_action: string;
}): string {
  return sha256Hex(JSON.stringify({
    kernel: state.kernel,
    bus: { mode: state.bus.mode, peer: state.bus.peer },
    active_vector: state.active_vector,
    hard_constraints: [...state.hard_constraints],
    next_finite_action: state.next_finite_action,
  }));
}

export function assessTaprootHandoff(parsed: unknown): TaprootHandoffRead {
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
    !/^[0-9a-f]{64}$/.test(value.state_hash) ||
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
  if (state.state_hash !== canonicalTaprootHandoffDigest(state)) {
    return { status: 'DIVERGENT', state: null, reason: 'STATE_HASH_MISMATCH' };
  }
  return { status: 'VERIFIED', state };
}

export function readTaprootHandoffState(): TaprootHandoffRead {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
  try {
    return assessTaprootHandoff(JSON.parse(readFileSync(path.join(root, 'taproot', 'state.json'), 'utf8')) as unknown);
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

  const centFlowHandler = async () => {
    const attestation = readCentFlowAttestation();
    const handoff = readTaprootHandoffState();
    return {
      success: attestation.fileState !== 'UNKNOWN',
      notation: TAPROOT_NOTATION,
      ...attestation,
      handoff,
      observed_at: new Date().toISOString(),
      boundary: 'File presence is not a trade. orderExecution stays NOT_EXECUTED.',
    };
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
        error: 'HANDOFF_STATE_DIVERGENT',
        reason: handoff.reason,
        execution: 'NOT_EXECUTED',
        ledgerMutation: false,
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
      });
    }
    return {
      success: true,
      status: 'VERIFIED',
      ...handoff.state,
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
