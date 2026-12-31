/**
 * VRØ Vault, 11:11 Symmetry (Expected ≡ Observed), & Bounded Canopy P2P Wave HTTP Surface.
 *
 *   GET  /v1/house/vro-vault                Read-only Vault summary, hash-chain verification,
 *                                           and latest STAGED_ONLY entries (ledgerMutation=false).
 *   POST /v1/house/vro-vault/stage          Stage one Version Zero (VRØ) delta after KAI Shield
 *                                           and G_Ø Null-Space checks (FLIP_SWITCH=false -> 503 if
 *                                           autonomous dispatch requested).
 *   POST /v1/house/vro-vault/:id/reconcile  Compare left pillar (Expected) vs right pillar (Observed)
 *                                           with independent-source requirement (11:11 symmetry).
 *   POST /v1/house/omi-wave/simulate        Bounded deterministic P2P conservation model (2..64 nodes,
 *                                           verified=false, externalPayments=NONE).
 */
import type { FastifyInstance } from 'fastify';
import {
  reconcileVroSymmetry,
  simulateBoundedOmiWave,
  stageVroDelta,
  VRO_VAULT_VERSION,
  type G0NullSpaceChannelsInput,
} from '@oceanicos/mini';
import type { EteConsentStore } from './ete-consent-store.js';
import type { VroVaultStore } from './vro-vault-store.js';

type JsonError = (reply: any, status: number, error: string, extra?: Record<string, unknown>) => unknown;

function parseObject(body: unknown): Record<string, unknown> | null {
  return body && typeof body === 'object' && !Array.isArray(body)
    ? (body as Record<string, unknown>)
    : null;
}

export function registerVroVaultRoutes(
  fastify: FastifyInstance,
  vaultStore: VroVaultStore,
  consentStore: EteConsentStore,
  jsonError: JsonError,
  options: { onEvent?: (event: string, data: Record<string, unknown>) => void } = {},
): void {
  const vaultGetHandler = async (request: any, reply: any) => {
    const query = (request?.query ?? {}) as Record<string, unknown>;
    const limit = query.limit !== undefined ? Number(query.limit) : 20;
    const summary = vaultStore.summary();
    const sanctuary = consentStore.getSanctuaryStatus();

    if (!summary.chain.valid) {
      return reply.status(422).send({
        success: false,
        version: VRO_VAULT_VERSION,
        status: 'DIVERGENT',
        reasonCode: 'VRO_CHAIN_INTEGRITY_DIVERGENT',
        reason: summary.chain.reason,
        summary,
        sanctuary,
        entries: vaultStore.list(limit),
        flipSwitch: false as const,
        execution: 'NOT_EXECUTED' as const,
        externalNetworkSent: false as const,
        ledgerMutation: false as const,
        observedAt: new Date().toISOString(),
      });
    }

    return reply.status(200).send({
      success: true,
      version: VRO_VAULT_VERSION,
      status: summary.verified > 0 ? 'VERIFIED' : 'NOT_EXECUTED',
      summary,
      sanctuary,
      entries: vaultStore.list(limit),
      flipSwitch: false as const,
      execution: 'NOT_EXECUTED' as const,
      externalNetworkSent: false as const,
      ledgerMutation: false as const,
      evidenceBoundary:
        'Local VRØ Vault tracks SHA-256 chained staged deltas and 11:11 symmetry observations. externalSendsExecuted stays 0.',
      observedAt: new Date().toISOString(),
    });
  };

  const vaultStageHandler = async (request: any, reply: any) => {
    const chain = vaultStore.verifyChain();
    if (!chain.valid) {
      return jsonError(reply, 422, 'VRO_CHAIN_INTEGRITY_DIVERGENT', {
        detail: chain.reason,
        chain,
      });
    }

    const body = parseObject(request.body);
    if (!body) {
      return jsonError(reply, 400, 'INVALID_VRO_STAGE_PAYLOAD', {
        detail: 'JSON object body required.',
      });
    }

    const sanctuary = consentStore.getSanctuaryStatus();
    const evaluation = await stageVroDelta({
      intent: body.intent,
      expected: body.expected,
      target: body.target,
      flipSwitchDispatchRequested: body.flipSwitchDispatchRequested === true,
      sanctuaryEnforcement: sanctuary.enforcement,
      channels: parseObject(body.channels) as G0NullSpaceChannelsInput | null,
      surfacePaths: Array.isArray(body.surfacePaths) ? body.surfacePaths : undefined,
      payload: parseObject(body.payload),
      rawOriginOrMemoryIncluded: body.rawOriginOrMemoryIncluded === true,
      bypassNullSpace: body.bypassNullSpace === true,
    });

    if (!evaluation.accepted || !evaluation.vr0Digest || !evaluation.expectedDigest) {
      return reply.status(evaluation.httpStatus).send({
        success: false,
        ...evaluation,
        entry: null,
        observedAt: new Date().toISOString(),
      });
    }

    const entry = vaultStore.appendStaged({
      intent: evaluation.intent,
      expected: evaluation.expected,
      expectedDigest: evaluation.expectedDigest,
      target: evaluation.target,
      vr0Digest: evaluation.vr0Digest,
      vectorCount: evaluation.vectorCount,
      g0AnnihilatedCount: evaluation.g0AnnihilatedCount,
    });

    options.onEvent?.('VRO_DELTA_STAGED', {
      id: entry.id,
      sequence: entry.sequence,
      status: entry.status,
      outboxState: entry.outboxState,
      vr0Digest: entry.vr0Digest.slice(0, 12),
    });

    return reply.status(201).send({
      success: true,
      ...evaluation,
      entry,
      observedAt: new Date().toISOString(),
    });
  };

  const vaultReconcileHandler = async (request: any, reply: any) => {
    const chain = vaultStore.verifyChain();
    if (!chain.valid) {
      return jsonError(reply, 422, 'VRO_CHAIN_INTEGRITY_DIVERGENT', {
        detail: chain.reason,
        chain,
      });
    }

    const id = typeof request.params?.id === 'string' ? request.params.id.trim() : '';
    const existing = id ? vaultStore.getById(id) : null;
    if (!existing) {
      return jsonError(reply, 404, 'VRO_ENTRY_NOT_FOUND', {
        detail: `No VRØ Vault entry exists for id ${id || '(empty)'}.`,
      });
    }

    const body = parseObject(request.body);
    if (!body) {
      return jsonError(reply, 400, 'INVALID_VRO_RECONCILE_PAYLOAD', {
        detail: 'JSON object body required.',
      });
    }

    const reconciled = reconcileVroSymmetry({
      expected: existing.expected,
      observed: body.observed,
      source: body.source,
      evidenceDigest: body.evidenceDigest,
    });

    const sourceUsed = body.source === 'independent' ? 'independent' : 'caller';
    const observedText = typeof body.observed === 'string' ? body.observed.normalize('NFKC').trim() : '';
    const updated = vaultStore.recordReconciliation({
      id: existing.id,
      observed: observedText,
      observedDigest: reconciled.observedDigest,
      source: sourceUsed,
      status: reconciled.status,
    });

    options.onEvent?.('VRO_11_11_RECONCILED', {
      id: existing.id,
      status: reconciled.status,
      symmetry11_11: reconciled.symmetry11_11,
    });

    const httpStatus = reconciled.status === 'DIVERGENT' ? 422 : 200;
    return reply.status(httpStatus).send({
      success: reconciled.status !== 'DIVERGENT',
      ...reconciled,
      entry: updated,
      observedAt: new Date().toISOString(),
    });
  };

  const waveSimulateHandler = async (request: any, reply: any) => {
    const body = parseObject(request.body) ?? {};
    const sim = simulateBoundedOmiWave({
      nodes: body.nodes,
      rounds: body.rounds,
      unitFlow: body.unitFlow,
      supportWeight: body.supportWeight,
    });
    const statusCode = sim.status === 'INVALID' ? 400 : 200;
    return reply.status(statusCode).send({
      success: sim.status === 'SIMULATED',
      ...sim,
      observedAt: new Date().toISOString(),
    });
  };

  for (const path of ['/v1/house/vro-vault', '/api/v1/house/vro-vault']) {
    fastify.get(path, vaultGetHandler);
  }
  for (const path of ['/v1/house/vro-vault/stage', '/api/v1/house/vro-vault/stage']) {
    fastify.post(path, vaultStageHandler);
  }
  for (const path of ['/v1/house/vro-vault/:id/reconcile', '/api/v1/house/vro-vault/:id/reconcile']) {
    fastify.post(path, vaultReconcileHandler);
  }
  for (const path of ['/v1/house/omi-wave/simulate', '/api/v1/house/omi-wave/simulate']) {
    fastify.post(path, waveSimulateHandler);
  }
}
