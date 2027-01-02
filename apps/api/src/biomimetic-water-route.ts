/**
 * Oceanic Biomimetic & Water Intelligence HTTP Surface
 *   GET|POST /v1/house/biomimetic (and /api/v1/house/biomimetic)
 *
 * Executes the 4-step biomimetic FSM loop (Shark Scan -> Nautilus Ease(t) &
 * 8 Octopus Worker Arms -> Dolphin/Mantis Echolocation & Cavitation -> Coral
 * Output Contract Receipt) against live House tri-surface (:3000/:5000/:8088),
 * Abyssal Anglerfish Ollama (:11434), and VRØ Coral hash-chain telemetry without
 * external execution or kai_ledger.json mutation.
 */
import { createHash } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import {
  evaluateBiomimeticWaterBody,
  type G0NullSpaceChannelsInput,
} from '@oceanicos/mini';
import type { EteConsentStore } from './ete-consent-store.js';
import { extractOllamaModelNames, resolveConfiguredLlm } from './llm-health.js';
import {
  checkCompanionTensorHealth,
  collectHousePresenceSnapshot,
  VOICE_BRIDGE_ORGANS,
  type PresenceRouteOptions,
} from './presence-bridge-route.js';
import type { VroVaultRecord, VroVaultStore } from './vro-vault-store.js';

type JsonError = (reply: any, status: number, error: string, extra?: Record<string, unknown>) => unknown;

function parseObject(body: unknown): Record<string, unknown> | null {
  return body && typeof body === 'object' && !Array.isArray(body)
    ? (body as Record<string, unknown>)
    : null;
}

export type BiomimeticWaterRouteOptions = {
  presenceOptions?: PresenceRouteOptions;
  ollamaModelsProbe?: () => Promise<string[] | null>;
  onEvent?: (event: string, data: Record<string, unknown>) => void;
};

export type BiomimeticRuntimeContext = {
  triSurfacePorts: {
    web3000: boolean;
    api5000: boolean;
    companion8088: boolean;
  };
  anglerfishBrain: {
    ollama11434Online: boolean;
    models: string[];
  };
  coralReef: {
    entriesTotal: number;
    verifiedCount: number;
    chainValid: boolean;
    tipHash: string | null;
    latestVerifiedCheckpoint: { id: string; sequence: number; entryHash: string } | null;
  };
};

export async function probeBiomimeticRuntimeContext(
  vroVaultStore: VroVaultStore,
  options: BiomimeticWaterRouteOptions = {},
): Promise<BiomimeticRuntimeContext> {
  const probeFn = options.presenceOptions?.probeUrl;
  const companionFetch = options.presenceOptions?.companionFetch;
  const { isLocalOllama, ollamaOrigin } = resolveConfiguredLlm();

  const settled = await Promise.allSettled([
    collectHousePresenceSnapshot(probeFn),
    checkCompanionTensorHealth({ organ: VOICE_BRIDGE_ORGANS[0], companionFetch }),
    options.ollamaModelsProbe
      ? options.ollamaModelsProbe()
      : isLocalOllama
        ? extractOllamaModelNames(`${ollamaOrigin}/api/tags`, 800)
        : Promise.resolve(null),
  ]);

  const snapshot =
    settled[0].status === 'fulfilled'
      ? settled[0].value
      : await collectHousePresenceSnapshot(async () => false);
  const companionHealth = settled[1].status === 'fulfilled' ? settled[1].value : null;
  const ollamaModels = settled[2].status === 'fulfilled' ? settled[2].value : null;

  const vaultSummary = vroVaultStore.summary();
  const latestVerifiedEntry = vroVaultStore
    .list(20)
    .find((entry) => entry.status === 'VERIFIED');

  const webPort = snapshot.ports.find((p) => p.id === 'web');
  const apiPort = snapshot.ports.find((p) => p.id === 'api');

  return {
    triSurfacePorts: {
      web3000: Boolean(webPort?.online),
      api5000: apiPort ? Boolean(apiPort.online) : true,
      companion8088: Boolean(companionHealth?.companionOnline),
    },
    anglerfishBrain: {
      ollama11434Online: Array.isArray(ollamaModels),
      models: ollamaModels ?? [],
    },
    coralReef: {
      entriesTotal: vaultSummary.total,
      verifiedCount: vaultSummary.verified,
      chainValid: vaultSummary.chain.valid,
      tipHash: vaultSummary.chain.tipHash,
      latestVerifiedCheckpoint: latestVerifiedEntry
        ? {
            id: latestVerifiedEntry.id,
            sequence: latestVerifiedEntry.sequence,
            entryHash: latestVerifiedEntry.entryHash,
          }
        : null,
    },
  };
}

export function registerBiomimeticWaterRoutes(
  fastify: FastifyInstance,
  consentStore: EteConsentStore,
  vroVaultStore: VroVaultStore,
  jsonError: JsonError,
  options: BiomimeticWaterRouteOptions = {},
): void {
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
    const runtime = await probeBiomimeticRuntimeContext(vroVaultStore, options);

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
      ...runtime,
    });

    let coralStagedEntry: VroVaultRecord | null = null;
    const stageCoralRequested = request.method === 'POST' && src.stageCoral === true;
    if (stageCoralRequested && result.status === 'VERIFIED') {
      const expectedText = result.receipt.action;
      const expectedDigest = createHash('sha256').update(expectedText, 'utf8').digest('hex');
      coralStagedEntry = vroVaultStore.appendStaged({
        intent: result.intent,
        expected: expectedText,
        expectedDigest,
        target: 'local-coral-vro-vault',
        vr0Digest: result.receipt.evidence_hash,
        vectorCount: result.octopusArms.length,
        g0AnnihilatedCount: 0,
      });
    }

    if (result.httpStatus === 200) {
      options.onEvent?.('BIOMIMETIC_WATER_PULSE', {
        actionId: 'house-biomimetic-water',
        status: result.status,
        organ: result.receipt.biomimetic_organ,
        phase_t: result.nautilus.phase_t,
        stage: result.nautilus.stage,
        ease: result.nautilus.ease,
        coralStagedId: coralStagedEntry?.id ?? null,
        hashPrefix: result.receipt.evidence_hash.slice(0, 12),
      });
    }

    return reply.status(result.httpStatus).send({
      success: result.status !== 'DIVERGENT' && result.httpStatus === 200,
      sanctuary,
      ...result,
      coralStagedEntry,
      ...(stageCoralRequested && result.status !== 'VERIFIED'
        ? { stageCoralSkippedReason: 'NOT_VERIFIED_FOR_CORAL_STAGING' }
        : {}),
      observedAt: new Date().toISOString(),
    });
  };

  for (const path of ['/v1/house/biomimetic', '/api/v1/house/biomimetic']) {
    fastify.get(path, biomimeticHandler);
    fastify.post(path, biomimeticHandler);
  }
}
