import type { FastifyInstance } from 'fastify';
import { AttestationService } from '@oceanicos/attestation';
import type { Attestation } from '@oceanicos/types';
import {
  authoritySatisfies,
  compressTowardUpgrade,
  deriveAuthorityLevel,
  executeElion,
  getLastModelObservation,
  requiredAuthorityFor,
  expectedOutcomeFor,
  reconcileEvidence,
  scanIntent,
  sha256Hex,
  verifyOmega,
  type AuthorityLevel,
} from './invisible-computer.js';
import type { KaiMemoryStore, KaiMemoryRecord, OmegaContract } from './kai-memory.js';

type JsonError = (reply: any, status: number, error: string, extra?: Record<string, unknown>) => unknown;

const MAX_INTENT_LENGTH = 2000;
const MIN_ATTESTATION_KEY_LENGTH = 32;

type ExecutionAttestationStatus = 'SIGNED' | 'NOT_CONFIGURED' | 'KEY_TOO_WEAK' | 'NOT_ELIGIBLE';

async function extractOllamaModelNames(url: string, timeoutMs: number): Promise<string[] | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) return null;
    const data: unknown = await res.json();
    const models = (data as { models?: unknown } | null)?.models;
    if (!Array.isArray(models)) return null;
    return models
      .map((entry) => {
        const record = entry as { name?: unknown; model?: unknown } | null;
        if (typeof record?.name === 'string' && record.name.trim()) return record.name.trim();
        if (typeof record?.model === 'string' && record.model.trim()) return record.model.trim();
        return null;
      })
      .filter((name): name is string => Boolean(name));
  } catch {
    return null;
  }
}

function matchesOllamaModel(models: string[], target: string): boolean {
  const normalizedTarget = target.trim().toLowerCase();
  if (!normalizedTarget) return false;
  return models.some((candidate) => {
    const lower = candidate.toLowerCase();
    return lower === normalizedTarget || (!normalizedTarget.includes(':') && lower === `${normalizedTarget}:latest`);
  });
}

function attestExecution(input: {
  status: string;
  evidenceHash: string | null;
  contractId: string | null;
  checks: Array<{ passed: boolean }>;
  signingKey: string | undefined;
}): { status: ExecutionAttestationStatus; attestation: Attestation | null } {
  if (
    input.status !== 'VERIFIED' ||
    !input.evidenceHash ||
    !input.contractId ||
    input.checks.length === 0
  ) {
    return { status: 'NOT_ELIGIBLE', attestation: null };
  }
  if (!input.signingKey) return { status: 'NOT_CONFIGURED', attestation: null };
  if (input.signingKey.length < MIN_ATTESTATION_KEY_LENGTH) {
    return { status: 'KEY_TOO_WEAK', attestation: null };
  }

  const passedChecks = input.checks.filter((check) => check.passed).length;
  const service = new AttestationService({
    signingKey: input.signingKey,
    algorithm: 'HMAC-SHA256',
  });
  const attestation = service.attest({
    id: input.contractId,
    observationId: input.evidenceHash,
    timestamp: new Date().toISOString(),
    summary: {
      passed: true,
      confidence: passedChecks / input.checks.length,
      rulesApplied: input.checks.length,
      rulesPassed: passedChecks,
      rulesFailed: input.checks.length - passedChecks,
    },
    ruleVersions: { 'omega-execution': 'v1' },
    status: 'completed',
  });
  return { status: 'SIGNED', attestation };
}

export type ExecutionStep = {
  actor: 'KAI' | 'ELION' | 'OMEGA';
  phase: 'OBSERVE' | 'EXECUTE' | 'VERIFY' | 'REMEMBER';
  status: string;
  detail: string;
  at: string;
  elapsedMs: number;
};

function parseObject(body: unknown): Record<string, unknown> | null {
  return body && typeof body === 'object' && !Array.isArray(body)
    ? (body as Record<string, unknown>)
    : null;
}

/**
 * POST /api/execute — the Invisible Online Computer loop.
 *
 *   KAI observe → ELION execute → OMEGA verify → KAI remember → return
 *
 * A blocked intent (DIVERGENT) or an unverifiable output (UNKNOWN) is a
 * successful HTTP response carrying a verdict, not an HTTP failure.
 */
export type ExecuteRouteOptions = {
  onEvent?: (event: string, data: Record<string, unknown>) => void;
};

export function registerExecuteRoute(
  fastify: FastifyInstance,
  store: KaiMemoryStore,
  jsonError: JsonError,
  attestationSigningKey?: string,
  options: ExecuteRouteOptions = {}
): void {
  const executeHandler = async (request: any, reply: any) => {
    const body = parseObject(request.body);
    if (!body) return jsonError(reply, 400, 'INTENT_REQUIRED');
    const intent = typeof body.intent === 'string' ? body.intent.trim() : '';
    if (!intent) return jsonError(reply, 400, 'INTENT_REQUIRED');
    if (intent.length > MAX_INTENT_LENGTH) {
      return jsonError(reply, 400, 'INTENT_TOO_LONG', { maxLength: MAX_INTENT_LENGTH });
    }

    const authorityLevel: AuthorityLevel = deriveAuthorityLevel(body.authorityLevel);
    const startedAt = Date.now();
    const steps: ExecutionStep[] = [];
    const recordStep = (
      actor: ExecutionStep['actor'],
      phase: ExecutionStep['phase'],
      status: string,
      detail: string
    ) => {
      steps.push({
        actor,
        phase,
        status,
        detail,
        at: new Date().toISOString(),
        elapsedMs: Date.now() - startedAt,
      });
    };

    // Step 1 — KAI observe: the shield halts before anything is executed.
    const shield = scanIntent(intent);
    if (shield.blocked) {
      recordStep(
        'KAI',
        'OBSERVE',
        'DIVERGENT',
        `Matched ${shield.matchedLabels.join(', ')}. No execution attempted.`
      );
      return reply.status(200).send({
        success: true,
        status: 'DIVERGENT',
        intent,
        response: null,
        evidence_hash: null,
        reason: 'KAI Shield blocked this intent.',
        matched_patterns: shield.matchedLabels,
        steps,
        contract: null,
        memory: null,
        engine: null,
        provenance: null,
        model_error: null,
        evaluated_at: new Date().toISOString(),
        attestation: null,
        attestation_status: 'NOT_ELIGIBLE',
        upgrade: compressTowardUpgrade({ cycleStatus: 'DIVERGENT', evidenceHash: null }),
      });
    }
    // Step 1b — AUTHORITY: CAPABILITY != AUTHORITY. A directive intent needs
    // AUTONOMOUS authority; below that the loop halts NOT_EXECUTED before
    // anything is executed, contracted, or remembered.
    const requiredAuthority = requiredAuthorityFor(intent);
    if (!authoritySatisfies(authorityLevel, requiredAuthority)) {
      recordStep(
        'KAI',
        'OBSERVE',
        'NOT_EXECUTED',
        `Granted ${authorityLevel} < required ${requiredAuthority}. No execution attempted.`
      );
      return reply.status(200).send({
        success: true,
        status: 'NOT_EXECUTED',
        intent,
        response: null,
        evidence_hash: null,
        reason: `Authority ${authorityLevel} is below the required ${requiredAuthority}.`,
        matched_patterns: [],
        authority: { granted: authorityLevel, required: requiredAuthority },
        steps,
        contract: null,
        memory: null,
        engine: null,
        provenance: null,
        model_error: null,
        evaluated_at: new Date().toISOString(),
        attestation: null,
        attestation_status: 'NOT_ELIGIBLE',
        upgrade: compressTowardUpgrade({ cycleStatus: 'NOT_EXECUTED', evidenceHash: null }),
      });
    }
    recordStep('KAI', 'OBSERVE', 'VERIFIED', 'No known fraud pattern matched; authority is sufficient.');

    // The OmegaIR contract is written before execution so the output is
    // verified against a declared expectation, not against itself.
    const contract: OmegaContract = store.createContract({
      intent,
      authorityLevel,
      expectedOutcome: expectedOutcomeFor(authorityLevel),
    });

    // Step 2 — ELION execute: bounded answer, model or local composer.
    const elion = await executeElion(intent, authorityLevel, body.useExternalModel === true);
    recordStep(
      'ELION',
      'EXECUTE',
      elion.error ? 'UNKNOWN' : 'VERIFIED',
      elion.error
        ? `Answer unavailable from ${elion.engine}: ${elion.error}. UNKNOWN preserved.`
        : `Bounded answer composed via ${elion.engine}.`
    );

    // Step 3 — OMEGA verify: hash the output, compare it to the contract.
    const evidenceHash = sha256Hex(elion.output);
    const omega = verifyOmega({ output: elion.output, evidenceHash, authorityLevel });
    recordStep(
      'OMEGA',
      'VERIFY',
      omega.status,
      omega.status === 'VERIFIED'
        ? 'Output matches the contract and the SHA-256 digest recomputes.'
        : omega.reason ?? 'Output could not be verified.'
    );

    // Step 4 — KAI remember: only a verified outcome is written to memory.
    let memory: KaiMemoryRecord | null = null;
    if (omega.status === 'VERIFIED') {
      memory = store.remember({
        intent,
        evidenceHash,
        status: omega.status,
        contractId: contract.id,
      });
      recordStep('KAI', 'REMEMBER', 'VERIFIED', `Evidence stored as ${memory.id}.`);
    } else {
      recordStep(
        'KAI',
        'REMEMBER',
        'NOT_EXECUTED',
        'Nothing was remembered because verification did not pass.'
      );
    }

    const executionAttestation = attestExecution({
      status: omega.status,
      evidenceHash: elion.output ? evidenceHash : null,
      contractId: contract.id,
      checks: omega.checks,
      signingKey: attestationSigningKey,
    });

    options.onEvent?.('EXECUTE_CYCLE', {
      status: omega.status,
      engine: elion.engine,
      provenance: elion.provenance,
      hashPrefix: elion.output ? evidenceHash.slice(0, 12) : null,
    });

    return reply.status(200).send({
      success: true,
      status: omega.status,
      intent,
      response: elion.output || null,
      evidence_hash: elion.output ? evidenceHash : null,
      reason: omega.reason,
      matched_patterns: [],
      checks: omega.checks,
      steps,
      contract,
      memory,
      engine: elion.engine,
      provenance: elion.provenance,
      model_error: elion.error,
      evaluated_at: new Date().toISOString(),
      attestation: executionAttestation.attestation,
      attestation_status: executionAttestation.status,
      upgrade: compressTowardUpgrade({
        cycleStatus: omega.status,
        evidenceHash: elion.output ? evidenceHash : null,
      }),
    });
  };

  const memoryHandler = async (request: any) => {
    const rawLimit = request.query?.limit;
    const limit = rawLimit === undefined ? 10 : Number(rawLimit);
    return {
      success: true,
      total: store.count(),
      records: store.listMemory(Number.isFinite(limit) ? limit : 10),
    };
  };

  const memoryDetailHandler = async (request: any, reply: any) => {
    const record = store.getMemory(String(request.params?.id ?? ''));
    if (!record) return jsonError(reply, 404, 'MEMORY_NOT_FOUND');
    const contract = record.contract_id ? store.getContract(record.contract_id) : null;
    return { success: true, record, contract };
  };

  // `V ≡ (Expected ≡ Observed)`, reconciled from stored evidence. The output
  // is supplied again because the row keeps the digest, not the text.
  const reconcileHandler = async (request: any, reply: any) => {
    const record = store.getMemory(String(request.params?.id ?? ''));
    if (!record) return jsonError(reply, 404, 'MEMORY_NOT_FOUND');
    const body = parseObject(request.body) ?? {};
    const contract = record.contract_id ? store.getContract(record.contract_id) : null;
    const verdict = reconcileEvidence({
      output: typeof body.output === 'string' ? body.output : null,
      evidenceHash: record.evidence_hash,
      expectedOutcome: contract ? contract.expected_outcome : null,
    });
    return {
      success: true,
      status: verdict.status,
      memory_id: record.id,
      evidence_hash: record.evidence_hash,
      contract_id: record.contract_id,
      checks: verdict.checks,
      reason: verdict.reason,
      evaluated_at: new Date().toISOString(),
    };
  };

  // `/execute` and `/chat` are what the Vite dev proxy targets after rewriting
  // `/api/*`; `/api/execute` and `/api/chat` are published endpoints. `/v1/execute`
  // is the compatibility surface. Every execution path shares one handler.
  for (const path of ['/execute', '/api/execute', '/v1/execute', '/chat', '/api/chat']) {
    fastify.post(path, executeHandler);
  }
  for (const path of ['/kai/memory', '/api/kai/memory']) fastify.get(path, memoryHandler);
  for (const path of ['/kai/memory/:id', '/api/kai/memory/:id']) {
    fastify.get(path, memoryDetailHandler);
  }
  for (const path of ['/kai/memory/:id/reconcile', '/api/kai/memory/:id/reconcile']) {
    fastify.post(path, reconcileHandler);
  }

  const companionVoiceHandler = async (_request: any, reply: any) => {
    try {
      const companionUrl = process.env.OMEGA_COMPANION_URL || 'http://localhost:8088';
      const response = await fetch(`${companionUrl}/voice`, {
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(3000),
      });
      const data = await response.json();
      return reply.status(response.status).send(data);
    } catch (err) {
      return reply.status(503).send({
        success: false,
        status: 'UNKNOWN',
        error: 'COMPANION_UNAVAILABLE',
        detail: err instanceof Error ? err.message : 'Companion offline',
      });
    }
  };

  const companionTensorHandler = async (request: any, reply: any) => {
    const raw = String(request.params?.n ?? '');
    if (!['4', '6', '8'].includes(raw)) {
      return reply.status(400).send({
        success: false,
        status: 'UNKNOWN',
        error: 'UNKNOWN_TENSOR_SIZE',
        allowedSizes: [4, 6, 8],
      });
    }
    const size = Number(raw);
    try {
      const companionUrl = process.env.OMEGA_COMPANION_URL || 'http://127.0.0.1:8088';
      const response = await fetch(`${companionUrl.replace(/\/$/, '')}/tensor/${size}`, {
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(3000),
      });
      if (!response.ok) {
        return reply.status(503).send({
          success: false,
          status: 'UNKNOWN',
          error: 'COMPANION_REJECTED',
          companionStatus: response.status,
        });
      }
      const data = await response.json();
      const values = data?.values;
      const expected = 2 * size ** 4 * (size - 1);
      let checksum = 0;
      let divergent = !Array.isArray(values) || values.length !== size * size;
      if (!divergent) {
        for (let row = 0; row < values.length; row += 1) {
          const line = values[row];
          if (!Array.isArray(line) || line.length !== size * size) {
            divergent = true;
            break;
          }
          for (let column = 0; column < line.length; column += 1) {
            const i = Math.floor(row / size);
            const j = row % size;
            const k = Math.floor(column / size);
            const l = column % size;
            const cell = line[column];
            if (cell !== i + j + k + l) {
              divergent = true;
              break;
            }
            checksum += cell;
          }
          if (divergent) break;
        }
      }
      if (divergent || checksum !== expected || data?.invariants?.checksum !== expected) {
        return reply.status(422).send({
          success: false,
          status: 'DIVERGENT',
          error: 'TENSOR_CHECKSUM',
          expected,
          observed: checksum,
        });
      }
      return reply.status(200).send(data);
    } catch (err) {
      return reply.status(503).send({
        success: false,
        status: 'UNKNOWN',
        error: 'COMPANION_UNAVAILABLE',
        detail: err instanceof Error ? err.message : 'Companion offline',
      });
    }
  };

  for (const path of ['/v1/companion/voice', '/api/v1/companion/voice', '/companion/voice']) {
    fastify.get(path, companionVoiceHandler);
  }
  for (const path of ['/v1/companion/tensor/:n', '/api/v1/companion/tensor/:n', '/companion/tensor/:n']) {
    fastify.get(path, companionTensorHandler);
  }

  const llmHealthHandler = async (_request: any, reply: any) => {
    const configuredBaseUrl = process.env.OMEGA_LLM_BASE_URL?.trim();
    const configuredProvider = process.env.OMEGA_LLM_PROVIDER?.trim();
    const isLocalOllama = Boolean(
      configuredBaseUrl?.includes('11434') ||
      configuredProvider === 'ollama'
    );
    const baseUrl = (configuredBaseUrl || (isLocalOllama ? 'http://127.0.0.1:11434/v1' : 'https://api.openai.com/v1')).replace(/\/$/, '');
    const model = process.env.OMEGA_LLM_MODEL?.trim() || (isLocalOllama ? 'qwen2.5:0.5b' : 'gpt-4o-mini');
    const ollamaOrigin = baseUrl.replace(/\/v1$/, '') || 'http://127.0.0.1:11434';
    const probeUrl = isLocalOllama ? ollamaOrigin : `${baseUrl}/models`;
    const latest = getLastModelObservation();
    const relevantObservation = latest?.engine === `llm:${model}` ? latest : null;

    try {
      const response = await fetch(probeUrl, {
        signal: AbortSignal.timeout(3000),
      });
      if (!response.ok) {
        return reply.status(503).send({
          success: false,
          status: 'UNKNOWN',
          error: `LLM service returned status ${response.status}`,
          lastObservation: relevantObservation,
        });
      }

      if (!isLocalOllama) {
        return reply.status(200).send({
          success: true,
          status: 'VERIFIED',
          provider: 'external',
          baseUrl,
          model,
          lastObservation: relevantObservation,
          detail: `${model} · configured`,
        });
      }

      const [installedModels, warmModels] = await Promise.all([
        extractOllamaModelNames(`${ollamaOrigin}/api/tags`, 1500),
        extractOllamaModelNames(`${ollamaOrigin}/api/ps`, 1500),
      ]);
      const modelPresent = installedModels === null ? null : matchesOllamaModel(installedModels, model);
      const runnerLoaded = warmModels === null ? null : matchesOllamaModel(warmModels, model);

      if (modelPresent === false) {
        return reply.status(503).send({
          success: false,
          status: 'UNKNOWN',
          provider: 'ollama',
          baseUrl,
          model,
          modelPresent: false,
          runnerLoaded: Boolean(runnerLoaded),
          installedModels,
          warmModels: warmModels ?? [],
          lastObservation: relevantObservation,
          error: 'MODEL_NOT_INSTALLED',
        });
      }

      const runnerLabel = runnerLoaded === true ? 'warm runner' : runnerLoaded === false ? 'cold runner' : 'runner unprobed';
      const errorNote = relevantObservation?.error ? ` · last run: ${relevantObservation.error}` : '';
      return reply.status(200).send({
        success: true,
        status: 'VERIFIED',
        provider: 'ollama',
        baseUrl,
        model,
        modelPresent,
        runnerLoaded,
        installedModels: installedModels ?? [],
        warmModels: warmModels ?? [],
        lastObservation: relevantObservation,
        detail: `${model} · port 11434 active (${runnerLabel})${errorNote}`,
      });
    } catch (err) {
      return reply.status(503).send({
        success: false,
        status: 'UNKNOWN',
        error: err instanceof Error ? err.message : 'LLM offline',
        lastObservation: relevantObservation,
      });
    }
  };

  for (const path of ['/v1/llm/health', '/api/v1/llm/health', '/llm/health']) {
    fastify.get(path, llmHealthHandler);
  }
}
