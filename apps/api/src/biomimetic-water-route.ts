/**
 * Oceanic Biomimetic & Water Intelligence HTTP Surface
 *   GET|POST /v1/house/biomimetic (and /api/v1/house/biomimetic)
 *
 * Executes the 4-step biomimetic FSM loop (Shark Scan -> Nautilus Ease(t) &
 * 8 Octopus Worker Arms -> Dolphin/Mantis Echolocation & Cavitation -> Coral
 * Output Contract Receipt) against live House tri-surface probes without
 * external execution or kai_ledger.json mutation.
 */
import type { FastifyInstance } from 'fastify';
import {
  evaluateBiomimeticWaterBody,
  type G0NullSpaceChannelsInput,
} from '@oceanicos/mini';
import type { EteConsentStore } from './ete-consent-store.js';
import {
  checkCompanionTensorHealth,
  collectHousePresenceSnapshot,
  VOICE_BRIDGE_ORGANS,
  type PresenceRouteOptions,
} from './presence-bridge-route.js';

type JsonError = (reply: any, status: number, error: string, extra?: Record<string, unknown>) => unknown;

function parseObject(body: unknown): Record<string, unknown> | null {
  return body && typeof body === 'object' && !Array.isArray(body)
    ? (body as Record<string, unknown>)
    : null;
}

export type BiomimeticWaterRouteOptions = {
  presenceOptions?: PresenceRouteOptions;
  onEvent?: (event: string, data: Record<string, unknown>) => void;
};

export function registerBiomimeticWaterRoutes(
  fastify: FastifyInstance,
  consentStore: EteConsentStore,
  jsonError: JsonError,
  options: BiomimeticWaterRouteOptions = {},
): void {
  const probeFn = options.presenceOptions?.probeUrl;
  const companionFetch = options.presenceOptions?.companionFetch;

  const biomimeticHandler = async (request: any, reply: any) => {
    const query = (request?.query ?? {}) as Record<string, unknown>;
    const body = request.method === 'POST' ? parseObject(request.body) : null;
    if (request.method === 'POST' && request.body !== undefined && !body) {
      return jsonError(reply, 400, 'INVALID_BIOMIMETIC_PAYLOAD', {
        detail: 'JSON object body required.',
      });
    }

    const src = body ?? query;
    const sanctuary = consentStore.getSanctuaryStatus();

    const settled = await Promise.allSettled([
      collectHousePresenceSnapshot(probeFn),
      checkCompanionTensorHealth({ organ: VOICE_BRIDGE_ORGANS[0], companionFetch }),
    ]);

    const snapshot =
      settled[0].status === 'fulfilled'
        ? settled[0].value
        : await collectHousePresenceSnapshot(async () => false);
    const companionHealth = settled[1].status === 'fulfilled' ? settled[1].value : null;

    const webPort = snapshot.ports.find((p) => p.id === 'web');
    const apiPort = snapshot.ports.find((p) => p.id === 'api');

    const result = await evaluateBiomimeticWaterBody({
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
      triSurfacePorts: {
        web3000: Boolean(webPort?.online),
        api5000: apiPort ? Boolean(apiPort.online) : true,
        companion8088: Boolean(companionHealth?.companionOnline),
      },
    });

    if (result.httpStatus === 200) {
      options.onEvent?.('BIOMIMETIC_WATER_PULSE', {
        actionId: 'house-biomimetic-water',
        status: result.status,
        organ: result.receipt.biomimetic_organ,
        phase_t: result.nautilus.phase_t,
        stage: result.nautilus.stage,
        ease: result.nautilus.ease,
        hashPrefix: result.receipt.evidence_hash.slice(0, 12),
      });
    }

    return reply.status(result.httpStatus).send({
      success: result.status !== 'DIVERGENT' && result.httpStatus === 200,
      sanctuary,
      ...result,
      observedAt: new Date().toISOString(),
    });
  };

  for (const path of ['/v1/house/biomimetic', '/api/v1/house/biomimetic']) {
    fastify.get(path, biomimeticHandler);
    fastify.post(path, biomimeticHandler);
  }
}
