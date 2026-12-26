/**
 * ETE Generational House HTTP Routes (Slice 1 + Slice 2 Consent Lifecycle).
 *
 * Exposes:
 * - GET  /v1/house/ete                     (read-only contract + live House limbs + consent summary)
 * - GET  /v1/house/ete/consents/summary    (aggregate counts only; no PII)
 * - GET  /v1/house/ete/consents            (participant-scoped listing requiring matching actorId)
 * - GET  /v1/house/ete/consents/:id/export (participant-scoped portable export + audit log)
 * - POST /v1/house/ete/consents            (explicit opt-in consent creation with role/scope/safeguards)
 * - POST /v1/house/ete/consents/:id/revoke (participant/guardian revocation)
 * - POST /v1/house/ete/consents/:id/delete (metadata erasure + tombstone audit)
 * - POST /v1/house/ete/evaluate            (bounded Sanctuary/Consent/14D gate; NOT_EXECUTED, no ledger mutation)
 * - GET  /v1/house/ete/sanctuary           (runtime Sanctuary no-egress policy + bounded audit log)
 * - POST /v1/house/ete/sanctuary           (update Sanctuary enforcement + narrow auditable exception)
 * - GET  /v1/house/ete/resources/summary   (non-PII authorized resource visibility & freshness summary)
 * - GET  /v1/house/ete/resources           (consent-authorized read-only resource observations)
 * - POST /v1/house/ete/resources/observe   (intake from named authorized source with freshness & uncertainty)
 * - GET  /v1/house/ete/actions/summary     (non-PII human-approved action governance summary)
 * - GET  /v1/house/ete/actions             (consent-authorized governed action proposals)
 * - GET  /v1/house/ete/actions/:id         (single action proposal + immutable audit trail)
 * - POST /v1/house/ete/actions             (bounded proposal gate; cannot self-approve; D13 SOUL checked)
 * - POST /v1/house/ete/actions/:id/approve (explicit human approval from separate approver)
 * - POST /v1/house/ete/actions/:id/override(manual human stop/override from any active state)
 * - POST /v1/house/ete/actions/:id/run     (bounded dry-run or fail-closed NOT_EXECUTED physical boundary)
 * - POST /v1/house/ete/actions/:id/recover (explicit verified recovery after SAFE_FAILED or OVERRIDDEN)
 * - GET  /v1/house/ete/memories/summary    (non-PII generational memory summary; verifiedFactsClaimed=0)
 * - GET  /v1/house/ete/memories            (consent-authorized attributed memories)
 * - GET  /v1/house/ete/memories/:id/export (portable memory export + attributed revision history)
 * - POST /v1/house/ete/memories            (opt-in, attributed memory intake after privacy lifecycle checks)
 * - POST /v1/house/ete/memories/:id/correct(attributed correction preserving revision history)
 * - POST /v1/house/ete/memories/:id/withdraw (withdraw memory from active view with attribution receipt)
 * - POST /v1/house/ete/memories/:id/delete (metadata erasure + tombstone revision)
 * - GET  /v1/house/ete/bridge/summary      (non-PII Macro-Micro civic outbox bridge summary; externalSendsExecuted=0)
 * - GET  /v1/house/ete/bridge              (consent-authorized minimized civic bridge exchanges)
 * - POST /v1/house/ete/bridge              (stage minimized bridge exchange after D13 SOUL, consent & Sanctuary checks)
 * - POST /v1/house/ete/bridge/:id/observe  (reconcile observed result without external send)
 * - POST /v1/house/ete/bridge/:id/disconnect (explicit manual disconnect / auto-disconnect on revocation)
 */
import type { FastifyInstance } from 'fastify';
import {
  ETE_HOUSE_VERSION,
  evaluateEteTransition,
  type EteConsentClaim,
  type EteEmergencyException,
  type EteMacroDimensionId,
  type EteObservationClaim,
  type EteOrganId,
} from '@oceanicos/mini';
import type { EteActionExecutor, EteConsentStore } from './ete-consent-store.js';
import { collectHousePresenceSnapshot, type PresenceRouteOptions } from './presence-bridge-route.js';
import { foldEteHouseBody, foldSingleHouseBody } from './single-house-body.js';

type JsonError = (reply: any, status: number, error: string, extra?: Record<string, unknown>) => unknown;

function parseObject(body: unknown): Record<string, unknown> | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  return body as Record<string, unknown>;
}

export function registerEteHouseRoutes(
  fastify: FastifyInstance,
  consentStore: EteConsentStore,
  jsonError: JsonError,
  options: { presenceOptions?: PresenceRouteOptions; actionExecutor?: EteActionExecutor } = {},
): void {
  const probeFn = options.presenceOptions?.probeUrl;

  const houseEteHandler = async () => {
    const snapshot = await collectHousePresenceSnapshot(probeFn);
    const body = foldSingleHouseBody(snapshot);
    const consentRegistry = consentStore.summary();
    const sanctuaryRuntime = consentStore.getSanctuaryStatus();
    const resourceVisibility = consentStore.resourceSummary();
    const actionGovernance = consentStore.actionSummary();
    const generationalMemory = consentStore.memorySummary();
    const civicBridge = consentStore.bridgeSummary();
    return {
      ...foldEteHouseBody(body, {
        consentRegistry,
        sanctuaryRuntime,
        resourceVisibility,
        actionGovernance,
        generationalMemory,
        civicBridge,
      }),
      observedAt: new Date().toISOString(),
    };
  };

  for (const path of ['/v1/house/ete', '/api/v1/house/ete']) {
    fastify.get(path, houseEteHandler);
  }

  const sanctuaryGetHandler = async () => ({
    success: true,
    version: ETE_HOUSE_VERSION,
    sanctuary: consentStore.getSanctuaryStatus(),
    recentAudit: consentStore.listSanctuaryAudit(25),
    ledgerMutation: false as const,
    execution: 'NOT_EXECUTED' as const,
    observedAt: new Date().toISOString(),
  });

  const sanctuaryPostHandler = async (request: any, reply: any) => {
    const payload = parseObject(request.body);
    if (!payload) {
      return jsonError(reply, 400, 'INVALID_SANCTUARY_POLICY_PAYLOAD', {
        detail: 'JSON object body required.',
      });
    }
    const result = consentStore.updateSanctuaryPolicy({
      enabled: payload.enabled,
      actorId: payload.actorId,
      reason: payload.reason,
      emergencyException: payload.emergencyException,
      nowIso: payload.nowIso,
    });
    if (!result.ok) {
      return jsonError(reply, result.statusCode, result.error, { detail: result.detail });
    }
    return {
      success: true,
      version: ETE_HOUSE_VERSION,
      sanctuary: result.data,
      recentAudit: consentStore.listSanctuaryAudit(25),
      ledgerMutation: false as const,
      execution: 'NOT_EXECUTED' as const,
      observedAt: new Date().toISOString(),
    };
  };

  for (const path of ['/v1/house/ete/sanctuary', '/api/v1/house/ete/sanctuary']) {
    fastify.get(path, sanctuaryGetHandler);
    fastify.post(path, sanctuaryPostHandler);
  }

  const resourcesSummaryHandler = async () => ({
    success: true,
    version: ETE_HOUSE_VERSION,
    resourceVisibility: consentStore.resourceSummary(),
    readOnly: true as const,
    physicalControl: 'NOT_EXECUTED' as const,
    ledgerMutation: false as const,
    execution: 'NOT_EXECUTED' as const,
    observedAt: new Date().toISOString(),
  });

  const resourcesListHandler = async (request: any, reply: any) => {
    const query = (request?.query ?? {}) as Record<string, unknown>;
    const consentId = typeof query.consentId === 'string' ? query.consentId : '';
    const actorId = typeof query.actorId === 'string' ? query.actorId : '';
    const nowIso = typeof query.nowIso === 'string' ? query.nowIso : '';
    const parsedNow = nowIso ? Date.parse(nowIso) : NaN;
    const result = consentStore.listResourceObservations(
      consentId,
      actorId,
      Number.isFinite(parsedNow) ? parsedNow : Date.now(),
    );
    if (!result.ok) {
      return jsonError(reply, result.statusCode, result.error, { detail: result.detail });
    }
    return {
      success: true,
      version: ETE_HOUSE_VERSION,
      count: result.data.length,
      resources: result.data,
      readOnly: true as const,
      physicalControl: 'NOT_EXECUTED' as const,
      ledgerMutation: false as const,
      execution: 'NOT_EXECUTED' as const,
    };
  };

  const resourcesObserveHandler = async (request: any, reply: any) => {
    const payload = parseObject(request.body);
    if (!payload) {
      return jsonError(reply, 400, 'INVALID_RESOURCE_OBSERVE_PAYLOAD', {
        detail: 'JSON object body required.',
      });
    }
    const result = consentStore.recordResourceObservation(payload);
    if (!result.ok) {
      return jsonError(reply, result.statusCode, result.error, { detail: result.detail });
    }
    return reply.status(201).send({
      success: true,
      version: ETE_HOUSE_VERSION,
      resource: result.data,
      resourceVisibility: consentStore.resourceSummary(),
      readOnly: true as const,
      physicalControl: 'NOT_EXECUTED' as const,
      ledgerMutation: false as const,
      execution: 'NOT_EXECUTED' as const,
    });
  };

  for (const path of ['/v1/house/ete/resources/summary', '/api/v1/house/ete/resources/summary']) {
    fastify.get(path, resourcesSummaryHandler);
  }
  for (const path of ['/v1/house/ete/resources', '/api/v1/house/ete/resources']) {
    fastify.get(path, resourcesListHandler);
  }
  for (const path of ['/v1/house/ete/resources/observe', '/api/v1/house/ete/resources/observe']) {
    fastify.post(path, resourcesObserveHandler);
  }

  const failAction = (reply: any, statusCode: number, error: string, detail: string) =>
    jsonError(reply, statusCode, error, {
      detail,
      status: statusCode === 422 ? 'DIVERGENT' : statusCode === 503 ? 'UNKNOWN' : 'NOT_EXECUTED',
      physicalControl: 'NOT_EXECUTED' as const,
      execution: 'NOT_EXECUTED' as const,
      ledgerMutation: false as const,
    });

  const actionsSummaryHandler = async () => ({
    success: true,
    version: ETE_HOUSE_VERSION,
    actionGovernance: consentStore.actionSummary(),
    physicalControl: 'NOT_EXECUTED' as const,
    execution: 'NOT_EXECUTED' as const,
    ledgerMutation: false as const,
    observedAt: new Date().toISOString(),
  });

  const actionsListHandler = async (request: any, reply: any) => {
    const query = (request?.query ?? {}) as Record<string, unknown>;
    const consentId = typeof query.consentId === 'string' ? query.consentId : '';
    const actorId = typeof query.actorId === 'string' ? query.actorId : '';
    const result = consentStore.listActions(consentId, actorId);
    if (!result.ok) {
      return failAction(reply, result.statusCode, result.error, result.detail);
    }
    return {
      success: true,
      version: ETE_HOUSE_VERSION,
      count: result.data.length,
      actions: result.data,
      physicalControl: 'NOT_EXECUTED' as const,
      execution: 'NOT_EXECUTED' as const,
      ledgerMutation: false as const,
    };
  };

  const actionGetHandler = async (request: any, reply: any) => {
    const params = (request?.params ?? {}) as Record<string, unknown>;
    const query = (request?.query ?? {}) as Record<string, unknown>;
    const actionId = typeof params.id === 'string' ? params.id : '';
    const actorId = typeof query.actorId === 'string' ? query.actorId : '';
    const result = consentStore.getAction(actionId, actorId);
    if (!result.ok) {
      return failAction(reply, result.statusCode, result.error, result.detail);
    }
    return {
      success: true,
      version: ETE_HOUSE_VERSION,
      action: result.data.record,
      audit: result.data.audit,
      physicalControl: 'NOT_EXECUTED' as const,
      execution: 'NOT_EXECUTED' as const,
      ledgerMutation: false as const,
    };
  };

  const actionProposeHandler = async (request: any, reply: any) => {
    const payload = parseObject(request.body);
    if (!payload) {
      return failAction(reply, 400, 'INVALID_ACTION_PAYLOAD', 'JSON object body required.');
    }
    const result = consentStore.proposeAction(payload);
    if (!result.ok) {
      return failAction(reply, result.statusCode, result.error, result.detail);
    }
    return reply.status(201).send({
      success: true,
      version: ETE_HOUSE_VERSION,
      status: result.data.record.lifecycleStatus,
      action: result.data.record,
      audit: result.data.audit,
      physicalControl: 'NOT_EXECUTED' as const,
      execution: 'NOT_EXECUTED' as const,
      ledgerMutation: false as const,
    });
  };

  const actionApproveHandler = async (request: any, reply: any) => {
    const params = (request?.params ?? {}) as Record<string, unknown>;
    const payload = parseObject(request.body) ?? {};
    const actionId = typeof params.id === 'string' ? params.id : '';
    const result = consentStore.approveAction(actionId, payload);
    if (!result.ok) {
      return failAction(reply, result.statusCode, result.error, result.detail);
    }
    return {
      success: true,
      version: ETE_HOUSE_VERSION,
      status: result.data.record.lifecycleStatus,
      action: result.data.record,
      audit: result.data.audit,
      physicalControl: 'NOT_EXECUTED' as const,
      execution: 'NOT_EXECUTED' as const,
      ledgerMutation: false as const,
    };
  };

  const actionOverrideHandler = async (request: any, reply: any) => {
    const params = (request?.params ?? {}) as Record<string, unknown>;
    const payload = parseObject(request.body) ?? {};
    const actionId = typeof params.id === 'string' ? params.id : '';
    const result = consentStore.overrideAction(actionId, payload);
    if (!result.ok) {
      return failAction(reply, result.statusCode, result.error, result.detail);
    }
    return {
      success: true,
      version: ETE_HOUSE_VERSION,
      status: result.data.record.lifecycleStatus,
      action: result.data.record,
      audit: result.data.audit,
      physicalControl: 'NOT_EXECUTED' as const,
      execution: 'NOT_EXECUTED' as const,
      ledgerMutation: false as const,
    };
  };

  const actionRunHandler = async (request: any, reply: any) => {
    const params = (request?.params ?? {}) as Record<string, unknown>;
    const payload = parseObject(request.body) ?? {};
    const actionId = typeof params.id === 'string' ? params.id : '';
    const result = await consentStore.runAction(actionId, payload, options.actionExecutor);
    if (!result.ok) {
      return failAction(reply, result.statusCode, result.error, result.detail);
    }
    return {
      success: true,
      version: ETE_HOUSE_VERSION,
      status: result.data.record.lifecycleStatus,
      safeFailureApplied: result.data.safeFailureApplied,
      action: result.data.record,
      audit: result.data.audit,
      physicalControl: 'NOT_EXECUTED' as const,
      ledgerMutation: false as const,
    };
  };

  const actionRecoverHandler = async (request: any, reply: any) => {
    const params = (request?.params ?? {}) as Record<string, unknown>;
    const payload = parseObject(request.body) ?? {};
    const actionId = typeof params.id === 'string' ? params.id : '';
    const result = consentStore.recoverAction(actionId, payload);
    if (!result.ok) {
      return failAction(reply, result.statusCode, result.error, result.detail);
    }
    return {
      success: true,
      version: ETE_HOUSE_VERSION,
      status: result.data.record.lifecycleStatus,
      action: result.data.record,
      audit: result.data.audit,
      physicalControl: 'NOT_EXECUTED' as const,
      execution: 'NOT_EXECUTED' as const,
      ledgerMutation: false as const,
    };
  };

  for (const path of ['/v1/house/ete/actions/summary', '/api/v1/house/ete/actions/summary']) {
    fastify.get(path, actionsSummaryHandler);
  }
  for (const path of ['/v1/house/ete/actions', '/api/v1/house/ete/actions']) {
    fastify.get(path, actionsListHandler);
    fastify.post(path, actionProposeHandler);
  }
  for (const path of ['/v1/house/ete/actions/:id', '/api/v1/house/ete/actions/:id']) {
    fastify.get(path, actionGetHandler);
  }
  for (const path of ['/v1/house/ete/actions/:id/approve', '/api/v1/house/ete/actions/:id/approve']) {
    fastify.post(path, actionApproveHandler);
  }
  for (const path of ['/v1/house/ete/actions/:id/override', '/api/v1/house/ete/actions/:id/override']) {
    fastify.post(path, actionOverrideHandler);
  }
  for (const path of ['/v1/house/ete/actions/:id/run', '/api/v1/house/ete/actions/:id/run']) {
    fastify.post(path, actionRunHandler);
  }
  for (const path of ['/v1/house/ete/actions/:id/recover', '/api/v1/house/ete/actions/:id/recover']) {
    fastify.post(path, actionRecoverHandler);
  }

  const memoriesSummaryHandler = async () => ({
    success: true,
    version: ETE_HOUSE_VERSION,
    generationalMemory: consentStore.memorySummary(),
    verifiedFact: false as const,
    physicalControl: 'NOT_EXECUTED' as const,
    execution: 'NOT_EXECUTED' as const,
    ledgerMutation: false as const,
    observedAt: new Date().toISOString(),
  });

  const memoriesListHandler = async (request: any, reply: any) => {
    const query = (request?.query ?? {}) as Record<string, unknown>;
    const consentId = typeof query.consentId === 'string' ? query.consentId : '';
    const actorId = typeof query.actorId === 'string' ? query.actorId : '';
    const result = consentStore.listMemories(consentId, actorId);
    if (!result.ok) {
      return failAction(reply, result.statusCode, result.error, result.detail);
    }
    return {
      success: true,
      version: ETE_HOUSE_VERSION,
      count: result.data.length,
      verifiedFact: false as const,
      memories: result.data,
      physicalControl: 'NOT_EXECUTED' as const,
      execution: 'NOT_EXECUTED' as const,
      ledgerMutation: false as const,
    };
  };

  const memoryExportHandler = async (request: any, reply: any) => {
    const params = (request?.params ?? {}) as Record<string, unknown>;
    const query = (request?.query ?? {}) as Record<string, unknown>;
    const memoryId = typeof params.id === 'string' ? params.id : '';
    const actorId = typeof query.actorId === 'string' ? query.actorId : '';
    const result = consentStore.exportMemory(memoryId, actorId);
    if (!result.ok) {
      return failAction(reply, result.statusCode, result.error, result.detail);
    }
    return {
      success: true,
      export: result.data,
      physicalControl: 'NOT_EXECUTED' as const,
      execution: 'NOT_EXECUTED' as const,
      ledgerMutation: false as const,
    };
  };

  const memoryCreateHandler = async (request: any, reply: any) => {
    const payload = parseObject(request.body);
    if (!payload) {
      return failAction(reply, 400, 'INVALID_MEMORY_PAYLOAD', 'JSON object body required.');
    }
    const result = consentStore.recordMemory(payload);
    if (!result.ok) {
      return failAction(reply, result.statusCode, result.error, result.detail);
    }
    return reply.status(201).send({
      success: true,
      version: ETE_HOUSE_VERSION,
      status: 'SUPPORTED' as const,
      epistemicStatus: result.data.record.epistemicStatus,
      verifiedFact: false as const,
      memory: result.data.record,
      revisions: result.data.revisions,
      privacyLifecycle: result.data.privacyLifecycle,
      physicalControl: 'NOT_EXECUTED' as const,
      execution: 'NOT_EXECUTED' as const,
      ledgerMutation: false as const,
    });
  };

  const memoryCorrectHandler = async (request: any, reply: any) => {
    const params = (request?.params ?? {}) as Record<string, unknown>;
    const payload = parseObject(request.body) ?? {};
    const memoryId = typeof params.id === 'string' ? params.id : '';
    const result = consentStore.correctMemory(memoryId, payload);
    if (!result.ok) {
      return failAction(reply, result.statusCode, result.error, result.detail);
    }
    return {
      success: true,
      version: ETE_HOUSE_VERSION,
      status: 'SUPPORTED' as const,
      epistemicStatus: result.data.record.epistemicStatus,
      verifiedFact: false as const,
      memory: result.data.record,
      revisions: result.data.revisions,
      physicalControl: 'NOT_EXECUTED' as const,
      execution: 'NOT_EXECUTED' as const,
      ledgerMutation: false as const,
    };
  };

  const memoryWithdrawHandler = async (request: any, reply: any) => {
    const params = (request?.params ?? {}) as Record<string, unknown>;
    const payload = parseObject(request.body) ?? {};
    const memoryId = typeof params.id === 'string' ? params.id : '';
    const result = consentStore.withdrawMemory(memoryId, payload);
    if (!result.ok) {
      return failAction(reply, result.statusCode, result.error, result.detail);
    }
    return {
      success: true,
      version: ETE_HOUSE_VERSION,
      epistemicStatus: result.data.record.epistemicStatus,
      verifiedFact: false as const,
      memory: result.data.record,
      revisions: result.data.revisions,
      physicalControl: 'NOT_EXECUTED' as const,
      execution: 'NOT_EXECUTED' as const,
      ledgerMutation: false as const,
    };
  };

  const memoryDeleteHandler = async (request: any, reply: any) => {
    const params = (request?.params ?? {}) as Record<string, unknown>;
    const payload = parseObject(request.body) ?? {};
    const memoryId = typeof params.id === 'string' ? params.id : '';
    const result = consentStore.deleteMemory(memoryId, payload);
    if (!result.ok) {
      return failAction(reply, result.statusCode, result.error, result.detail);
    }
    return {
      success: true,
      version: ETE_HOUSE_VERSION,
      epistemicStatus: result.data.record.epistemicStatus,
      verifiedFact: false as const,
      memory: result.data.record,
      revisions: result.data.revisions,
      physicalControl: 'NOT_EXECUTED' as const,
      execution: 'NOT_EXECUTED' as const,
      ledgerMutation: false as const,
    };
  };

  for (const path of ['/v1/house/ete/memories/summary', '/api/v1/house/ete/memories/summary']) {
    fastify.get(path, memoriesSummaryHandler);
  }
  for (const path of ['/v1/house/ete/memories', '/api/v1/house/ete/memories']) {
    fastify.get(path, memoriesListHandler);
    fastify.post(path, memoryCreateHandler);
  }
  for (const path of ['/v1/house/ete/memories/:id/export', '/api/v1/house/ete/memories/:id/export']) {
    fastify.get(path, memoryExportHandler);
  }
  for (const path of ['/v1/house/ete/memories/:id/correct', '/api/v1/house/ete/memories/:id/correct']) {
    fastify.post(path, memoryCorrectHandler);
  }
  for (const path of ['/v1/house/ete/memories/:id/withdraw', '/api/v1/house/ete/memories/:id/withdraw']) {
    fastify.post(path, memoryWithdrawHandler);
  }
  for (const path of ['/v1/house/ete/memories/:id/delete', '/api/v1/house/ete/memories/:id/delete']) {
    fastify.post(path, memoryDeleteHandler);
  }

  const bridgeSummaryHandler = async () => ({
    success: true,
    version: ETE_HOUSE_VERSION,
    civicBridge: consentStore.bridgeSummary(),
    transport: 'NONE' as const,
    externalNetworkSent: false as const,
    physicalControl: 'NOT_EXECUTED' as const,
    execution: 'NOT_EXECUTED' as const,
    ledgerMutation: false as const,
    observedAt: new Date().toISOString(),
  });

  const bridgeListHandler = async (request: any, reply: any) => {
    const query = (request?.query ?? {}) as Record<string, unknown>;
    const consentId = typeof query.consentId === 'string' ? query.consentId : '';
    const actorId = typeof query.actorId === 'string' ? query.actorId : '';
    const result = consentStore.listBridgeExchanges(consentId, actorId);
    if (!result.ok) {
      return failAction(reply, result.statusCode, result.error, result.detail);
    }
    return {
      success: true,
      version: ETE_HOUSE_VERSION,
      count: result.data.length,
      exchanges: result.data,
      transport: 'NONE' as const,
      externalNetworkSent: false as const,
      physicalControl: 'NOT_EXECUTED' as const,
      execution: 'NOT_EXECUTED' as const,
      ledgerMutation: false as const,
    };
  };

  const bridgeProposeHandler = async (request: any, reply: any) => {
    const payload = parseObject(request.body);
    if (!payload) {
      return failAction(reply, 400, 'INVALID_BRIDGE_PAYLOAD', 'JSON object body required.');
    }
    const result = consentStore.proposeBridgeExchange(payload);
    if (!result.ok) {
      return failAction(reply, result.statusCode, result.error, result.detail);
    }
    return reply.status(201).send({
      success: true,
      version: ETE_HOUSE_VERSION,
      status: 'SUPPORTED' as const,
      dispatchStatus: result.data.dispatchStatus,
      exchange: result.data,
      transport: 'NONE' as const,
      externalNetworkSent: false as const,
      physicalControl: 'NOT_EXECUTED' as const,
      execution: 'NOT_EXECUTED' as const,
      ledgerMutation: false as const,
    });
  };

  const bridgeObserveHandler = async (request: any, reply: any) => {
    const params = (request?.params ?? {}) as Record<string, unknown>;
    const payload = parseObject(request.body) ?? {};
    const exchangeId = typeof params.id === 'string' ? params.id : '';
    const result = consentStore.observeBridgeResult(exchangeId, payload);
    if (!result.ok) {
      return failAction(reply, result.statusCode, result.error, result.detail);
    }
    return {
      success: true,
      version: ETE_HOUSE_VERSION,
      status: result.data.dispatchStatus === 'DIVERGENT' ? ('DIVERGENT' as const) : ('OBSERVED' as const),
      dispatchStatus: result.data.dispatchStatus,
      exchange: result.data,
      transport: 'NONE' as const,
      externalNetworkSent: false as const,
      physicalControl: 'NOT_EXECUTED' as const,
      execution: 'NOT_EXECUTED' as const,
      ledgerMutation: false as const,
    };
  };

  const bridgeDisconnectHandler = async (request: any, reply: any) => {
    const params = (request?.params ?? {}) as Record<string, unknown>;
    const payload = parseObject(request.body) ?? {};
    const exchangeId = typeof params.id === 'string' ? params.id : '';
    const result = consentStore.disconnectBridgeExchange(exchangeId, payload);
    if (!result.ok) {
      return failAction(reply, result.statusCode, result.error, result.detail);
    }
    return {
      success: true,
      version: ETE_HOUSE_VERSION,
      dispatchStatus: result.data.dispatchStatus,
      exchange: result.data,
      transport: 'NONE' as const,
      externalNetworkSent: false as const,
      physicalControl: 'NOT_EXECUTED' as const,
      execution: 'NOT_EXECUTED' as const,
      ledgerMutation: false as const,
    };
  };

  for (const path of ['/v1/house/ete/bridge/summary', '/api/v1/house/ete/bridge/summary']) {
    fastify.get(path, bridgeSummaryHandler);
  }
  for (const path of ['/v1/house/ete/bridge', '/api/v1/house/ete/bridge']) {
    fastify.get(path, bridgeListHandler);
    fastify.post(path, bridgeProposeHandler);
  }
  for (const path of ['/v1/house/ete/bridge/:id/observe', '/api/v1/house/ete/bridge/:id/observe']) {
    fastify.post(path, bridgeObserveHandler);
  }
  for (const path of ['/v1/house/ete/bridge/:id/disconnect', '/api/v1/house/ete/bridge/:id/disconnect']) {
    fastify.post(path, bridgeDisconnectHandler);
  }

  fastify.get('/v1/house/ete/consents/summary', async () => ({
    success: true,
    version: ETE_HOUSE_VERSION,
    consentSummary: consentStore.summary(),
    ledgerMutation: false as const,
    execution: 'NOT_EXECUTED' as const,
    observedAt: new Date().toISOString(),
  }));

  fastify.get('/v1/house/ete/consents', async (request: any, reply) => {
    const query = (request?.query ?? {}) as Record<string, unknown>;
    const participantId = typeof query.participantId === 'string' ? query.participantId : '';
    const actorId = typeof query.actorId === 'string' ? query.actorId : '';
    const result = consentStore.listForParticipant(participantId, actorId);
    if (!result.ok) {
      return jsonError(reply, result.statusCode, result.error, { detail: result.detail });
    }
    return {
      success: true,
      version: ETE_HOUSE_VERSION,
      count: result.data.length,
      consents: result.data,
      ledgerMutation: false as const,
      execution: 'NOT_EXECUTED' as const,
    };
  });

  fastify.get('/v1/house/ete/consents/:id/export', async (request: any, reply) => {
    const id = String(request?.params?.id ?? '');
    const query = (request?.query ?? {}) as Record<string, unknown>;
    const actorId = typeof query.actorId === 'string' ? query.actorId : '';
    const result = consentStore.exportConsent(id, actorId);
    if (!result.ok) {
      return jsonError(reply, result.statusCode, result.error, { detail: result.detail });
    }
    return {
      success: true,
      ...result.data,
      ledgerMutation: false as const,
      execution: 'NOT_EXECUTED' as const,
    };
  });

  fastify.post('/v1/house/ete/consents', async (request: any, reply) => {
    const payload = parseObject(request.body);
    if (!payload) {
      return jsonError(reply, 400, 'INVALID_CONSENT_PAYLOAD', { detail: 'JSON object body required.' });
    }
    const result = consentStore.grant(payload);
    if (!result.ok) {
      return jsonError(reply, result.statusCode, result.error, { detail: result.detail });
    }
    return reply.status(201).send({
      success: true,
      consent: result.data,
      consentSummary: consentStore.summary(),
      ledgerMutation: false as const,
      execution: 'NOT_EXECUTED' as const,
    });
  });

  fastify.post('/v1/house/ete/consents/:id/revoke', async (request: any, reply) => {
    const payload = parseObject(request.body) ?? {};
    const id = String(request?.params?.id ?? '');
    const result = consentStore.revoke(id, {
      actorId: payload.actorId,
      reason: payload.reason,
      nowIso: payload.nowIso,
    });
    if (!result.ok) {
      return jsonError(reply, result.statusCode, result.error, { detail: result.detail });
    }
    return {
      success: true,
      consent: result.data,
      consentSummary: consentStore.summary(),
      ledgerMutation: false as const,
      execution: 'NOT_EXECUTED' as const,
    };
  });

  fastify.post('/v1/house/ete/consents/:id/delete', async (request: any, reply) => {
    const payload = parseObject(request.body) ?? {};
    const id = String(request?.params?.id ?? '');
    const result = consentStore.erase(id, {
      actorId: payload.actorId,
      reason: payload.reason,
      nowIso: payload.nowIso,
    });
    if (!result.ok) {
      return jsonError(reply, result.statusCode, result.error, { detail: result.detail });
    }
    return {
      success: true,
      consent: result.data,
      consentSummary: consentStore.summary(),
      ledgerMutation: false as const,
      execution: 'NOT_EXECUTED' as const,
    };
  });

  fastify.post('/v1/house/ete/evaluate', async (request: any, reply) => {
    const payload = parseObject(request.body);
    if (!payload) {
      return jsonError(reply, 400, 'INVALID_ETE_EVALUATE_PAYLOAD', { detail: 'JSON object body required.' });
    }

    const intent = typeof payload.intent === 'string' ? payload.intent : '';
    const macroScope = Array.isArray(payload.macroScope)
      ? (payload.macroScope as EteMacroDimensionId[])
      : undefined;
    const organIds = Array.isArray(payload.organIds) ? (payload.organIds as EteOrganId[]) : undefined;
    const sanctuaryMode = payload.sanctuaryMode !== false;
    const networkEgressRequested = payload.networkEgressRequested === true;
    const emergencyException = parseObject(payload.emergencyException) as EteEmergencyException | null;
    const observation = parseObject(payload.observation) as EteObservationClaim | null;
    const expectedOutcome = typeof payload.expectedOutcome === 'string' ? payload.expectedOutcome : undefined;
    const observedOutcome = typeof payload.observedOutcome === 'string' ? payload.observedOutcome : undefined;

    const consentId = typeof payload.consentId === 'string' ? payload.consentId.trim() : '';
    const expectedScope = typeof payload.expectedScope === 'string' ? payload.expectedScope.trim() : '';
    const actorId = typeof payload.actorId === 'string' ? payload.actorId.trim() : '';
    const nowIso = typeof payload.nowIso === 'string' ? payload.nowIso : undefined;

    let consentClaim: EteConsentClaim | undefined;
    let storedRecordStatus: string | null = null;
    let storeMismatchReason: 'CONSENT_SCOPE_MISMATCH' | 'CONSENT_ACTOR_MISMATCH' | null = null;

    if (consentId) {
      const parsedNow = nowIso ? Date.parse(nowIso) : NaN;
      const stored = consentStore.getById(consentId, Number.isFinite(parsedNow) ? parsedNow : Date.now());
      if (stored) {
        storedRecordStatus = stored.status;
        if (actorId && actorId !== stored.participantId && actorId !== stored.guardianId) {
          storeMismatchReason = 'CONSENT_ACTOR_MISMATCH';
        } else if (expectedScope && stored.status !== 'DELETED' && stored.scope !== expectedScope) {
          storeMismatchReason = 'CONSENT_SCOPE_MISMATCH';
        } else {
          consentClaim = {
            optIn: stored.optIn,
            participantId: stored.participantId,
            contributorAttributed: stored.contributorAttributed,
            scope: stored.scope,
            revoked: stored.status === 'REVOKED',
            deleted: stored.status === 'DELETED',
            expiresAt: stored.expiresAt,
            nowIso,
          };
        }
      }
    }

    if (storeMismatchReason) {
      return {
        success: true,
        admitted: false,
        status: 'NOT_EXECUTED',
        reason: storeMismatchReason,
        detail:
          storeMismatchReason === 'CONSENT_ACTOR_MISMATCH'
            ? 'Requested actorId does not match the stored consent participant or guardian.'
            : 'Requested expectedScope does not match the purpose-bound stored consent scope.',
        consentId,
        storedConsentStatus: storedRecordStatus,
        sanctuaryMode,
        networkEgressRequested,
        physicalControl: 'NOT_EXECUTED' as const,
        execution: 'NOT_EXECUTED' as const,
        ledgerMutation: false as const,
      };
    }

    const evaluation = evaluateEteTransition({
      intent,
      macroScope,
      organIds,
      sanctuaryMode,
      networkEgressRequested,
      emergencyException: emergencyException ?? undefined,
      consent: consentClaim,
      observation: observation ?? undefined,
      expectedOutcome,
      observedOutcome,
    });

    return {
      success: evaluation.status !== 'DIVERGENT',
      consentId: consentId || null,
      storedConsentStatus: storedRecordStatus,
      ...evaluation,
    };
  });
}
