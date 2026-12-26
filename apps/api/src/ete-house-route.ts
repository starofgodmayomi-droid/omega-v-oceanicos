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
import type { EteConsentStore } from './ete-consent-store.js';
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
  options: { presenceOptions?: PresenceRouteOptions } = {},
): void {
  const probeFn = options.presenceOptions?.probeUrl;

  const houseEteHandler = async () => {
    const snapshot = await collectHousePresenceSnapshot(probeFn);
    const body = foldSingleHouseBody(snapshot);
    const consentRegistry = consentStore.summary();
    const sanctuaryRuntime = consentStore.getSanctuaryStatus();
    const resourceVisibility = consentStore.resourceSummary();
    return {
      ...foldEteHouseBody(body, { consentRegistry, sanctuaryRuntime, resourceVisibility }),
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
