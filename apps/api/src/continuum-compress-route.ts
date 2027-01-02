/**
 * Four-Pillar Continuum Compress & Expand Routes
 *   GET|POST /v1/house/continuum/compress (and /api/v1/house/continuum/compress)
 *   POST     /v1/house/continuum/expand   (and /api/v1/house/continuum/expand)
 *
 * Bridges Meaning, Omi Souls, Notion Soul AI, and Oceanicos into one bounded,
 * lossless 4×4×4×4 compress↔expand API surface. External Notion MCP and offline
 * services remain UNKNOWN unless observed.
 */
import type { FastifyInstance } from 'fastify';
import {
  compressFourPillarContinuum,
  expandFourPillarContinuum,
  type ConnectorObservationStore,
} from '@oceanicos/mini';
import type { EteConsentStore } from './ete-consent-store.js';
import {
  NOTION_CANONICAL_ROLES,
  NOTION_CANONICAL_ROOMS,
} from './notion-route.js';
import { resolveWorkspaceRoot } from './pc-browse-route.js';
import {
  checkCompanionTensorHealth,
  collectHousePresenceSnapshot,
  VOICE_BRIDGE_ORGANS,
  type PresenceRouteOptions,
} from './presence-bridge-route.js';
import type { VroVaultStore } from './vro-vault-store.js';

type JsonError = (reply: any, status: number, error: string, extra?: Record<string, unknown>) => unknown;

export type ContinuumCompressRouteOptions = {
  presenceOptions?: PresenceRouteOptions;
  observationStore?: ConnectorObservationStore;
  repoRoot?: string;
  onEvent?: (event: string, data: Record<string, unknown>) => void;
};

export function registerContinuumCompressRoutes(
  fastify: FastifyInstance,
  vaultStore: VroVaultStore,
  consentStore: EteConsentStore,
  jsonError: JsonError,
  options: ContinuumCompressRouteOptions = {},
): void {
  const probeFn = options.presenceOptions?.probeUrl;
  const companionFetch = options.presenceOptions?.companionFetch;

  const compressHandler = async (request: any, reply: any) => {
    const query = (request.query ?? {}) as Record<string, unknown>;
    const body =
      request.body && typeof request.body === 'object' && !Array.isArray(request.body)
        ? (request.body as Record<string, unknown>)
        : {};

    const rawIntent = body.intent ?? query.intent;
    const intent = typeof rawIntent === 'string' && rawIntent.trim() ? rawIntent.trim() : undefined;
    const observeRepo = body.observeRepo !== false && query.observeRepo !== '0';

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
    const ollamaPort = snapshot.ports.find((p) => p.id === 'ollama');

    const store = options.observationStore;
    const notionObservations = store
      ? store
          .all()
          .filter(
            (entry) => entry.system === 'notion' || entry.connectorId.toLowerCase().includes('notion'),
          )
      : [];
    const verifiedNotion = notionObservations.filter(
      (entry) => entry.observation.status === 'VERIFIED',
    );
    const storeIntegrity = store ? store.verifyIntegrity() : true;
    const notionVerified = storeIntegrity !== false && verifiedNotion.length > 0;
    const latestNotionAt = verifiedNotion.at(-1)?.observation.observedAt ?? null;

    const vaultSummary = vaultStore.summary();
    const repoRoot = observeRepo
      ? options.repoRoot ?? resolveWorkspaceRoot(process.cwd())
      : undefined;

    const report = await compressFourPillarContinuum({
      intent,
      sanctuaryEnforcement: sanctuary.enforcement,
      checkoutRoot: repoRoot,
      surfacePaths: Array.isArray(body.surfacePaths) ? body.surfacePaths : undefined,
      payload:
        body.payload && typeof body.payload === 'object' && !Array.isArray(body.payload)
          ? (body.payload as Record<string, unknown>)
          : null,
      runtime: {
        activePortsCount: snapshot.activePortsCount,
        totalPorts: snapshot.totalPorts,
        ollamaOnline: Boolean(ollamaPort?.online),
        companionOnline: Boolean(companionHealth?.companionOnline),
        webOnline: Boolean(webPort?.online),
        vaultEntriesCount: vaultSummary.total,
        vaultChainValid: vaultSummary.chain.valid,
      },
      notion: {
        connectorAuthVerified: notionVerified,
        externalConnectorAuth: notionVerified ? 'CONNECTED_MCP_SESSION' : 'UNKNOWN',
        rolesCount: NOTION_CANONICAL_ROLES.length,
        roomsCount: NOTION_CANONICAL_ROOMS.length,
        liveReadBackAt: latestNotionAt,
      },
    });

    if (report.status === 'DIVERGENT') {
      return reply.status(422).send({
        success: false,
        ...report,
      });
    }

    options.onEvent?.('CONTINUUM_FOUR_PILLAR_COMPRESSED', {
      actionId: 'house-continuum-compress',
      status: report.status,
      records: report.matrix.records,
      roundTripStatus: report.matrix.roundTripStatus,
      hashPrefix: report.summaryDigest.slice(0, 12),
    });

    return reply.status(200).send({
      success: true,
      sanctuary,
      ...report,
    });
  };

  for (const path of ['/v1/house/continuum/compress', '/api/v1/house/continuum/compress']) {
    fastify.get(path, compressHandler);
    fastify.post(path, compressHandler);
  }

  for (const expandPath of ['/v1/house/continuum/expand', '/api/v1/house/continuum/expand']) {
    fastify.post(expandPath, async (request, reply) => {
      if (!request.body || typeof request.body !== 'object' || Array.isArray(request.body)) {
        return jsonError(reply, 400, 'INVALID_CONTINUUM_EXPANSION', {
          detail: 'JSON object body containing compression is required.',
          execution: 'NOT_EXECUTED',
          ledgerMutation: false,
        });
      }
      const expanded = expandFourPillarContinuum(request.body);
      if (expanded.status !== 'EXPANDED') {
        return reply.status(400).send({
          success: false,
          code: 'INVALID_CONTINUUM_EXPANSION',
          ...expanded,
        });
      }
      return reply.status(200).send({
        success: true,
        ...expanded,
      });
    });
  }
}
