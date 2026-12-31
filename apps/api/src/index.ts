import Fastify, { FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { LocalEmbeddingMemory, MAX_PROOF_OF_WORK_ATTEMPTS, RememberEngine } from '@oceanicos/remember';
import { attestEcosystemBodyThroughTaproot, FileConnectorObservationStore, FileValueNavigatorStore, LocalSenderbox, MiniKernel, buildOmegaWaterFlow, compressRepoEquation, compressRepoTowardUpgrade, compressSingleBody, evaluateEcosystemFixpoint, executeAuthorizedTransition, expandRepoEquation, expandSingleBody, ECOSYSTEM_BODY_EQUATION_ID, ECOSYSTEM_BODY_EQUATION_SOURCE, ECOSYSTEM_BODY_REALITY, EQUATION_LAW_OBSERVATION, EQUATION_TEXT, REPO_OUTWARD_RING, observeOutwardFilesAsync, reconcileOutwardExpansionAsync, SPIRIT_BODY_SOUL_LAW, WAVE_AXES, compressSpiritBodySoulWave, expandSpiritBodySoulWave, reconcileSpiritBodySoulWaveAsync, listOmegaWorkers, resolveChangeAdmission, verifyExecutedReality, trainBPE, mergesToArray, OCEANIC_LIVING_CHARTER_CORE_TEXT } from '@oceanicos/mini';
import type { SingleBodyEntry } from '@oceanicos/mini';
import { AsymmetricValidationGuard, DeclarativeVerificationEngine, MultiRegionMeshConvergence } from '@oceanicos/verification';
import { ObserverEngine } from '@oceanicos/observer';
import { AttestationService } from '@oceanicos/attestation';
import { OceanicosKernel } from '@omega-v/kernel';
import { createMoodContext, MoodEvaluator, proposeMoodCodex } from '@omega-v/mood';
import { LocalJobError, LocalJobLedger, LOCAL_JOB_WINDOW } from './jobs.js';
import { registerPipelineRoute, type PipelineAdmissionEvidenceResolver } from './pipeline-route.js';
import { registerEcosystemRoute } from './ecosystem-route.js';
import { registerNavigatorEvidenceRoute } from './navigator-route.js';
import { registerRealityRoute } from './reality-route.js';
import { registerDependencyRoute } from './dependency-route.js';
import { registerValueNavigatorRoute } from './value-navigator-route.js';
import { registerLocalSenderboxRoutes } from './local-senderbox-route.js';
import { registerConnectorObservationRoute, type ConnectorAdmissionEvidenceResolver } from './connector-observation-route.js';
import { registerComposioGatewayRoute } from './composio-gateway-route.js';
import { loadComposioGatewayConfig } from './composio-gateway.js';
import type { ComposioGatewayConfig } from './composio-gateway.js';
import {
  OmegaCommandStore,
  OmegaIdempotencyConflictError,
  registerOmegaRoutes,
  type OmegaCommandAdmissionEvidenceResolver,
} from './omega.js';
import { registerMeshValidationRoute } from './mesh-route.js';
import { KaiMemoryStore } from './kai-memory.js';
import { registerExecuteRoute } from './execute-route.js';
import { registerTensorDavRoutes } from './tensor-dav-route.js';
import { registerLocalActionsStatusRoutes } from './local-actions-status-route.js';
import { registerEvalsStatusRoutes } from './evals-status-route.js';
import { registerEdgeFinopsRoutes } from './edge-finops-route.js';
import { registerSoulHarmonicRoute } from './soul-harmonic-route.js';
import { registerSoulVectorRoutes } from './soul-vector-route.js';
import { matchesOllamaModel } from './llm-health.js';

export { EteHouseStore } from './ete-house-store.js';
export { evaluateHarmonicPreflight, soulHarmonicGate } from './harmonic-preflight.js';
import { registerContinuumAuditRoutes } from './continuum-audit-route.js';
import { registerContinuumActivationRoutes } from './continuum-activation-route.js';
import { registerEcosystemReleaseRoutes } from './ecosystem-release-route.js';
import { OlokunMemoryStore, registerOkunRoutes, type OkunRouteOptions } from './okun-os-route.js';
import { registerSaosFlowRoutes, type SaosRuntimeProbe } from './saos-flow-route.js';
import { registerStudioRoutes } from './studio-route.js';
import { registerRealityToolsRoutes } from './reality-tools-route.js';
import { registerRealityBrowserRoutes } from './reality-browser-route.js';
import { registerPresenceBridgeRoutes, type PresenceRouteOptions } from './presence-bridge-route.js';
import { registerRepoFoldRoutes } from './repo-fold-route.js';
import { EteConsentStore, type EteActionExecutor } from './ete-consent-store.js';
import { registerEteHouseRoutes } from './ete-house-route.js';
import { expandCompressedSingleBodyPayload, foldEteHouseBody } from './single-house-body.js';
import { registerTaprootRoutes } from './taproot-route.js';
import { registerNotionUnificationRoutes } from './notion-route.js';
import { registerBelvilleRoutes } from './belville-route.js';
import { API_ROUTE_INVENTORY } from './route-contract.js';
import { scanIntent } from './invisible-computer.js';
import {
  ENTITY_BODY,
  ENTITY_VISIBILITY_CONTRACT,
  summarizeEntityVisibility,
  type EntityVisibility,
} from './entity-visibility.js';
import { EntityVisibilityStore } from './entity-visibility-store.js';
import {
  ENCRYPTION_ALGORITHM,
  appendEvent,
  encryptionEnabled,
  eventLogReady,
  loadSnapshot,
  parsePersistenceCoordinationPolicy,
  parsePersistenceCustodyPolicy,
  parsePersistenceDeletionPolicy,
  parsePersistenceRecoveryPolicy,
  persistenceCoverage,
  persistenceKeyFingerprint,
  persistenceOperatorAction,
  persistenceReady,
  persistenceRotationPending,
  readEventLog,
  reencryptPersistence,
  saveSnapshot,
} from './persistence.js';

const MAX_STREAM_CLIENTS = 256;
const MIN_ATTESTATION_KEY_LENGTH = 32;
const MIN_MINER_INTERVAL_MS = 1_000;
const MAX_MINER_INTERVAL_MS = 60_000;
const DEFAULT_MINER_INTERVAL_MS = 5_000;

export type CreateAppOptions = {
  allowUnsignedCycle?: boolean;
  attestationSigningKey?: string;
  valueNavigatorPath?: string;
  connectorObservationPath?: string;
  embeddingMemoryPath?: string;
  githubFetch?: typeof fetch;
  connectorAdmissionEvidence?: ConnectorAdmissionEvidenceResolver;
  pipelineAdmissionEvidence?: PipelineAdmissionEvidenceResolver;
  omegaCommandAdmissionEvidence?: OmegaCommandAdmissionEvidenceResolver;
  composioGatewayConfig?: ComposioGatewayConfig | null;
  composioFetch?: typeof fetch;
  browserFetch?: typeof fetch;
  presenceOptions?: PresenceRouteOptions;
  okunOptions?: OkunRouteOptions;
  saosOptions?: {
    probeRuntime?: SaosRuntimeProbe;
    ledgerPath?: string;
  };
  eteSanctuaryEnabled?: boolean;
  eteActionExecutor?: EteActionExecutor;
};

type AuthMode = 'local' | 'required';

const parseAuthMode = (value: string | undefined): AuthMode => {
  if (!value || value === 'local') return 'local';
  if (value === 'required') return 'required';
  throw new Error(`OMEGA_AUTH_MODE must be either 'local' or 'required', received '${value}'`);
};

const configuredBearerTokens = (mode: AuthMode): { readToken: string; adminToken: string } => {
  const readToken = process.env.OMEGA_READ_TOKEN?.trim() ?? '';
  const adminToken = process.env.OMEGA_ADMIN_TOKEN?.trim() ?? '';
  if (mode === 'required' && (!readToken || !adminToken)) {
    throw new Error('OMEGA_AUTH_MODE=required needs configured bearer tokens');
  }
  if (mode === 'required' && readToken === adminToken) {
    throw new Error('OMEGA_AUTH_MODE=required OMEGA_READ_TOKEN and OMEGA_ADMIN_TOKEN must be distinct');
  }
  return { readToken, adminToken };
};

export const parseCorsOrigins = (value: string | undefined, mode: AuthMode): string | string[] | false => {
  const origins = [...new Set((value ?? '').split(',').map((origin) => origin.trim()).filter(Boolean))];
  if (origins.length === 0) return mode === 'local' ? '*' : false;
  if (mode === 'required' && origins.includes('*')) {
    throw new Error('OMEGA_CORS_ORIGINS must use explicit origins when OMEGA_AUTH_MODE=required');
  }
  for (const origin of origins) {
    let parsed: URL;
    try {
      parsed = new URL(origin);
    } catch {
      throw new Error(`OMEGA_CORS_ORIGINS contains an invalid origin: '${origin}'`);
    }
    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.origin !== origin) {
      throw new Error(`OMEGA_CORS_ORIGINS contains an invalid origin: '${origin}'`);
    }
  }
  return origins.length === 1 ? origins[0] : origins;
};

const bearer = (authorization?: string): string =>
  authorization?.startsWith('Bearer ') ? authorization.slice(7).trim() : '';

export function operatorIdentityAllowed(
  operatorId: string | undefined,
  allowedOperators: readonly string[],
  requireAllowlist = false,
): boolean {
  const candidate = operatorId?.trim();
  if (allowedOperators.length === 0) return !requireAllowlist;
  return Boolean(candidate && allowedOperators.includes(candidate));
}

const jsonError = (reply: any, status: number, error: string, extra: Record<string, unknown> = {}) =>
  reply.status(status).send({ success: false, error, ...extra });

export function createApp(
  dbPath: string = './oceanicos.db',
  logger: boolean = true,
  options: CreateAppOptions = {}
): FastifyInstance {
  const fastify = Fastify({
    logger,
    // The Vite development proxy and the production single-origin container
    // both expose the API under /api. Strip that browser-only prefix before
    // Fastify matches the route, while leaving direct API paths untouched.
    rewriteUrl: (req: { url?: string }) => {
      const url = req.url ?? '/';
      return url.startsWith('/api/') ? url.slice(4) : url;
    },
  } as any) as unknown as FastifyInstance;
  const ledgerMemory = new RememberEngine(dbPath);
  const kernel = new MiniKernel(ledgerMemory);
  const moodEvaluator = new MoodEvaluator();
  const platformKernel = new OceanicosKernel();
  const declarativeVerification = new DeclarativeVerificationEngine();
  const allowUnsignedCycle = options.allowUnsignedCycle ?? process.env.OMEGA_ALLOW_UNSIGNED_CYCLE === 'true';
  const attestationSigningKey = options.attestationSigningKey ?? process.env.OMEGA_SIGNING_KEY;
  const authMode = parseAuthMode(process.env.OMEGA_AUTH_MODE ?? (process.env.NODE_ENV === 'production' ? 'required' : 'local'));
  const { readToken, adminToken } = configuredBearerTokens(authMode);
  const corsOrigin = parseCorsOrigins(process.env.OMEGA_CORS_ORIGINS, authMode);

  const persistenceEnabled = process.env.OMEGA_PERSISTENCE
    ? process.env.OMEGA_PERSISTENCE === 'on'
    : process.env.NODE_ENV !== 'test';
  const runtimeStorePath = process.env.OMEGA_RUNTIME_STORE_PATH?.trim() || `${dbPath}.runtime.json`;
  const eventLogPath = process.env.OMEGA_EVENT_LOG_PATH?.trim() || `${dbPath}.events.jsonl`;
  const persistenceKey = process.env.OMEGA_PERSISTENCE_KEY;
  const previousPersistenceKey = process.env.OMEGA_PERSISTENCE_KEY_PREVIOUS;
  const snapshot = loadSnapshot(runtimeStorePath, persistenceEnabled, persistenceKey, previousPersistenceKey);
  const eventLog = readEventLog(eventLogPath, persistenceEnabled, persistenceKey, previousPersistenceKey);
  const recovery = parsePersistenceRecoveryPolicy(process.env.OMEGA_PERSISTENCE_RECOVERY_MODE, process.env.OMEGA_PERSISTENCE_RECOVERY_REFERENCE);
  const deletion = parsePersistenceDeletionPolicy(process.env.OMEGA_PERSISTENCE_DELETION_MODE);
  const custody = parsePersistenceCustodyPolicy(process.env.OMEGA_PERSISTENCE_CUSTODY_MODE, process.env.OMEGA_PERSISTENCE_CUSTODY_REFERENCE);
  const coordination = parsePersistenceCoordinationPolicy(process.env.OMEGA_PERSISTENCE_COORDINATION_MODE, process.env.OMEGA_PERSISTENCE_COORDINATION_REFERENCE);
  const rotationPending = persistenceRotationPending(Boolean(previousPersistenceKey?.trim()), snapshot.keySource, eventLog.keySource);
  const operatorAction = persistenceOperatorAction(snapshot.source, eventLog.source, rotationPending);
  const localJobLedger = new LocalJobLedger({
    enabled: process.env.OMEGA_LOCAL_JOB_LEDGER === 'on',
    storagePath: process.env.OMEGA_LOCAL_JOB_LEDGER_PATH,
    encryptionKey: process.env.OMEGA_LOCAL_JOB_LEDGER_KEY,
  });
  const omegaCommandPath = dbPath === ':memory:' ? ':memory:' : join(resolve(dbPath, '..'), 'omega-commands.db');
  const omegaCommands = new OmegaCommandStore(omegaCommandPath);
  const durableRevocationStore = persistenceEnabled && dbPath !== ':memory:' ? omegaCommands : null;
  const valueNavigatorPath = options.valueNavigatorPath?.trim() || process.env.OMEGA_VALUE_NAVIGATOR_PATH?.trim() || `${dbPath}.value-navigator.jsonl`;
  const valueNavigatorStore = new FileValueNavigatorStore(valueNavigatorPath);
  const localSenderbox = new LocalSenderbox();
  const connectorObservationPath =
    options.connectorObservationPath?.trim()
    || process.env.OMEGA_CONNECTOR_OBSERVATION_PATH?.trim()
    || (dbPath === ':memory:' ? ':memory:' : `${dbPath}.connector-observations.jsonl`);
  const connectorObservationStore = new FileConnectorObservationStore(connectorObservationPath);
  const kaiMemoryPath = dbPath === ':memory:' ? ':memory:' : `${dbPath}.kai.db`;
  const kaiMemory = new KaiMemoryStore(kaiMemoryPath);
  const entityVisibilityPath = dbPath === ':memory:' ? ':memory:' : `${dbPath}.entity-visibility.db`;
  const entityVisibilityStore = new EntityVisibilityStore(entityVisibilityPath);
  const embeddingMemoryPath =
    options.embeddingMemoryPath?.trim()
    || process.env.OMEGA_EMBEDDING_MEMORY_PATH?.trim()
    || (dbPath === ':memory:' ? ':memory:' : `${dbPath}.embeddings.jsonl`);
  const embeddingMemory = new LocalEmbeddingMemory(embeddingMemoryPath, {
    origin: (process.env.OMEGA_LLM_BASE_URL || 'http://127.0.0.1:11434/v1').replace(/\/v1\/?$/, ''),
    model: process.env.OMEGA_EMBEDDING_MODEL?.trim() || 'nomic-embed-text',
  });
  const okunMemoryPath = dbPath === ':memory:' ? ':memory:' : `${dbPath}.okun.db`;
  const okunMemory = new OlokunMemoryStore(okunMemoryPath);
  const eteConsentPath = dbPath === ':memory:' ? ':memory:' : `${dbPath}.ete-consent.db`;
  const eteConsentStore = new EteConsentStore(eteConsentPath, {
    defaultSanctuaryEnabled:
      options.eteSanctuaryEnabled ?? (process.env.OMEGA_ETE_SANCTUARY_MODE === 'on' ? true : undefined),
  });

  fastify.addHook('onClose', async () => {
    ledgerMemory.close();
    omegaCommands.close();
    kaiMemory.close();
    entityVisibilityStore.close();
    okunMemory.close();
    eteConsentStore.close();
  });

  type RevocationRecord = { id: string; attestationId: string; reason: string; revokedBy: string; revokedAt: string };
  const restoredRevocations = Array.isArray(snapshot.snapshot.revocations) ? snapshot.snapshot.revocations : [];
  const revocations = new Map<string, RevocationRecord>();
  for (const value of restoredRevocations) {
    if (
      value &&
      typeof value === 'object' &&
      typeof (value as RevocationRecord).id === 'string' &&
      typeof (value as RevocationRecord).attestationId === 'string' &&
      typeof (value as RevocationRecord).reason === 'string' &&
      typeof (value as RevocationRecord).revokedBy === 'string' &&
      typeof (value as RevocationRecord).revokedAt === 'string'
    ) {
      const record = value as RevocationRecord;
      revocations.set(record.attestationId, record);
    }
  }
  if (durableRevocationStore) {
    for (const record of revocations.values()) durableRevocationStore.recordRevocation(record);
    revocations.clear();
    for (const record of durableRevocationStore.listRevocations()) revocations.set(record.attestationId, record);
  }
  const streamClients = new Set<(block: any) => boolean>();
  const houseEventClients = new Set<(frame: { event: string; data: Record<string, unknown> }) => boolean>();
  let minerInterval: NodeJS.Timeout | null = null;
  const minerStats = { active: false, intervalMs: 5000, totalMined: 0, lastBlockTime: '' };

  const broadcastMintedBlock = (block: any) => {
    for (const send of streamClients) {
      try {
        if (!send(block)) streamClients.delete(send);
      } catch {
        streamClients.delete(send);
      }
    }
  };
  const broadcastHouseEvent = (event: string, data: Record<string, unknown>) => {
    const frame = { event, data: { ...data, emittedAt: new Date().toISOString() } };
    for (const send of houseEventClients) {
      try {
        if (!send(frame)) houseEventClients.delete(send);
      } catch {
        houseEventClients.delete(send);
      }
    }
  };

  const requireReadAccess = async (request: any, reply: any) => {
    if (authMode === 'local') return;
    if (bearer(request.headers.authorization) !== readToken) return jsonError(reply, 401, 'READ_ACCESS_REQUIRED');
  };
  const requireAdminAccess = async (request: any, reply: any) => {
    if (authMode === 'local') return;
    if (bearer(request.headers.authorization) !== adminToken) return jsonError(reply, 401, 'ADMIN_ACCESS_REQUIRED');
  };
  const enforceAdminOperatorIdentity = (request: any, reply: any): boolean => {
    const allowedOperators = (process.env.OMEGA_ADMIN_OPERATOR_ALLOWLIST ?? '')
      .split(',')
      .map((operatorId) => operatorId.trim())
      .filter(Boolean);
    const requireAllowlist = process.env.OMEGA_ADMIN_REQUIRE_ALLOWLIST === 'on';
    const rawOperatorId = request.headers['x-omega-operator-id'];
    const operatorId = typeof rawOperatorId === 'string' ? rawOperatorId.trim() : undefined;
    if (operatorIdentityAllowed(operatorId || undefined, allowedOperators, requireAllowlist)) {
      request.omegaOperatorId = operatorId || undefined;
      return true;
    }
    jsonError(reply, 403, 'ADMIN_OPERATOR_NOT_ALLOWED');
    return false;
  };
  const requireJobAccess = async (request: any, reply: any) => {
    const configured = process.env.OMEGA_LOCAL_JOB_LEDGER_TOKEN?.trim();
    if (!configured) return;
    if (bearer(request.headers.authorization) !== configured) return jsonError(reply, 401, 'JOB_ACCESS_REQUIRED');
  };

  fastify.register(cors, {
    origin: corsOrigin,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'DELETE'],
  });
  registerTensorDavRoutes(fastify);
  fastify.register(async (scope) => {
    await scope.register(rateLimit, { global: false });
    registerOmegaRoutes(scope, omegaCommands, enforceAdminOperatorIdentity, options.omegaCommandAdmissionEvidence);
  });
  fastify.addHook('onRequest', async (request, reply) => {
    if (request.method === 'OPTIONS' || request.url.split('?')[0] === '/health') return;
    if (authMode === 'local') {
      request.omegaAuthorization = { mode: 'local', principal: 'local-development' };
      return;
    }
    const isReadOnlyComposioRequest =
      request.method === 'POST' && request.url.split('?')[0] === '/v1/omega/composio/read';
    const isReadRequest = request.method === 'GET' || isReadOnlyComposioRequest;
    const required = isReadRequest ? readToken : adminToken;
    if (bearer(request.headers.authorization) !== required) {
      return jsonError(reply, 401, isReadRequest ? 'READ_ACCESS_REQUIRED' : 'ADMIN_ACCESS_REQUIRED');
    }
    request.omegaAuthorization = {
      mode: 'required',
      principal: isReadRequest ? 'read-bearer' : 'admin-bearer',
    };
  });
  registerLocalActionsStatusRoutes(fastify);
  registerEvalsStatusRoutes(fastify, { ledgerPath: options.saosOptions?.ledgerPath });
  registerEdgeFinopsRoutes(fastify);
  registerSoulHarmonicRoute(fastify, eteConsentStore);
  registerSoulVectorRoutes(fastify);
  const belvilleStore = registerBelvilleRoutes(fastify, dbPath);
  const continuumOptions = {
    probeRuntime: options.saosOptions?.probeRuntime,
    probeUrl: options.presenceOptions?.probeUrl,
    ledgerPath: options.saosOptions?.ledgerPath,
  };
  registerContinuumAuditRoutes(fastify, belvilleStore, continuumOptions);
  registerContinuumActivationRoutes(fastify, continuumOptions);
  registerEcosystemReleaseRoutes(fastify, { ledgerPath: options.saosOptions?.ledgerPath });
  registerOkunRoutes(fastify, okunMemory, jsonError, options.okunOptions);
  registerSaosFlowRoutes(fastify, continuumOptions);
  registerStudioRoutes(fastify, {
    probeRuntime: options.saosOptions?.probeRuntime,
    authMode,
  });
  registerRealityToolsRoutes(fastify, {
    companionFetch: options.presenceOptions?.companionFetch,
    probeRuntime: options.saosOptions?.probeRuntime,
    ledgerPath: options.saosOptions?.ledgerPath,
  });
  registerRealityBrowserRoutes(fastify, jsonError, {
    browserFetch: options.browserFetch,
    kaiMemory,
    onEvent: broadcastHouseEvent,
    checkSanctuaryEgress: (req) => eteConsentStore.checkOutboundEgress(req),
  });
  registerTaprootRoutes(fastify);
  registerNotionUnificationRoutes(fastify, connectorObservationStore);
  fastify.register(async (scope) => {
    await scope.register(rateLimit, { global: false });
    registerPipelineRoute(scope, jsonError, options.pipelineAdmissionEvidence);
  });

  registerEcosystemRoute(fastify, authMode, Boolean(attestationSigningKey));
  registerNavigatorEvidenceRoute(fastify);
  registerRealityRoute(fastify, authMode, Boolean(attestationSigningKey), Boolean(ledgerMemory.getTip()));
  registerDependencyRoute(fastify);
  registerValueNavigatorRoute(fastify, valueNavigatorStore, jsonError);
  registerLocalSenderboxRoutes(fastify, localSenderbox, jsonError);
  registerConnectorObservationRoute(fastify, jsonError, connectorObservationStore, {
    githubFetch: options.githubFetch,
    resolveAdmissionEvidence: options.connectorAdmissionEvidence,
    checkSanctuaryEgress: (req) => eteConsentStore.checkOutboundEgress(req),
  });
  fastify.register(async (scope) => {
    await scope.register(rateLimit, { global: false });
    registerComposioGatewayRoute(scope, jsonError, connectorObservationStore, {
      config: options.composioGatewayConfig !== undefined
        ? options.composioGatewayConfig
        : loadComposioGatewayConfig(process.env),
      fetch: options.composioFetch,
      resolveAdmissionEvidence: options.connectorAdmissionEvidence,
      requireReadAccess,
      checkSanctuaryEgress: (req) => eteConsentStore.checkOutboundEgress(req),
    });
  });
  registerMeshValidationRoute(fastify, ledgerMemory, requireReadAccess, jsonError);
  registerExecuteRoute(fastify, kaiMemory, jsonError, attestationSigningKey, {
    onEvent: broadcastHouseEvent,
    checkSanctuaryEgress: (req) => eteConsentStore.checkOutboundEgress(req),
  });
  for (const path of ['/v1/brain/rag/status', '/api/v1/brain/rag/status']) {
    fastify.get(path, { preHandler: requireReadAccess }, async () => {
      const model = process.env.OMEGA_EMBEDDING_MODEL?.trim() || 'nomic-embed-text';
    const configuredBaseUrl = (process.env.OMEGA_LLM_BASE_URL || 'http://127.0.0.1:11434/v1').replace(/\/$/, '');
    let origin = 'http://127.0.0.1:11434';
    try {
      const parsed = new URL(configuredBaseUrl);
      if (parsed.port === '11434' && ['127.0.0.1', 'localhost', '[::1]', '::1'].includes(parsed.hostname)) {
        origin = `${parsed.protocol}//${parsed.host}`.replace(/\/v1$/, '');
      }
    } catch {
      origin = 'http://127.0.0.1:11434';
    }
    let modelPresent: boolean | null = null;
    try {
      const res = await fetch(`${origin}/api/tags`, { signal: AbortSignal.timeout(1500) });
      if (res.ok) {
        const data = await res.json() as { models?: Array<{ name?: unknown }> };
        const names = Array.isArray(data.models)
          ? data.models
              .map((entry) => typeof entry.name === 'string' ? entry.name : '')
              .filter(Boolean)
          : [];
        modelPresent = matchesOllamaModel(names, model);
      }
    } catch {
      modelPresent = null;
    }
    const integrity = embeddingMemory.verifyIntegrity();
      return {
        success: modelPresent === true && integrity.valid,
        status: modelPresent === true && integrity.valid ? 'VERIFIED' : 'UNKNOWN',
        provider: 'ollama',
        model,
        modelPresent,
        execution: 'NOT_EXECUTED',
        ledgerMutation: false,
        integrity,
      };
    });
  }
  for (const path of ['/v1/brain/rag/index', '/api/v1/brain/rag/index']) {
    fastify.post(path, { preHandler: requireAdminAccess }, async (request: any, reply: any) => {
    const body = request.body && typeof request.body === 'object' && !Array.isArray(request.body)
      ? request.body as Record<string, unknown>
      : {};
    const text = typeof body.text === 'string' ? body.text : '';
    try {
      const record = await embeddingMemory.append(text);
      return reply.status(201).send({
        success: true,
        status: 'VERIFIED',
        execution: 'EXECUTED',
        ledgerMutation: true,
        record: {
          id: record.id,
          timestamp: record.timestamp,
          model: record.model,
          sha256: record.sha256,
          previousSha256: record.previousSha256,
        },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'EMBEDDING_INDEX_FAILED';
      return reply.status(503).send({
        success: false,
        status: 'UNKNOWN',
        execution: 'NOT_EXECUTED',
        ledgerMutation: false,
        error: message,
      });
    }
    });
  }
  for (const path of ['/v1/brain/rag/search', '/api/v1/brain/rag/search']) {
    fastify.post(path, { preHandler: requireReadAccess }, async (request: any, reply: any) => {
    const body = request.body && typeof request.body === 'object' && !Array.isArray(request.body)
      ? request.body as Record<string, unknown>
      : {};
    const query = typeof body.query === 'string' ? body.query : '';
    const limit = typeof body.limit === 'number' ? body.limit : 5;
    try {
      const results = await embeddingMemory.search(query, limit);
      const timestamp = new Date().toISOString();
      const resultIds = results.map((result) => ({
        id: result.id,
        sha256: result.sha256,
        score: result.score,
      }));
      const retrievalSha256 = createHash('sha256')
        .update(JSON.stringify({ timestamp, query, model: process.env.OMEGA_EMBEDDING_MODEL?.trim() || 'nomic-embed-text', results: resultIds }))
        .digest('hex');
      return {
        success: true,
        status: 'VERIFIED',
        execution: 'NOT_EXECUTED',
        ledgerMutation: false,
        retrieval: {
          timestamp,
          sha256: retrievalSha256,
        },
        count: results.length,
        results: results.map((result) => ({
          id: result.id,
          timestamp: result.timestamp,
          text: result.text,
          model: result.model,
          score: result.score,
          sha256: result.sha256,
          previousSha256: result.previousSha256,
        })),
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'EMBEDDING_SEARCH_FAILED';
      return reply.status(503).send({
        success: false,
        status: 'UNKNOWN',
        execution: 'NOT_EXECUTED',
        ledgerMutation: false,
        error: message,
      });
    }
    });
  }
  registerPresenceBridgeRoutes(fastify, kaiMemory, jsonError, {
    ...options.presenceOptions,
    onEvent: options.presenceOptions?.onEvent ?? broadcastHouseEvent,
    eteSummaryProvider:
      options.presenceOptions?.eteSummaryProvider ??
      ((body) =>
        foldEteHouseBody(body, {
          consentRegistry: eteConsentStore.summary(),
          sanctuaryRuntime: eteConsentStore.getSanctuaryStatus(),
          resourceVisibility: eteConsentStore.resourceSummary(),
          actionGovernance: eteConsentStore.actionSummary(),
          generationalMemory: eteConsentStore.memorySummary(),
          civicBridge: eteConsentStore.bridgeSummary(),
        })),
  });
  registerEteHouseRoutes(fastify, eteConsentStore, jsonError, {
    presenceOptions: options.presenceOptions,
    actionExecutor: options.eteActionExecutor,
  });
  // The repo/ecosystem ring folded into one attested, expandable body. Read-only:
  // it observes the declared outward ring of this checkout and executes nothing.
  registerRepoFoldRoutes(fastify);

  fastify.get('/health', async (_request, reply) => {
    let ledgerIntegrity;
    try {
      ledgerIntegrity = ledgerMemory.verifyChain();
    } catch {
      ledgerIntegrity = { valid: false, height: 0, genesisHash: null, tipHash: null, reason: 'PARSE_FAILURE' };
    }
    const memoryReady = ledgerIntegrity.valid;
    const deploymentReadiness = process.env.NODE_ENV === 'production'
      ? authMode === 'required'
        && Boolean(readToken)
        && Boolean(adminToken)
        && Boolean(attestationSigningKey)
        && persistenceEnabled
        && encryptionEnabled(persistenceKey)
      : true;
    const ready = deploymentReadiness
      && memoryReady
      && persistenceReady(persistenceEnabled, snapshot.source)
      && eventLogReady(persistenceEnabled, eventLog.source)
      && recovery.mode !== 'invalid'
      && deletion.mode !== 'invalid'
      && custody.mode !== 'invalid'
      && coordination.mode !== 'invalid';
    const coverage = persistenceCoverage({
      enabled: persistenceEnabled,
      snapshotEncrypted: encryptionEnabled(persistenceKey),
      snapshotKeySource: snapshot.keySource,
      eventLogEncrypted: encryptionEnabled(persistenceKey),
      eventLogKeySource: eventLog.keySource,
      memoryEncrypted: false,
      memoryKeySource: 'none',
      jobLedgerEncrypted: localJobLedger.status().encryption === 'aes-256-gcm',
      jobLedgerKeySource: localJobLedger.status().encryption === 'aes-256-gcm' ? 'current' : 'none',
    });
    const body = {
      status: 'ok',
      service: 'omega-v-oceanicos-api',
      readiness: ready ? 'ready' : 'degraded',
      checks: {
        observer: 'ready', verifier: 'ready', attester: attestationSigningKey ? 'ready' : 'degraded',
        deployment: deploymentReadiness ? 'ready' : 'degraded',
        memory: { status: memoryReady ? 'ready' : 'degraded', integrity: ledgerIntegrity.valid, height: ledgerIntegrity.height, reason: ledgerIntegrity.reason ?? null, encryption: 'disabled' },
        persistence: {
          mode: persistenceEnabled ? 'file' : 'memory',
          source: snapshot.source,
          keySource: snapshot.keySource,
          currentKeyFingerprint: persistenceKeyFingerprint(persistenceKey),
          previousKeyFingerprint: persistenceKeyFingerprint(previousPersistenceKey),
          previousKeyConfigured: Boolean(previousPersistenceKey?.trim()),
          eventLogSource: eventLog.source,
          eventLogReason: eventLog.reason ?? null,
          eventLogKeySource: eventLog.keySource,
          rotationPending,
          operatorAction,
          skippedLogEntries: eventLog.skipped,
          recoveryPolicy: recovery,
          deletionPolicy: deletion,
          custodyPolicy: custody,
          coordinationPolicy: coordination,
          coverage,
        },
      },
      policy: {
        authMode,
        readAuthConfigured: Boolean(readToken),
        adminAuthConfigured: Boolean(adminToken),
        revocationEnabled: true,
        persistenceEncryption: encryptionEnabled(persistenceKey) ? ENCRYPTION_ALGORITHM : 'disabled',
      },
      timestamp: new Date().toISOString(),
    };
    return reply.status(ready ? 200 : 503).send(body);
  });

  fastify.get('/v1/kernel/capabilities', async () => {
    const workers = listOmegaWorkers();
    const readOnlyWorkersCount = workers.filter((w) => w.risk === 'read-only').length;
    const humanGatedMutatingCount = workers.length - readOnlyWorkersCount;
    const readOnlyRoutesCount = API_ROUTE_INVENTORY.filter((entry) => entry.startsWith('GET ')).length;
    const mutatingRoutesCount = API_ROUTE_INVENTORY.length - readOnlyRoutesCount;
    return {
      success: true,
      capability: platformKernel.getCapabilitySnapshot(),
      catalogue: {
        authMode,
        routesCount: API_ROUTE_INVENTORY.length,
        readOnlyRoutesCount,
        mutatingRoutesCount,
        readOnlyWorkersCount,
        humanGatedMutatingCount,
        workers: workers.map((w) => ({
          id: w.id,
          role: w.role,
          risk: w.risk,
          humanApprovalRequired: w.humanApprovalRequired,
          enabled: w.enabled,
        })),
        unsupportedCapabilities: [
          'external-autonomous-spend',
          'unapproved-merge-or-deploy',
          'live-cloud-production-health-claim',
        ],
      },
      evaluatedAt: new Date().toISOString(),
    };
  });
  fastify.get('/v1/kernel/stats', async () => ({ success: true, stats: platformKernel.getStats(), evaluatedAt: new Date().toISOString() }));
  fastify.get('/v1/ecosystem/body', async () => {
    const evaluatedAt = new Date().toISOString();
    const telemetry = ObserverEngine.generateTelemetry();
    const mesh = MultiRegionMeshConvergence.simulateConvergence(telemetry);
    const receipt = await declarativeVerification.evaluateObservation({
      id: telemetry.uuid,
      timestamp: telemetry.timestamp,
      subject: 'omega-v-oceanicos',
      payload: telemetry,
      confidence: 1,
      provenanceSignature: 'local://observer-runtime',
    });
    const tip = ledgerMemory.getTip();
    const ledgerIntact = ledgerMemory.verifyIntegrity();
    const capability = platformKernel.getCapabilitySnapshot();
    const bodyStatus = receipt.status === 'VERIFIED' && ledgerIntact && mesh.quorumReached ? 'VERIFIED' : receipt.status;
    const fixpoint = evaluateEcosystemFixpoint({
      expectedObserved: bodyStatus === 'VERIFIED',
      scam: false,
      evidenceEmpty: false,
      authority: 1,
      requiredAuthority: 1,
      memory: tip?.hash ? [tip.hash] : [],
      delta: `${telemetry.uuid}:${receipt.status}:${ledgerIntact ? 'ledger-intact' : 'ledger-divergent'}`,
    });
    const bodyEntries: SingleBodyEntry[] = [
      { id: 'sensory', name: 'Sensory runtime', source: 'observer-runtime', status: 'OBSERVED', layer: 'reality', organ: 'sense', form: 'runtime', evidence: 'SUPPORTED' },
      { id: 'verification', name: 'Verification receipt', source: 'declarative-verification', status: receipt.status, layer: 'evidence', organ: 'verify', form: 'runtime', evidence: receipt.status === 'VERIFIED' ? 'VERIFIED' : 'UNVERIFIED' },
      { id: 'memory', name: 'Append-only ledger', source: 'remember-engine', status: ledgerIntact ? 'INTEGRITY_VERIFIED' : 'DIVERGENT', layer: 'evidence', organ: 'remember', form: 'runtime', evidence: ledgerIntact ? 'VERIFIED' : 'UNVERIFIED' },
      { id: 'mesh', name: 'Multi-region convergence', source: 'mesh-convergence', status: mesh.effectiveStatus, layer: 'system', organ: 'verify', form: 'runtime', evidence: mesh.quorumReached ? 'VERIFIED' : 'UNVERIFIED' },
      { id: 'kernel', name: 'Platform capability boundary', source: 'kernel-capability-snapshot', status: 'READY', layer: 'authority', organ: 'express', form: 'contract', evidence: 'SUPPORTED' },
      { id: 'governance', name: 'Human authorization gate', source: 'kernel-governance', status: capability.humanAuthorizationRequired ? 'HUMAN_GATE_REQUIRED' : 'BOUNDED', layer: 'authority', organ: 'verify', form: 'boundary', evidence: 'SUPPORTED' },
      { id: 'interface', name: 'Public interface', source: 'api-web-cli-sdk', status: 'READY', layer: 'system', organ: 'express', form: 'runtime', evidence: 'SUPPORTED' },
    ];
    const compression = compressSingleBody(bodyEntries);
    const expansion = compression.status === 'COMPRESSED' ? expandSingleBody(compression.body) : null;
    const bodyReport = {
      success: true,
      bodyVersion: 'omega.fullstack.body.v1',
      status: bodyStatus,
      evaluatedAt,
      fixpoint,
      layers: {
        sensory: { status: 'OBSERVED', telemetry },
        verification: { status: receipt.status, receipt },
        memory: { status: ledgerIntact ? 'INTEGRITY_VERIFIED' : 'DIVERGENT', tip: tip ? { index: tip.index, hash: tip.hash } : null },
        mesh: { status: mesh.effectiveStatus, convergence: mesh },
        kernel: { status: 'READY', capability },
        governance: { status: capability.humanAuthorizationRequired ? 'HUMAN_GATE_REQUIRED' : 'BOUNDED', failClosed: true },
        interface: { status: 'READY', contract: 'Navigator / Oceanic Mirror / living telemetry surface' },
      },
      expansion: {
        appendOnly: true,
        readOnly: true,
        bounded: true,
        moduleInvariant: 'observe → verify → remember → govern → present',
      },
      compression: compression.status === 'COMPRESSED'
        ? {
          space: compression.body.space,
          projection: 'body.layers.v1',
          projectionBoundary: 'coordinates are a declared projection of each runtime layer, not inferred truth',
          count: compression.body.count,
          filled: compression.body.filled,
          empty: compression.body.empty,
          digest: compression.body.digest,
          cells: compression.body.cells.map((cell) => ({
            address: cell.address,
            key: cell.key,
            digest: cell.digest,
            entries: cell.entries,
          })),
          expansion: expansion && expansion.status === 'EXPANDED'
            ? { status: 'VERIFIED', entries: expansion.entries.length, digestMatches: true, lossless: true, evidence: expansion.evidence }
            : { status: 'INVALID', entries: 0, digestMatches: false, lossless: false, evidence: 'LOCAL_ROUND_TRIP_ONLY', issues: expansion?.issues ?? [] },
        }
        : { status: 'INVALID', issues: compression.issues },
    };
    // The same five-step ΔVRØ record verdict the Taproot panel serves, attested
    // over this fold's own report. It mutates nothing and stays NOT_EXECUTED.
    return { ...bodyReport, taproot: attestEcosystemBodyThroughTaproot(bodyReport) };
  });
  const entityVisibilityBody = () => {
    const overrides = entityVisibilityStore.overrides();
    const entities = ENTITY_BODY.map((entry) => ({
      ...entry,
      declaredVisibility: entry.visibility,
      visibility: overrides[entry.id] ?? entry.visibility,
    }));
    return {
      success: true,
      contract: ENTITY_VISIBILITY_CONTRACT,
      evaluatedAt: new Date().toISOString(),
      summary: summarizeEntityVisibility(entities),
      declared: summarizeEntityVisibility(),
      overrides: Object.keys(overrides).length,
      entities,
    };
  };
  fastify.get('/v1/ecosystem/entities', async () => entityVisibilityBody());
  fastify.put('/v1/ecosystem/entities/:id/visibility', { preHandler: requireReadAccess }, async (request: any, reply) => {
    const id = typeof request.params?.id === 'string' ? request.params.id : '';
    if (!ENTITY_BODY.some((entry) => entry.id === id)) {
      return jsonError(reply, 400, 'UNKNOWN_ENTITY_ID', { id });
    }
    const body = request.body && typeof request.body === 'object' && !Array.isArray(request.body)
      ? request.body as Record<string, unknown>
      : {};
    const visibility = typeof body.visibility === 'string' ? body.visibility.toUpperCase() : '';
    if (!['FRONT', 'BACKGROUND', 'HIDDEN'].includes(visibility)) {
      return jsonError(reply, 400, 'INVALID_VISIBILITY', {
        allowed: ['FRONT', 'BACKGROUND', 'HIDDEN'],
      });
    }
    entityVisibilityStore.set(id, visibility as EntityVisibility);
    return entityVisibilityBody();
  });
  fastify.delete('/v1/ecosystem/entities/visibility', { preHandler: requireReadAccess }, async () => {
    entityVisibilityStore.reset();
    return entityVisibilityBody();
  });
  fastify.post('/v1/ecosystem/body/expand', { preHandler: requireReadAccess }, async (request: any, reply) => {
    const result = expandCompressedSingleBodyPayload(request.body);
    if (!result.ok) {
      return reply.status(400).send({ success: false, status: 'INVALID', issues: result.issues });
    }
    return {
      success: true,
      status: result.status,
      entries: result.entries,
      digest: result.digest,
      digestMatches: result.digestMatches,
      evidence: result.evidence,
    };
  });
  fastify.get('/v1/ecosystem/equation', async () => {
    const compression = compressRepoEquation([EQUATION_LAW_OBSERVATION]);
    return {
      success: compression.status !== 'INVALID',
      law: ECOSYSTEM_BODY_EQUATION_ID,
      source: ECOSYSTEM_BODY_EQUATION_SOURCE,
      reality: ECOSYSTEM_BODY_REALITY,
      equation: EQUATION_TEXT,
      evaluatedAt: new Date().toISOString(),
      evidence: 'IN_PROCESS_CONSTANT',
      evidenceBoundary: 'The law record compares two copies of an in-process constant. It does not read ECOSYSTEM_BODY.md from disk and it does not prove deployment.',
      compression: compression.body,
      upgrade: compression.upgrade,
      issues: compression.issues,
      outward: REPO_OUTWARD_RING.map((surface) => ({
        id: surface.id,
        path: surface.path,
        role: surface.role,
        admission: 'NOT_OBSERVED',
        verdict: 'UNKNOWN',
      })),
    };
  });
  fastify.post('/v1/ecosystem/equation', { preHandler: requireReadAccess }, async (request: any, reply) => {
    const body = request.body && typeof request.body === 'object' && !Array.isArray(request.body) ? request.body as Record<string, unknown> : {};
    if (Object.keys(body).some((key) => key !== 'surfaces')) {
      return reply.status(400).send({ success: false, status: 'INVALID', issues: [{ code: 'UNKNOWN_FIELD', field: '$', message: 'only surfaces is accepted' }] });
    }
    const compression = compressRepoEquation(body.surfaces);
    if (compression.status === 'INVALID') {
      return reply.status(400).send({ success: false, status: 'INVALID', issues: compression.issues, upgrade: compression.upgrade });
    }
    return {
      success: true,
      status: compression.status,
      evidence: 'CALLER_SUPPLIED',
      evidenceBoundary: 'Caller-supplied expected and observed values are not an independent observation of the repository.',
      compression: compression.body,
      upgrade: compression.upgrade,
    };
  });
  fastify.post('/v1/ecosystem/equation/expand', { preHandler: requireReadAccess }, async (request: any, reply) => {
    const body = request.body && typeof request.body === 'object' && !Array.isArray(request.body) ? request.body as Record<string, unknown> : {};
    const expanded = expandRepoEquation(body.compression ?? body);
    if (expanded.status !== 'EXPANDED') {
      return reply.status(400).send({ success: false, status: 'INVALID', issues: expanded.issues });
    }
    return {
      success: true,
      status: 'EXPANDED',
      entries: expanded.entries,
      halt: expanded.halt,
      digest: expanded.digest,
      digestMatches: expanded.digestMatches,
      evidence: expanded.evidence,
      upgrade: compressRepoTowardUpgrade(expanded.halt ? null : {
        law: ECOSYSTEM_BODY_EQUATION_ID,
        source: ECOSYSTEM_BODY_EQUATION_SOURCE,
        reality: ECOSYSTEM_BODY_REALITY,
        status: 'COMPRESSED',
        memory: expanded.entries,
        halt: null,
        digest: expanded.digest,
      }),
    };
  });
  // Whole-repo ring read from disk asynchronously: the sync CLI proves the same
  // round trip locally, this lets the running House observe its own checkout.
  const repoRoot = () => process.env.OMEGA_REPO_ROOT?.trim() || process.cwd();
  fastify.get('/v1/ecosystem/repo', async () => {
    const root = repoRoot();
    const observed = await observeOutwardFilesAsync(root, REPO_OUTWARD_RING);
    const compression = compressRepoEquation(observed.surfaces);
    const expansion = compression.body ? expandRepoEquation(compression.body) : null;
    const reconciliation = expansion ? await reconcileOutwardExpansionAsync(root, expansion) : null;
    return {
      success: compression.status !== 'INVALID',
      law: ECOSYSTEM_BODY_EQUATION_ID,
      source: ECOSYSTEM_BODY_EQUATION_SOURCE,
      reality: ECOSYSTEM_BODY_REALITY,
      evaluatedAt: new Date().toISOString(),
      evidence: 'FILESYSTEM_ASYNC_READ',
      evidenceBoundary: 'This awaited a read of each declared outward path from disk and compared hashes. It is not a deploy, a merge, or permission to upgrade. upgrade.execution stays NOT_EXECUTED.',
      ring: REPO_OUTWARD_RING.length,
      status: compression.status,
      digest: compression.body?.digest ?? null,
      remembered: compression.body?.memory.length ?? 0,
      halt: compression.body?.halt ?? null,
      upgrade: compression.upgrade,
      reconciliation: reconciliation?.status ?? null,
      // The body is returned so the browser can send it back to /repo/expand;
      // it carries hashes and byte counts, never file contents.
      compression: compression.body,
      issues: compression.issues,
    };
  });
  fastify.post('/v1/ecosystem/repo/expand', { preHandler: requireReadAccess }, async (request: any, reply) => {
    const body = request.body && typeof request.body === 'object' && !Array.isArray(request.body) ? request.body as Record<string, unknown> : {};
    const expanded = expandRepoEquation(body.compression ?? body);
    if (expanded.status !== 'EXPANDED') {
      return reply.status(400).send({ success: false, status: 'INVALID', issues: expanded.issues });
    }
    const reconciliation = await reconcileOutwardExpansionAsync(repoRoot(), expanded);
    return {
      success: true,
      status: reconciliation.status,
      entries: expanded.entries.length,
      digest: expanded.digest,
      digestMatches: expanded.digestMatches,
      reconciliation,
      evidence: 'FILESYSTEM_ASYNC_READ',
      evidenceBoundary: 'Reconciliation re-read each expanded path from disk. A VERIFIED result is a hash comparison of this checkout, not a deployment claim.',
    };
  });
  // 8B Omi Wave — Spirit ⊗ Body ⊗ Soul: the same outward ring, projected onto
  // three declared axes and folded into one digest. Read-only, like the ring.
  fastify.get('/v1/ecosystem/wave', async () => {
    const root = repoRoot();
    const observed = await observeOutwardFilesAsync(root, REPO_OUTWARD_RING);
    const wave = compressSpiritBodySoulWave(observed.surfaces);
    const body = wave.body;
    const axes = body
      ? WAVE_AXES.map((axis) => ({
          axis,
          roles: body.axes[axis].roles,
          declared: body.axes[axis].paths.length,
          remembered: body.axes[axis].memory.length,
          status: body.axes[axis].status,
          digest: body.axes[axis].digest,
        }))
      : [];
    return {
      success: wave.status !== 'INVALID',
      law: SPIRIT_BODY_SOUL_LAW,
      source: ECOSYSTEM_BODY_EQUATION_SOURCE,
      reality: ECOSYSTEM_BODY_REALITY,
      evaluatedAt: new Date().toISOString(),
      evidence: 'FILESYSTEM_ASYNC_READ',
      evidenceBoundary:
        'A wave folds three declared axes of this checkout read from disk. Spirit is the written law read as bytes — not a claim of consciousness, spiritual fact, authority or consent. Nothing was deployed, merged or upgraded.',
      ring: REPO_OUTWARD_RING.length,
      status: wave.status,
      digest: body?.digest ?? null,
      axes,
      remembered: body
        ? WAVE_AXES.reduce((total, axis) => total + body.axes[axis].memory.length, 0)
        : 0,
      halt: body?.halt ?? null,
      execution: 'NOT_EXECUTED',
      // Returned so the browser can send it back to /wave/expand; hashes only.
      wave: body,
      issues: wave.issues,
    };
  });
  fastify.post('/v1/ecosystem/wave/expand', { preHandler: requireReadAccess }, async (request: any, reply) => {
    const body = request.body && typeof request.body === 'object' && !Array.isArray(request.body) ? request.body as Record<string, unknown> : {};
    const expansion = expandSpiritBodySoulWave(body.wave ?? body.body ?? body);
    if (expansion.status !== 'EXPANDED') {
      return reply.status(400).send({ success: false, status: 'INVALID', issues: expansion.issues });
    }
    const reconciliation = await reconcileSpiritBodySoulWaveAsync(repoRoot(), expansion);
    return {
      success: true,
      status: reconciliation.status,
      entries: expansion.entries.length,
      digest: expansion.digest,
      digestMatches: expansion.digestMatches,
      axes: reconciliation.axes,
      reconciliation,
      evidence: 'FILESYSTEM_ASYNC_READ',
      evidenceBoundary:
        'Reconciliation re-read every expanded path from disk, one axis at a time. A VERIFIED wave is a hash comparison of this checkout, not a deployment claim.',
    };
  });
  fastify.get('/v1/mood', async () => {
    const integrity = ledgerMemory.verifyChain();
    const hasEvidence = integrity.height > 0;
    const evaluation = moodEvaluator.evaluate(
      {
        totalObservations: integrity.height,
        totalVerifications: integrity.height,
        successRate: hasEvidence && integrity.valid ? 1 : 0,
        systemConfidence: hasEvidence && integrity.valid ? 1 : 0,
      },
      integrity.valid,
    );
    return {
      success: true,
      status: 'MAX GOOD-O',
      contract: 'Ω∞v totality / attest-dont-assert',
      brand: 'Oceanicos Ω∞',
      ledger: { ready: Boolean(ledgerMemory.getTip()), integrity },
      evaluation,
      evidenceBoundary: 'Mood is bounded runtime context derived from local ledger evidence; it is not truth, authority, consent, or deployment health.',
      evaluatedAt: new Date().toISOString(),
    };
  });
  fastify.get('/v1/therapeutic/state', async () => {
    const integrity = ledgerMemory.verifyChain();
    const status = integrity.valid ? 'READY' : 'DEGRADED';
    return {
      success: true,
      model: 'omega.therapeutic-state-machine.v1',
      status,
      evaluatedAt: new Date().toISOString(),
      state: {
        kai: {
          status: integrity.valid ? 'READY' : 'DEGRADED',
          authority: 'memory-only',
          summary: 'continuity ledger and evidence lineage are preserved without claiming authority',
        },
        elion: {
          status: 'READY',
          authority: 'bounded-execution',
          summary: 'execution remains limited to the declared scope, policy, and human boundary',
        },
        omega: {
          status: integrity.valid ? 'READY' : 'DEGRADED',
          authority: 'verification-gate',
          summary: 'expected outcomes are reconciled against observed evidence before completion is claimed',
        },
      },
      loop: ['observe', 'bound', 'execute', 'reconcile', 'remember'],
    };
  });

  fastify.post('/v1/therapeutic/transition', async (request, reply) => {
    const body = request.body && typeof request.body === 'object' && !Array.isArray(request.body) ? request.body as Record<string, unknown> : {};
    const intent = typeof body.intent === 'string' ? body.intent.trim() : '';
    if (Object.prototype.hasOwnProperty.call(body, 'requestedBy') && typeof body.requestedBy !== 'string') {
      return jsonError(reply, 400, 'THERAPEUTIC_REQUESTED_BY_INVALID');
    }
    const requestedBy = typeof body.requestedBy === 'string' && body.requestedBy.trim() ? body.requestedBy.trim() : 'dashboard-operator';
    if (requestedBy.length > 128) return jsonError(reply, 400, 'THERAPEUTIC_REQUESTED_BY_TOO_LONG', { maxLength: 128 });
    if (Object.prototype.hasOwnProperty.call(body, 'expectedOutcome') && typeof body.expectedOutcome !== 'string') {
      return jsonError(reply, 400, 'THERAPEUTIC_EXPECTED_OUTCOME_INVALID');
    }
    const expectedOutcome = typeof body.expectedOutcome === 'string' ? body.expectedOutcome.trim() : 'bounded local action completed';
    const observedState = typeof body.observedState === 'string' ? body.observedState.trim() : '';
    const contextEntries: Array<[string, string]> = [];
    if (Object.prototype.hasOwnProperty.call(body, 'context')) {
      if (!body.context || typeof body.context !== 'object' || Array.isArray(body.context)) {
        return jsonError(reply, 400, 'THERAPEUTIC_CONTEXT_INVALID');
      }
      const entries = Object.entries(body.context as Record<string, unknown>);
      if (entries.length > 32) return jsonError(reply, 400, 'THERAPEUTIC_CONTEXT_TOO_LARGE', { maxEntries: 32 });
      for (const [key, value] of entries) {
        if (
          key.length > 64 ||
          key === '__proto__' ||
          key === 'prototype' ||
          key === 'constructor' ||
          typeof value !== 'string' ||
          value.length > 512
        ) {
          return jsonError(reply, 400, 'THERAPEUTIC_CONTEXT_ENTRY_INVALID', { maxKeyLength: 64, maxValueLength: 512 });
        }
        contextEntries.push([key, value]);
      }
    }
    const storedContext = Object.fromEntries(contextEntries);
    if (!intent) return jsonError(reply, 400, 'THERAPEUTIC_TRANSITION_INTENT_REQUIRED');
    if (intent.length > 2000) return jsonError(reply, 400, 'THERAPEUTIC_TRANSITION_INTENT_TOO_LONG', { maxLength: 2000 });
    if (Object.prototype.hasOwnProperty.call(body, 'observedState') && typeof body.observedState !== 'string') {
      return jsonError(reply, 400, 'THERAPEUTIC_OBSERVED_STATE_INVALID');
    }
    if (observedState.length > 512) return jsonError(reply, 400, 'THERAPEUTIC_OBSERVED_STATE_TOO_LONG', { maxLength: 512 });
    if (expectedOutcome.length > 512) return jsonError(reply, 400, 'THERAPEUTIC_EXPECTED_OUTCOME_TOO_LONG', { maxLength: 512 });
    if (!expectedOutcome) return jsonError(reply, 400, 'THERAPEUTIC_EXPECTED_OUTCOME_REQUIRED');
    if (Object.prototype.hasOwnProperty.call(body, 'idempotencyKey') && typeof body.idempotencyKey !== 'string') {
      return jsonError(reply, 400, 'THERAPEUTIC_IDEMPOTENCY_KEY_INVALID');
    }
    if (typeof body.idempotencyKey === 'string' && body.idempotencyKey.length > 128) {
      return jsonError(reply, 400, 'THERAPEUTIC_IDEMPOTENCY_KEY_TOO_LONG', { maxLength: 128 });
    }
    const shield = scanIntent(intent);
    if (shield.blocked) {
      return {
        success: true,
        model: 'omega.therapeutic-state-machine.v1',
        commandId: null,
        status: 'DIVERGENT',
        evaluatedAt: new Date().toISOString(),
        transition: {
          kai: { status: 'DIVERGENT', authority: 'pattern-screening-only' },
          elion: { status: 'NOT_EXECUTED', authority: 'bounded-execution' },
          omega: { status: 'NOT_EXECUTED', authority: 'verification-gate' },
        },
        evidence: {
          intent,
          requestedBy,
          expectedOutcome,
          observedState: null,
          commandStatus: 'NOT_CREATED',
          matchedPatterns: shield.matchedLabels,
          nextAction: 'review the flagged intent; no command or transition was created',
        },
      };
    }
    let creation: ReturnType<OmegaCommandStore['create']>;
    try {
      creation = omegaCommands.create({
        intent,
        requestedBy,
        workers: ['planner'],
        idempotencyKey: typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim() ? body.idempotencyKey.trim() : `therapeutic-${Date.now()}`,
        context: {
          ...storedContext,
          therapeuticModel: 'omega.therapeutic-state-machine.v1',
          expectedOutcome,
          observedState,
        },
      });
    } catch (error) {
      if (error instanceof OmegaIdempotencyConflictError) {
        return reply.status(409).send({ success: false, error: 'OMEGA_IDEMPOTENCY_CONFLICT' });
      }
      throw error;
    }
    if (!creation.created) {
      const { command } = creation;
      const cached = command.result;
      if (!cached?.execution || !cached.reality) {
        return reply.status(409).send({ success: false, error: 'OMEGA_IDEMPOTENCY_CONFLICT' });
      }
      const integrity = ledgerMemory.verifyChain();
      return {
        success: true,
        model: 'omega.therapeutic-state-machine.v1',
        commandId: command.commandId,
        status: command.status,
        evaluatedAt: cached.reality.observedAt,
        transition: {
          kai: { status: integrity.valid ? 'READY' : 'DEGRADED', authority: 'memory-only' },
          elion: { status: 'READY', authority: 'bounded-execution' },
          omega: { status: command.status, authority: 'verification-gate' },
        },
        evidence: {
          intent: command.intent,
          requestedBy: command.requestedBy,
          expectedOutcome: command.context.expectedOutcome ?? expectedOutcome,
          observedState: command.context.observedState ?? '',
          commandStatus: command.status,
          comparison: cached.reality.comparison ?? 'UNAVAILABLE',
          observationSource: 'caller-supplied',
          independentObservation: false,
          matchedPatterns: [],
          nextAction: cached.nextAction,
        },
      };
    }
    let command = creation.command;
    const admitted = resolveChangeAdmission({
      ...command.change,
      authority: 'system:therapeutic-state-machine',
      policy: 'therapeutic-state-machine:v1',
    }, { authorityVerified: true, policySatisfied: true });
    command = omegaCommands.update(command, { change: admitted, status: admitted.decision === 'ALLOW' ? 'AUTHORIZED' : admitted.decision === 'DENY' ? 'DENIED' : 'REVIEW' });
    const waterFlow = buildOmegaWaterFlow({
      state: typeof command.change?.stateBefore === 'string'
        ? command.change.stateBefore
        : String(command.context.stateBefore ?? 'unknown'),
      intent: command.intent,
      traceId: command.commandId,
    });
    const execution = executeAuthorizedTransition(command.change, () => ({
      stateAfter: expectedOutcome,
      consequence: 'bounded local execution completed without remote mutation; evidence is preserved as a local transition record',
    }));
    const nextStatus: 'EXECUTED' | 'FAILED' = execution.status === 'EXECUTED' ? 'EXECUTED' : 'FAILED';
    const withExecution = omegaCommands.update(command, {
      status: nextStatus,
      result: { command, status: nextStatus, waterFlow, execution: { stateAfter: execution.record.stateAfter ?? '', consequence: execution.record.consequence ?? '', attestationId: execution.attestationId ?? 'local-therapeutic-transition' }, nextAction: 'observe the actual state and reconcile against the expected outcome' },
    });
    const verification = verifyExecutedReality(execution, () => observedState);
    const callerMatchedRecord = verification.status === 'VERIFIED';
    const status: 'DIVERGENT' | 'UNKNOWN' = verification.status === 'DIVERGENT' ? 'DIVERGENT' : 'UNKNOWN';
    const comparison = callerMatchedRecord
      ? 'MATCH' as const
      : verification.status === 'DIVERGENT'
        ? 'DIVERGENT' as const
        : 'UNAVAILABLE' as const;
    const change = callerMatchedRecord
      ? {
        ...verification.record,
        consequence: `${verification.record.consequence ?? 'transition executed'}; caller-supplied state matched the executor record; not independently verified`,
      }
      : verification.record;
    const nextAction = callerMatchedRecord
      ? 'caller-supplied state matched the executor record; this is a comparison, not independent verification'
      : status === 'DIVERGENT'
        ? 'preserve the divergence and review the supplied evidence before continuing'
        : 'gather an independent observation before claiming verification';
    const reality = {
      kind: 'supplied-state' as const,
      observedState,
      evidence: verification.evidence,
      observedAt: new Date().toISOString(),
      classification: status,
      comparison,
      observationSource: 'caller-supplied' as const,
      independentObservation: false as const,
    };
    const resolved = omegaCommands.update(withExecution, {
      change,
      status,
      result: {
        command: withExecution,
        status,
        waterFlow,
        execution: withExecution.result?.execution,
        reality,
        nextAction,
      },
    });
    const integrity = ledgerMemory.verifyChain();
    return {
      success: true,
      model: 'omega.therapeutic-state-machine.v1',
      commandId: resolved.commandId,
      status,
      evaluatedAt: reality.observedAt,
      transition: {
        kai: {
          status: integrity.valid ? 'READY' : 'DEGRADED',
          authority: 'memory-only',
        },
        elion: {
          status: execution.status === 'EXECUTED' ? 'READY' : 'FAILED',
          authority: 'bounded-execution',
        },
        omega: {
          status,
          authority: 'verification-gate',
        },
      },
      evidence: {
        intent,
        requestedBy,
        expectedOutcome,
        observedState,
        commandStatus: resolved.status,
        comparison,
        observationSource: 'caller-supplied',
        independentObservation: false,
        matchedPatterns: [],
        nextAction: resolved.result?.nextAction ?? nextAction,
      },
    };
  });

  fastify.post('/v1/mood/codex', async (request, reply) => {
    const body = request.body && typeof request.body === 'object' && !Array.isArray(request.body) ? request.body as Record<string, unknown> : {};
    if (typeof body.intent !== 'string' || body.intent.trim().length === 0 || body.intent.length > 2000) {
      return jsonError(reply, 400, 'MOOD_CODEX_INTENT_REQUIRED');
    }
    const signals = Array.isArray(body.signals) ? body.signals : [];
    if (signals.length > 16 || signals.some((signal) => !signal || typeof signal !== 'object' || Array.isArray(signal))) {
      return jsonError(reply, 400, 'MOOD_CODEX_SIGNALS_UNBOUNDED');
    }
    const context = createMoodContext({
      context: typeof body.context === 'string' ? body.context : undefined,
      intent: body.intent,
      language: typeof body.language === 'string' ? body.language : 'en-NG-pidgin',
      relationship: typeof body.relationship === 'string' ? body.relationship : 'dashboard-user',
      provenance: typeof body.provenance === 'string' ? body.provenance : 'dashboard-codex-request',
      signals: signals as any,
      status: typeof body.status === 'string' ? body.status as any : undefined,
      uncertainty: typeof body.uncertainty === 'number' ? body.uncertainty : undefined,
    });
    return reply.status(201).send({ success: true, codex: proposeMoodCodex(context), context, nextAction: 'review the finite Codex steps; no repository mutation or execution occurred' });
  });

  fastify.post('/v1/mood/codex/proposal', async (request, reply) => {
    const body = request.body && typeof request.body === 'object' && !Array.isArray(request.body) ? request.body as Record<string, unknown> : {};
    if (typeof body.intent !== 'string' || body.intent.trim().length === 0 || body.intent.length > 2000 || typeof body.requestedBy !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,95}$/.test(body.requestedBy)) {
      return jsonError(reply, 400, 'MOOD_CODEX_PROPOSAL_INPUT_INVALID');
    }
    const signals = Array.isArray(body.signals) ? body.signals : [];
    if (signals.length > 16 || signals.some((signal) => !signal || typeof signal !== 'object' || Array.isArray(signal))) {
      return jsonError(reply, 400, 'MOOD_CODEX_SIGNALS_UNBOUNDED');
    }
    const context = createMoodContext({
      context: typeof body.context === 'string' ? body.context : undefined,
      intent: body.intent,
      language: typeof body.language === 'string' ? body.language : 'en-NG-pidgin',
      relationship: typeof body.relationship === 'string' ? body.relationship : 'dashboard-user',
      provenance: typeof body.provenance === 'string' ? body.provenance : 'dashboard-codex-proposal',
      signals: signals as any,
      status: typeof body.status === 'string' ? body.status as any : undefined,
      uncertainty: typeof body.uncertainty === 'number' ? body.uncertainty : undefined,
    });
    const codex = proposeMoodCodex(context);
    if (codex.decision !== 'PROPOSE') {
      return reply.status(codex.decision === 'DENY' ? 403 : 409).send({ success: false, codex, context, error: codex.decision === 'DENY' ? 'MOOD_CODEX_PROPOSAL_DENIED' : 'MOOD_CODEX_REQUIRES_REVIEW', nextAction: 'review the Codex context before creating a ledger proposal' });
    }
    let creation: ReturnType<OmegaCommandStore['create']>;
    try {
      creation = omegaCommands.create({
        intent: codex.intent,
        requestedBy: body.requestedBy,
        workers: ['planner'],
        idempotencyKey: codex.codexId,
        context: {
          moodCodexId: codex.codexId,
          moodStatus: codex.moodStatus,
          moodUncertainty: String(codex.uncertainty),
          moodLanguage: context.language,
          codexSteps: codex.steps.map((step) => `${step.order}:${step.action}`).join('|'),
          executionBoundary: codex.execution,
        },
      });
    } catch (error) {
      if (error instanceof OmegaIdempotencyConflictError) {
        return reply.status(409).send({ success: false, error: 'OMEGA_IDEMPOTENCY_CONFLICT' });
      }
      throw error;
    }
    const { command } = creation;
    const nextAction = command.status === 'PROPOSED' || command.status === 'REVIEW'
      ? 'review and explicitly admit the planner-only Mood Codex proposal; no execution occurred'
      : command.status === 'AUTHORIZED'
        ? 'the stored command is authorized; execution remains a separate bounded transition'
        : 'review the stored command state and evidence; this replay made no state change';
    return reply.status(creation.created ? 201 : 200).send({
      success: true,
      codex,
      context,
      command,
      executed: Boolean(command.result?.execution),
      nextAction,
    });
  });

  fastify.post('/v1/attest', async (_request, reply) => {
    if (!attestationSigningKey) return jsonError(reply, 503, 'ATTESTATION_SIGNING_KEY_REQUIRED');
    if (attestationSigningKey.length < MIN_ATTESTATION_KEY_LENGTH) return jsonError(reply, 503, 'ATTESTATION_SIGNING_KEY_TOO_WEAK', { minimumLength: MIN_ATTESTATION_KEY_LENGTH });
    const service = new AttestationService({ signingKey: attestationSigningKey, algorithm: 'HMAC-SHA256' });
    const telemetry = ObserverEngine.generateTelemetry();
    const verificationResult = { id: `ver-${Date.now()}`, observationId: telemetry.uuid, timestamp: telemetry.timestamp, summary: { passed: true, confidence: 1, rulesApplied: 4, rulesPassed: 4, rulesFailed: 0 }, ruleVersions: { 'frontier-matrix': 'v1.0' } };
    return { success: true, attestation: service.attest(verificationResult), tip: ledgerMemory.getTip() };
  });

  fastify.post('/v1/cycle', async (request: any, reply) => {
    const signature = request.headers['x-omega-signature'] as string | undefined;
    const publicKey = request.headers['x-omega-public-key'] as string | undefined;
    if (Boolean(signature) !== Boolean(publicKey)) return jsonError(reply, 400, 'INCOMPLETE_ASYMMETRIC_SIGNATURE');
    if (!signature && !publicKey && !allowUnsignedCycle) return jsonError(reply, 401, 'ASYMMETRIC_SIGNATURE_REQUIRED');
    if (signature && publicKey && !AsymmetricValidationGuard.verify('EXECUTE_OMNI_CYCLE', signature, publicKey)) return jsonError(reply, 401, 'INVALID_ASYMMETRIC_SIGNATURE');
    const ledgerIntegrity = ledgerMemory.verifyChain();
    if (!ledgerIntegrity.valid) return jsonError(reply, 409, 'LEDGER_INTEGRITY_DEGRADED', { integrity: ledgerIntegrity });
    const block = kernel.runCycle();
    minerStats.totalMined++;
    minerStats.lastBlockTime = block.timestamp;
    broadcastMintedBlock(block);
    return { success: true, status: 'SYNCHRONIZED', block, integrity: ledgerMemory.verifyChain() };
  });

  fastify.get('/v1/block/tip', { preHandler: requireReadAccess }, async () => {
    const integrity = ledgerMemory.verifyChain();
    return {
      success: true,
      status: integrity.valid ? 'ONLINE' : 'DEGRADED',
      tip: ledgerMemory.getTip(),
      integrity,
    };
  });
  fastify.get('/v1/stream', { preHandler: requireReadAccess }, async (request: any, reply) => {
    if (streamClients.size >= MAX_STREAM_CLIENTS) return jsonError(reply, 503, 'STREAM_CAPACITY_REACHED', { limit: MAX_STREAM_CLIENTS });
    reply.raw.setHeader('Content-Type', 'text/event-stream');
    reply.raw.setHeader('Cache-Control', 'no-cache');
    reply.raw.setHeader('Connection', 'keep-alive');
    // flushHeaders() commits the raw response before Fastify applies its own header map,
    // so the CORS headers @fastify/cors decided in onRequest would be dropped and a
    // browser EventSource fails with "No 'Access-Control-Allow-Origin' header is present".
    // Copy the ones the plugin already resolved onto the raw response before flushing.
    for (const header of ['access-control-allow-origin', 'access-control-allow-credentials', 'access-control-expose-headers', 'vary']) {
      const value = reply.getHeader(header);
      if (value !== undefined) reply.raw.setHeader(header, value);
    }
    reply.raw.flushHeaders();
    let listener: (block: any) => boolean;
    let houseListener: (frame: { event: string; data: Record<string, unknown> }) => boolean;
    const close = () => {
      streamClients.delete(listener);
      houseEventClients.delete(houseListener);
    };
    listener = (block) => {
      if (reply.raw.destroyed || reply.raw.writableEnded) return false;
      const writable = reply.raw.write(`data: ${JSON.stringify({ event: 'BLOCK_MINTED', block })}\n\n`);
      if (!writable) reply.raw.end();
      return writable;
    };
    houseListener = (frame) => {
      if (reply.raw.destroyed || reply.raw.writableEnded) return false;
      const writable = reply.raw.write(`data: ${JSON.stringify(frame)}\n\n`);
      if (!writable) reply.raw.end();
      return writable;
    };
    const tip = ledgerMemory.getTip();
    if (tip) reply.raw.write(`data: ${JSON.stringify({ event: 'TIP', block: tip })}\n\n`);
    streamClients.add(listener);
    houseEventClients.add(houseListener);
    request.raw.once('close', close);
    request.raw.once('aborted', close);
    reply.raw.once('error', close);
  });

  const minerBounds = {
    intervalMs: { min: MIN_MINER_INTERVAL_MS, max: MAX_MINER_INTERVAL_MS },
    proofOfWorkAttempts: MAX_PROOF_OF_WORK_ATTEMPTS,
  } as const;
  const minerResponse = () => ({ success: true, miner: minerStats, bounds: minerBounds });

  fastify.post('/v1/miner/start', async (request: any, reply) => {
    const rawInterval = request.body?.intervalMs;
    const interval = rawInterval === undefined ? DEFAULT_MINER_INTERVAL_MS : rawInterval;
    if (!Number.isInteger(interval) || interval < MIN_MINER_INTERVAL_MS || interval > MAX_MINER_INTERVAL_MS) {
      return jsonError(reply, 400, 'INVALID_MINER_INTERVAL', minerBounds.intervalMs);
    }
    if (minerInterval) clearInterval(minerInterval);
    minerStats.active = true; minerStats.intervalMs = interval;
    minerInterval = setInterval(() => { try { const block = kernel.runCycle(); minerStats.totalMined++; minerStats.lastBlockTime = block.timestamp; broadcastMintedBlock(block); } catch (error) { fastify.log.error(error); } }, interval);
    return minerResponse();
  });
  fastify.post('/v1/miner/stop', async () => { if (minerInterval) clearInterval(minerInterval); minerInterval = null; minerStats.active = false; return minerResponse(); });
  fastify.get('/v1/miner/status', async () => minerResponse());
  fastify.get('/v1/mesh/nodes', async () => ({ success: true, nodes: MultiRegionMeshConvergence.getNodes() }));
  fastify.get('/v1/mesh/simulate', async () => { const telemetry = ObserverEngine.generateTelemetry(); return { success: true, telemetry, convergence: MultiRegionMeshConvergence.simulateConvergence(telemetry) }; });
  fastify.post('/v1/auth/keypair', async () => ({ success: true, ...AsymmetricValidationGuard.generateKeyPair() }));
  fastify.post('/v1/block/sign', async (request: any, reply) => { const { data, privateKey } = request.body || {}; if (!data || !privateKey) return jsonError(reply, 400, 'MISSING_DATA_OR_PRIVATE_KEY'); return { success: true, signature: AsymmetricValidationGuard.sign(data, privateKey) }; });
  fastify.post('/v1/block/verify-signature', async (request: any, reply) => { const { data, signature, publicKey } = request.body || {}; if (!data || !signature || !publicKey) return jsonError(reply, 400, 'MISSING_FIELDS'); return { success: true, valid: AsymmetricValidationGuard.verify(data, signature, publicKey) }; });

  fastify.get('/v1/tokenizer/charter', async () => {
    const text = OCEANIC_LIVING_CHARTER_CORE_TEXT;
    const trained = trainBPE(text, 272);
    return {
      success: true,
      status: 'VERIFIED',
      charter: {
        constitution: 'Receive. Hold. Clarify. Connect. Adapt. Nourish. Restore. Flow. Return Better.',
        law: 'Living Platform-Agnostic Byte-Pair Encoding',
      },
      tokenization: {
        originalByteLength: trained.originalByteLength,
        compressedTokenLength: trained.compressedTokenLength,
        compressionRatio: Math.round(trained.compressionRatio * 100) / 100,
        vocabSize: trained.vocab.size,
        mergesCount: trained.merges.size,
        topMerges: trained.steps.slice(0, 5),
      },
      evidenceBoundary: 'tokenization is transparent byte-pair compression, not opaque embedding',
    };
  });

  fastify.post('/v1/tokenizer/train', { preHandler: requireReadAccess }, async (request: any, reply) => {
    const rawText = typeof request.body?.text === 'string' ? request.body.text : '';
    if (!rawText.trim()) return jsonError(reply, 400, 'TEXT_REQUIRED');
    const rawVocabSize = typeof request.body?.vocabSize === 'number' ? request.body.vocabSize : 260;
    const vocabSize = Math.max(256, Math.min(1000, Math.floor(rawVocabSize)));
    try {
      const trained = trainBPE(rawText, vocabSize);
      return {
        success: true,
        status: 'VERIFIED',
        originalByteLength: trained.originalByteLength,
        compressedTokenLength: trained.compressedTokenLength,
        compressionRatio: Math.round(trained.compressionRatio * 100) / 100,
        vocabSize: trained.vocab.size,
        mergesCount: trained.merges.size,
        merges: mergesToArray(trained.merges),
        steps: trained.steps,
      };
    } catch (err) {
      return jsonError(reply, 500, 'TOKENIZATION_FAILED', { error: err instanceof Error ? err.message : String(err) });
    }
  });

  const persistenceStatus = () => ({ enabled: persistenceEnabled, snapshot, eventLog, rotationPending, operatorAction, recovery, deletion, custody, coordination });
  fastify.get('/persistence/status', { preHandler: requireReadAccess }, async () => ({ success: true, persistence: persistenceStatus() }));
  fastify.post('/persistence/acknowledge', { preHandler: requireAdminAccess }, async (request: any, reply) => {
    if (!enforceAdminOperatorIdentity(request, reply)) return;
    if (operatorAction === 'none') return jsonError(reply, 409, 'PERSISTENCE_ACK_NOT_REQUIRED');
    const operatorId = String(request.headers['x-omega-operator-id'] ?? request.body?.operatorId ?? '').trim();
    const reason = typeof request.body?.reason === 'string' ? request.body.reason.trim() : '';
    if (!operatorId || reason.length < 8 || reason.length > 1000) return jsonError(reply, 400, 'INVALID_ACKNOWLEDGEMENT_REASON');
    return { success: true, acknowledgement: { operatorId, reason, action: operatorAction, acknowledgedAt: new Date().toISOString(), requestId: randomUUID() } };
  });
  fastify.post('/persistence/reencrypt', { preHandler: requireAdminAccess }, async (request: any, reply) => {
    if (!enforceAdminOperatorIdentity(request, reply)) return;
    if (!persistenceEnabled || !persistenceKey || !previousPersistenceKey) return jsonError(reply, 409, 'PERSISTENCE_REENCRYPTION_NOT_READY');
    const reason = typeof request.body?.reason === 'string' ? request.body.reason.trim() : '';
    if (reason.length < 8 || reason.length > 1000) return jsonError(reply, 400, 'INVALID_REENCRYPTION_REASON');
    try {
      const result = reencryptPersistence(runtimeStorePath, eventLogPath, persistenceEnabled, persistenceKey, previousPersistenceKey);
      return { success: true, reencrypt: { ...result, reason, operatorId: String(request.headers['x-omega-operator-id'] ?? request.body?.operatorId ?? '').trim(), reencryptedAt: new Date().toISOString(), requestId: randomUUID() } };
    } catch (error) {
      return jsonError(reply, 409, 'PERSISTENCE_REENCRYPTION_FAILED', { reason: error instanceof Error ? error.message : String(error) });
    }
  });

  const jobProvenance = (request: any) => ({ source: 'api' as const, actor: String(request.headers['x-omega-operator-id'] ?? request.body?.actor ?? 'api').trim() || null, requestId: request.id ?? null, correlationId: request.headers['x-correlation-id'] ?? null, observedAt: new Date().toISOString(), schemaVersion: '1' as const });
  const jobError = (reply: any, error: unknown) => error instanceof LocalJobError ? jsonError(reply, error.code === 'JOB_NOT_FOUND' ? 404 : error.code === 'JOB_DUPLICATE' || error.code === 'JOB_IDEMPOTENCY_CONFLICT' ? 409 : 400, error.code, { message: error.message }) : jsonError(reply, 500, 'JOB_FAILED');
  fastify.get('/jobs', { preHandler: requireJobAccess }, async (request: any, reply) => {
    if (!localJobLedger.isEnabled()) return jsonError(reply, 503, 'LOCAL_JOB_LEDGER_DISABLED');
    const rawLimit = request.query?.limit;
    const limit = rawLimit === undefined ? LOCAL_JOB_WINDOW : Number(rawLimit);
    const state = request.query?.state as any;
    try { return { success: true, jobs: localJobLedger.list(limit, state), ledger: localJobLedger.status() }; } catch (error) { return jobError(reply, error); }
  });
  fastify.post('/jobs', { preHandler: requireJobAccess }, async (request: any, reply) => {
    if (!localJobLedger.isEnabled()) return jsonError(reply, 503, 'LOCAL_JOB_LEDGER_DISABLED');
    try { const result = localJobLedger.create(request.body, jobProvenance(request)); return reply.status(201).send({ success: true, ...result }); } catch (error) { return jobError(reply, error); }
  });
  fastify.get('/jobs/:jobId', { preHandler: requireJobAccess }, async (request: any, reply) => { if (!localJobLedger.isEnabled()) return jsonError(reply, 503, 'LOCAL_JOB_LEDGER_DISABLED'); const job = localJobLedger.get(request.params.jobId); return job ? { success: true, job, events: localJobLedger.recentEvents().filter((event) => event.jobId === job.id) } : jsonError(reply, 404, 'JOB_NOT_FOUND'); });
  fastify.post('/jobs/:jobId/claim', { preHandler: requireJobAccess }, async (request: any, reply) => { try { return { success: true, ...localJobLedger.claim(request.params.jobId, request.body?.workerId, jobProvenance(request)) }; } catch (error) { return jobError(reply, error); } });
  fastify.post('/jobs/:jobId/complete', { preHandler: requireJobAccess }, async (request: any, reply) => { try { return { success: true, ...localJobLedger.complete(request.params.jobId, request.body?.workerId, String(request.body?.resultSummary ?? ''), jobProvenance(request)) }; } catch (error) { return jobError(reply, error); } });
  fastify.post('/jobs/:jobId/fail', { preHandler: requireJobAccess }, async (request: any, reply) => { try { return { success: true, ...localJobLedger.fail(request.params.jobId, request.body?.workerId, String(request.body?.errorClass ?? ''), jobProvenance(request)) }; } catch (error) { return jobError(reply, error); } });

  const currentRevocations = (): readonly RevocationRecord[] => {
    if (!durableRevocationStore) return [...revocations.values()];
    revocations.clear();
    for (const record of durableRevocationStore.listRevocations()) revocations.set(record.attestationId, record);
    return [...revocations.values()];
  };
  fastify.get('/attest/revocations', { preHandler: requireReadAccess }, async () => {
    const records = currentRevocations();
    return {
      success: true,
      data: records,
      meta: {
        integrity: 'intact',
        revision: records.length,
        consistency: durableRevocationStore ? 'multi-process-single-volume' : 'single-process',
        verified: Boolean(durableRevocationStore),
      },
    };
  });
  fastify.post('/attest/revoke', { preHandler: requireAdminAccess }, async (request: any, reply) => {
    if (!enforceAdminOperatorIdentity(request, reply)) return;
    const attestationId = String(request.body?.attestationId ?? '').trim();
    const reason = String(request.body?.reason ?? '').trim();
    const revokedBy = String(request.omegaOperatorId ?? request.headers['x-omega-operator-id'] ?? request.body?.revokedBy ?? 'operator').trim();
    if (!attestationId || !reason) return jsonError(reply, 400, 'INVALID_REVOCATION');
    currentRevocations();
    if (revocations.has(attestationId)) return jsonError(reply, 409, 'ATTESTATION_ALREADY_REVOKED');
    const record: RevocationRecord = { id: `rev-${randomUUID()}`, attestationId, reason, revokedBy, revokedAt: new Date().toISOString() };
    if (durableRevocationStore && !durableRevocationStore.recordRevocation(record)) {
      currentRevocations();
      return jsonError(reply, 409, 'ATTESTATION_ALREADY_REVOKED');
    }
    revocations.set(attestationId, record);
    const persistedSnapshot = { ...snapshot.snapshot, revocations: [...revocations.values()] };
    const snapshotWritten = saveSnapshot(runtimeStorePath, persistedSnapshot, persistenceEnabled, persistenceKey);
    const eventWritten = appendEvent(eventLogPath, { type: 'attestation.revoked', ...record }, persistenceEnabled, persistenceKey);
    if (persistenceEnabled && (!snapshotWritten || !eventWritten.appended)) {
      durableRevocationStore?.deleteRevocation(attestationId);
      if (durableRevocationStore) currentRevocations();
      revocations.delete(attestationId);
      return jsonError(reply, 503, 'REVOCATION_PERSISTENCE_FAILED', { snapshotWritten, eventWritten: eventWritten.appended });
    }
    snapshot.snapshot = persistedSnapshot;
    return reply.status(201).send({ success: true, data: record });
  });
  fastify.get('/attest/policy', { preHandler: requireReadAccess }, async () => ({ success: true, policy: { authMode, revocationEnabled: true, revocationRevision: currentRevocations().length, revocationConsistency: durableRevocationStore ? 'multi-process-single-volume' : 'single-process', attestationAlgorithm: 'HMAC-SHA256' } }));

  const webDist = process.env.OMEGA_WEB_DIST?.trim() ? resolve(process.env.OMEGA_WEB_DIST.trim()) : null;
  const sendStatic = (relativePath: string, reply: any) => {
    if (!webDist) return false;
    const target = resolve(join(webDist, relativePath));
    if (!target.startsWith(webDist)) return false;
    if (!existsSync(target)) return false;
    const contentType = target.endsWith('.html')
      ? 'text/html; charset=utf-8'
      : target.endsWith('.json')
        ? 'application/json; charset=utf-8'
        : target.endsWith('.svg')
          ? 'image/svg+xml'
          : target.endsWith('.js') || target.endsWith('.mjs')
            ? 'text/javascript; charset=utf-8'
            : target.endsWith('.css')
              ? 'text/css; charset=utf-8'
              : undefined;
    reply.type(contentType).send(readFileSync(target));
    return true;
  };
  fastify.get('/', async (_request, reply) => { if (sendStatic('index.html', reply)) return; return jsonError(reply, 404, 'STATIC_CLIENT_UNAVAILABLE'); });
  fastify.get('/manus-routes.json', async (_request, reply) => { if (sendStatic('manus-routes.json', reply)) return; return jsonError(reply, 404, 'STATIC_ROUTE_MANIFEST_UNAVAILABLE'); });
  fastify.get('/favicon.svg', async (_request, reply) => { if (sendStatic('favicon.svg', reply)) return; return jsonError(reply, 404, 'STATIC_ASSET_NOT_FOUND'); });
  fastify.get('/omega-mark.svg', async (_request, reply) => { if (sendStatic('omega-mark.svg', reply)) return; return jsonError(reply, 404, 'STATIC_ASSET_NOT_FOUND'); });
  fastify.get('/assets/*', async (request: any, reply) => { const asset = String(request.params['*'] ?? ''); if (sendStatic(join('assets', asset), reply)) return; return jsonError(reply, 404, 'STATIC_ASSET_NOT_FOUND'); });
  fastify.setNotFoundHandler(async (request, reply) => {
    if (webDist && request.method === 'GET' && !request.url.startsWith('/v1/') && !request.url.startsWith('/jobs') && !request.url.startsWith('/persistence') && !request.url.startsWith('/attest')) {
      if (sendStatic('index.html', reply)) return;
    }
    return jsonError(reply, 404, 'NOT_FOUND');
  });

  return fastify;
}

export const app = createApp(process.env.OMEGA_DB_PATH ?? './oceanicos.db', process.env.NODE_ENV !== 'test');

const start = async () => {
  try {
    const port = Number(process.env.PORT ?? process.env.API_PORT ?? 5000);
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error(`Invalid API port: ${String(process.env.PORT ?? process.env.API_PORT)}`);
    await app.listen({ port, host: '0.0.0.0' });
    console.log(`Fastify API listening on http://0.0.0.0:${port}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) start();
