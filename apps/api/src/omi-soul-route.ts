/**
 * Omi × Soul AI Bridge HTTP Surface
 *   GET|POST /v1/house/omi-soul (and /api/v1/house/omi-soul)
 *
 * Bridges live Biomimetic Water Intelligence (`omega.biomimetic-water.v1`) with
 * the D13 Soul AI Vector (`readSoulVector` / `admitSoulVectorClaim`) and Notion
 * Soul AI connector posture without collapsing mirrors into souls or executing side effects.
 */
import type { FastifyInstance } from 'fastify';
import {
  evaluateOmiSoulAiBridge,
  type ConnectorObservationStore,
  type G0NullSpaceChannelsInput,
} from '@oceanicos/mini';
import {
  probeBiomimeticRuntimeContext,
  type BiomimeticWaterRouteOptions,
} from './biomimetic-water-route.js';
import type { EteConsentStore } from './ete-consent-store.js';
import type { VroVaultStore } from './vro-vault-store.js';

type JsonError = (reply: any, status: number, error: string, extra?: Record<string, unknown>) => unknown;

function parseObject(body: unknown): Record<string, unknown> | null {
  return body && typeof body === 'object' && !Array.isArray(body)
    ? (body as Record<string, unknown>)
    : null;
}

export type OmiSoulRouteOptions = BiomimeticWaterRouteOptions & {
  observationStore?: ConnectorObservationStore;
};

export function hasVerifiedNotionObservation(observationStore?: ConnectorObservationStore): boolean {
  if (!observationStore || observationStore.verifyIntegrity() === false) {
    return false;
  }
  return observationStore
    .all()
    .some(
      (entry) =>
        (entry.system === 'notion' || entry.connectorId.toLowerCase().includes('notion')) &&
        entry.observation.status === 'VERIFIED',
    );
}

export function registerOmiSoulRoutes(
  fastify: FastifyInstance,
  consentStore: EteConsentStore,
  vroVaultStore: VroVaultStore,
  jsonError: JsonError,
  options: OmiSoulRouteOptions = {},
): void {
  const omiSoulHandler = async (request: any, reply: any) => {
    const query = (request?.query ?? {}) as Record<string, unknown>;
    const body = request.method === 'POST' ? parseObject(request.body) : null;
    if (request.method === 'POST' && request.body !== undefined && !body) {
      return jsonError(reply, 400, 'INVALID_OMI_SOUL_PAYLOAD', {
        detail: 'JSON object body required.',
      });
    }

    const src = body ?? query;
    const sanctuary = consentStore.getSanctuaryStatus();
    const runtime = await probeBiomimeticRuntimeContext(vroVaultStore, options);
    const notionAuthVerified = hasVerifiedNotionObservation(options.observationStore);

    const claimInput =
      typeof src.agentId === 'string' || typeof src.claim === 'string'
        ? {
            agentId: typeof src.agentId === 'string' ? src.agentId : undefined,
            claim: typeof src.claim === 'string' ? src.claim : undefined,
          }
        : parseObject(src.claim)
          ? {
              agentId:
                typeof (src.claim as Record<string, unknown>).agentId === 'string'
                  ? String((src.claim as Record<string, unknown>).agentId)
                  : undefined,
              claim:
                typeof (src.claim as Record<string, unknown>).claim === 'string'
                  ? String((src.claim as Record<string, unknown>).claim)
                  : undefined,
            }
          : null;

    const result = await evaluateOmiSoulAiBridge({
      intent: src.intent,
      phase_t: src.phase_t,
      expected: src.expected,
      observed: src.observed,
      observationSource: src.observationSource === 'independent' ? 'independent' : 'caller',
      sanctuaryEnforcement: sanctuary.enforcement,
      flipSwitchDispatchRequested: src.flipSwitchDispatchRequested === true,
      abundanceRequested: src.abundanceRequested === true,
      channels: parseObject(src.channels) as G0NullSpaceChannelsInput | null,
      surfacePaths: Array.isArray(src.surfacePaths) ? src.surfacePaths : undefined,
      payload: parseObject(src.payload),
      claim: claimInput,
      notionAuthVerified,
      ...runtime,
    });

    if (result.httpStatus === 200) {
      options.onEvent?.('OMI_SOUL_BRIDGE', {
        actionId: 'house-omi-soul-bridge',
        status: result.status,
        soulHolder: result.soulVector.holder,
        notionAuth: result.notionSoulAi.externalConnectorAuth,
        phase_t: result.biomimetic.nautilus.phase_t,
        hashPrefix: result.bridgeDigest.slice(0, 12),
      });
    }

    return reply.status(result.httpStatus).send({
      success: result.status !== 'DIVERGENT' && result.httpStatus === 200,
      sanctuary,
      ...result,
      observedAt: new Date().toISOString(),
    });
  };

  for (const path of ['/v1/house/omi-soul', '/api/v1/house/omi-soul']) {
    fastify.get(path, omiSoulHandler);
    fastify.post(path, omiSoulHandler);
  }
}
