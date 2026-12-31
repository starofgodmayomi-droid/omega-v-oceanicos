/**
 * Ω∞v C0→C6 pipeline HTTP surface.
 * Wired from apps/api/src/index.ts — fail-closed, evidence-bound.
 */
import type { FastifyInstance } from 'fastify';
import {
  FileCausalMemory,
  runOmegaChangePipeline,
  createOmegaWorkerRegistry,
} from '@oceanicos/mini';
import { OMEGA_WATER_FLOW_MAX_STEPS } from '@oceanicos/types';

export type PipelineAdmissionEvidence = {
  readonly authorityVerified: boolean;
  readonly policySatisfied: boolean;
};

/** Server-supplied admission evidence. Request bodies are not a source. */
export type PipelineAdmissionEvidenceResolver = () => PipelineAdmissionEvidence;

function clientSuppliedAdmissionGates(admission: object): boolean {
  return (
    Object.prototype.hasOwnProperty.call(admission, 'authorityVerified') ||
    Object.prototype.hasOwnProperty.call(admission, 'policySatisfied')
  );
}

function serverAdmissionEvidence(
  resolve: PipelineAdmissionEvidenceResolver | undefined,
): PipelineAdmissionEvidence | undefined {
  if (!resolve) return { authorityVerified: false, policySatisfied: false };
  const evidence = resolve();
  if (
    !evidence ||
    typeof evidence !== 'object' ||
    typeof evidence.authorityVerified !== 'boolean' ||
    typeof evidence.policySatisfied !== 'boolean'
  ) {
    return undefined;
  }
  return {
    authorityVerified: evidence.authorityVerified,
    policySatisfied: evidence.policySatisfied,
  };
}

type JsonError = (
  reply: any,
  status: number,
  error: string,
  extra?: Record<string, unknown>,
) => unknown;

export function registerPipelineRoute(
  fastify: FastifyInstance,
  jsonError: JsonError,
  resolveAdmissionEvidence?: PipelineAdmissionEvidenceResolver,
): void {
  fastify.post('/v1/pipeline', {
    config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
  }, async (request: any, reply) => {
    const rawBody = request.body;
    if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
      return jsonError(reply, 400, 'INVALID_PIPELINE_BODY');
    }
    const body = rawBody as Record<string, unknown>;
    const compile = body.compile;
    const admission = body.admission;
    const authority = typeof body.authority === 'string' ? body.authority.trim() : '';
    const policy = typeof body.policy === 'string' ? body.policy.trim() : '';
    if (!compile || typeof compile !== 'object' || Array.isArray(compile)) return jsonError(reply, 400, 'MISSING_COMPILE');
    if (!admission || typeof admission !== 'object' || Array.isArray(admission)) return jsonError(reply, 400, 'MISSING_ADMISSION');
    if (!authority) return jsonError(reply, 400, 'MISSING_AUTHORITY');
    if (!policy) return jsonError(reply, 400, 'MISSING_POLICY');
    if (body.workers !== undefined && !Array.isArray(body.workers)) {
      return jsonError(reply, 400, 'INVALID_WORKER_REGISTRY', {
        message: 'workers must be an array when provided',
      });
    }
    if (
      (body.workerId !== undefined && (typeof body.workerId !== 'string' || !body.workerId.trim())) ||
      (body.changeId !== undefined && (typeof body.changeId !== 'string' || !body.changeId.trim()))
    ) {
      return jsonError(reply, 400, 'INVALID_PIPELINE_IDENTIFIERS', {
        message: 'workerId and changeId must be non-empty strings when provided',
      });
    }
    if (clientSuppliedAdmissionGates(admission)) {
      return jsonError(reply, 400, 'PIPELINE_ADMISSION_EVIDENCE_NOT_ACCEPTED');
    }
    let admissionEvidence: PipelineAdmissionEvidence;
    try {
      const resolved = serverAdmissionEvidence(resolveAdmissionEvidence);
      if (!resolved) return jsonError(reply, 403, 'PIPELINE_ADMISSION_EVIDENCE_UNAVAILABLE');
      admissionEvidence = resolved;
    } catch {
      return jsonError(reply, 403, 'PIPELINE_ADMISSION_EVIDENCE_UNAVAILABLE');
    }
    const rawWaterFlowMaxSteps = body.waterFlowMaxSteps;
    if (
      rawWaterFlowMaxSteps !== undefined &&
      (typeof rawWaterFlowMaxSteps !== 'number' ||
        !Number.isInteger(rawWaterFlowMaxSteps) ||
        rawWaterFlowMaxSteps < 1 ||
        rawWaterFlowMaxSteps > OMEGA_WATER_FLOW_MAX_STEPS)
    ) {
      return jsonError(reply, 400, 'INVALID_WATER_FLOW_BOUNDS', {
        message: `waterFlowMaxSteps must be an integer from 1 to ${OMEGA_WATER_FLOW_MAX_STEPS}`,
      });
    }
    const waterFlowMaxSteps = typeof rawWaterFlowMaxSteps === 'number' ? rawWaterFlowMaxSteps : undefined;

    const compileRecord = compile as Record<string, any>;
    const requestedAfter =
      typeof compileRecord?.transition?.requestedStateAfter === 'string'
        ? compileRecord.transition.requestedStateAfter
        : undefined;

    let registry;
    try {
      if (Array.isArray(body.workers) && body.workers.length > 0) {
        registry = createOmegaWorkerRegistry(body.workers);
      }
    } catch (error: any) {
      return jsonError(reply, 400, 'INVALID_WORKER_REGISTRY', { message: String(error?.message ?? error) });
    }

    const memoryEntries: unknown[] = [];
    const causalMemoryPath = process.env.OMEGA_CAUSAL_MEMORY_PATH?.trim();
    const causalMemoryKey = process.env.OMEGA_REALITY_ATTESTATION_KEY?.trim();
    if (causalMemoryPath && !causalMemoryKey) {
      return jsonError(reply, 503, 'CAUSAL_MEMORY_KEY_REQUIRED');
    }
    const memory: any = causalMemoryPath && causalMemoryKey
      ? new FileCausalMemory(causalMemoryPath, {
          key: causalMemoryKey,
          signerId: process.env.OMEGA_REALITY_ATTESTATION_SIGNER,
          keyVersion: process.env.OMEGA_REALITY_ATTESTATION_KEY_VERSION,
        })
      : { append: (record: unknown) => memoryEntries.push(record) };
    if (causalMemoryPath && causalMemoryKey && !memory.verifyIntegrity()) {
      return jsonError(reply, 503, 'CAUSAL_MEMORY_INTEGRITY_DEGRADED');
    }
    try {
      const result = runOmegaChangePipeline({
        compile: compile as Parameters<typeof runOmegaChangePipeline>[0]['compile'],
        admission: admissionEvidence,
        authority,
        policy,
        registry,
        workerId: typeof body.workerId === 'string' ? body.workerId : undefined,
        changeId: typeof body.changeId === 'string' ? body.changeId : undefined,
        memory,
        waterFlowMaxSteps,
      });

      return {
        success: true,
        pipeline: {
          stage: result.stage,
          halted: result.halted,
          haltReason: result.haltReason ?? null,
          provenanceRoot: result.provenanceRoot,
          lineage: result.lineage,
          validation: result.validation
            ? { valid: result.validation.valid, issueCount: result.validation.issues.length, issues: result.validation.issues }
            : null,
          decision: result.record?.decision ?? null,
          authorized: result.record?.authorized ?? false,
          executionStatus: result.execution?.status ?? null,
          attestationId: result.execution?.attestationId ?? result.record?.attestationId ?? null,
          realityStatus: result.reality?.status ?? (result.stage === 'EXECUTE' ? 'UNKNOWN' : null),
          expectedState: result.reality?.expectedState ?? result.record?.stateAfter ?? requestedAfter ?? null,
          observedState: result.reality?.observedState ?? null,
          realityEvidence: result.reality?.evidence ?? (
            result.stage === 'EXECUTE'
              ? 'independent server-owned observation unavailable; caller-supplied state claims were not compared'
              : null
          ),
          realityAttestation: result.realityAttestation ?? null,
          waterFlow: result.waterFlow,
          durableMemory: Boolean(causalMemoryPath && causalMemoryKey),
          memoryIntegrity: causalMemoryPath && causalMemoryKey ? memory.verifyIntegrity() : null,
          memoryAppended: memoryEntries.length,
        },
      };
    } catch (error: any) {
      return jsonError(reply, 400, 'PIPELINE_REJECTED', { message: String(error?.message ?? error) });
    }
  });
}
