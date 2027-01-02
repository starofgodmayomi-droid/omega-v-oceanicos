/**
 * Total Full-Stack Async + Sync House Flow (`POST /v1/house/flow`)
 *
 * Connects PC Terminal CLI / Web UI intent into one fail-closed, bounded cycle:
 *   1. Validation & Bounds -> 400 on malformed/empty/overlong input
 *   2. Async Concurrent Fan-Out (`Promise.allSettled`):
 *      - 5-port House Presence (:3000 Web, :3001 Belville, :5000 API, :8088 Companion, :11434 Ollama)
 *      - Local Brain health (`:11434` Ollama model registry & warm state)
 *      - Python Companion tensor check (`:8088/tensor/4` checksum 1536)
 *      - Optional Allowlisted Reality Browser fetch (`executeBoundedBrowse`, SSRF & Sanctuary gated)
 *   3. Sync Gate (`evaluateG0OmiPrism`):
 *      - KAI Shield -> G_Ø Null-Space Lock (ker(G_Ø) ⊇ {R, Ø}) -> Authority Gate -> V₁..V₄ Prism
 *   4. Brain Composition + OMEGA Verification:
 *      - Opt-in `:11434` Ollama inference or `local-deterministic` composer (`UNKNOWN` if opted-in offline)
 *   5. VRØ Vault Staging (`VroVaultStore`) + Live SSE `/v1/stream` Mirror (`HOUSE_TOTAL_FLOW`):
 *      - FLIP_SWITCH=false, transport='NONE', execution='NOT_EXECUTED', ledgerMutation=false
 */
import type { FastifyInstance } from 'fastify';
import {
  evaluateG0OmiPrism,
  evaluateOmiSoulAiBridge,
  FLIP_SWITCH_ARMED,
  MAX_OMI_INTENT_LENGTH,
  stageVroDelta,
  type ConnectorObservationStore,
  type G0NullSpaceChannelsInput,
  type TaprootAuthority,
} from '@oceanicos/mini';
import type { EteConsentStore } from './ete-consent-store.js';
import {
  deriveAuthorityLevel,
  executeElion,
  sha256Hex,
  verifyOmega,
} from './invisible-computer.js';
import { inspectLlmHealth } from './llm-health.js';
import { hasVerifiedNotionObservation } from './omi-soul-route.js';
import {
  checkCompanionTensorHealth,
  collectHousePresenceSnapshot,
  VOICE_BRIDGE_ORGANS,
  type PresenceRouteOptions,
} from './presence-bridge-route.js';
import { executePcBrowse, type PcBrowseResult, type PcBrowseRouteOptions } from './pc-browse-route.js';
import { executeBoundedBrowse, type BoundedBrowseResult } from './reality-browser-route.js';
import { foldBrainMindSoulWaterSync, foldSingleHouseBody } from './single-house-body.js';
import type { VroVaultRecord, VroVaultStore } from './vro-vault-store.js';

export const HOUSE_TOTAL_FLOW_VERSION = 'omega.house-total-flow.v1' as const;
const MAX_RECENT_FLOWS = 20;

export type HouseFlowSource = 'pc-cli' | 'web-ui' | 'api';

export type HouseTotalFlowHistoryEntry = {
  readonly id: string;
  readonly source: HouseFlowSource;
  readonly intent: string;
  readonly status: 'VERIFIED' | 'UNKNOWN' | 'DIVERGENT' | 'NOT_EXECUTED';
  readonly wallClockMs: number;
  readonly portsActive: number;
  readonly portsTotal: number;
  readonly brainStatus: 'VERIFIED' | 'UNKNOWN';
  readonly brainEngine: string;
  readonly vaultEntryId: string | null;
  readonly browseUrl: string | null;
  readonly pcPath: string | null;
  readonly evidenceHashPrefix: string | null;
  readonly observedAt: string;
};

type JsonError = (reply: any, status: number, error: string, extra?: Record<string, unknown>) => unknown;

function parseObject(body: unknown): Record<string, unknown> | null {
  return body && typeof body === 'object' && !Array.isArray(body)
    ? (body as Record<string, unknown>)
    : null;
}

export type HouseTotalFlowOptions = {
  presenceOptions?: PresenceRouteOptions;
  browserFetch?: typeof fetch;
  pcOptions?: PcBrowseRouteOptions;
  observationStore?: ConnectorObservationStore;
  onEvent?: (event: string, data: Record<string, unknown>) => void;
};

export function registerHouseTotalFlowRoutes(
  fastify: FastifyInstance,
  vaultStore: VroVaultStore,
  consentStore: EteConsentStore,
  jsonError: JsonError,
  options: HouseTotalFlowOptions = {},
): void {
  const probeFn = options.presenceOptions?.probeUrl;
  const companionFetch = options.presenceOptions?.companionFetch;
  const recentFlows: HouseTotalFlowHistoryEntry[] = [];
  let flowCounter = 0;

  const totalFlowHandler = async (request: any, reply: any) => {
    const startedAt = Date.now();
    const body = parseObject(request.body);
    if (!body) {
      return jsonError(reply, 400, 'INVALID_HOUSE_FLOW_PAYLOAD', {
        detail: 'JSON object body required.',
      });
    }

    if (typeof body.intent !== 'string') {
      return jsonError(reply, 400, 'INTENT_REQUIRED', {
        detail: 'A string intent field is required.',
      });
    }
    const intent = body.intent.normalize('NFKC').trim();
    if (!intent) {
      return jsonError(reply, 400, 'INTENT_REQUIRED', {
        detail: 'Non-empty intent text is required.',
      });
    }
    if (intent.length > MAX_OMI_INTENT_LENGTH) {
      return jsonError(reply, 400, 'INTENT_TOO_LONG', {
        detail: `Intent must not exceed ${MAX_OMI_INTENT_LENGTH} characters.`,
        maxLength: MAX_OMI_INTENT_LENGTH,
      });
    }

    let authority: TaprootAuthority = 'READ_ONLY';
    if (body.authority !== undefined) {
      if (body.authority !== 'READ_ONLY' && body.authority !== 'AUTONOMOUS') {
        return jsonError(reply, 400, 'INVALID_AUTHORITY', {
          detail: 'authority must be READ_ONLY or AUTONOMOUS.',
        });
      }
      authority = body.authority;
    }

    const browseUrl = typeof body.browseUrl === 'string' ? body.browseUrl.trim() : '';
    if (browseUrl.length > 2048) {
      return jsonError(reply, 400, 'INVALID_BROWSER_URL', {
        detail: 'browseUrl must not exceed 2048 characters.',
      });
    }

    const pcPath = typeof body.pcPath === 'string' ? body.pcPath.trim() : '';
    if (pcPath.length > 260) {
      return jsonError(reply, 400, 'INVALID_PC_BROWSE_PATH', {
        detail: 'pcPath must not exceed 260 characters.',
      });
    }

    const sourceRaw = typeof body.source === 'string' ? body.source.trim() : '';
    const flowSource: HouseFlowSource =
      sourceRaw === 'pc-cli' || sourceRaw === 'web-ui' ? sourceRaw : 'api';

    const useExternalModel = body.useExternalModel === true;
    const stageInVault = body.stageInVault !== false;
    const sanctuary = consentStore.getSanctuaryStatus();

    const channels = parseObject(body.channels) as G0NullSpaceChannelsInput | null;
    const requestedSurfacePaths = Array.isArray(body.surfacePaths) ? [...body.surfacePaths] : [];
    if (pcPath) {
      requestedSurfacePaths.push(pcPath);
    }
    const surfacePaths = requestedSurfacePaths.length > 0 ? requestedSurfacePaths : undefined;
    const payloadObj = parseObject(body.payload);

    // 1. Run G_Ø + Omi Prism pre-gate BEFORE external browse/LLM side effects
    const g0Prism = await evaluateG0OmiPrism({
      intent,
      authority,
      sanctuaryEnforcement: sanctuary.enforcement,
      externalDispatchRequested: body.flipSwitchDispatchRequested === true,
      channels,
      surfacePaths,
      payload: payloadObj,
      rawOriginOrMemoryIncluded: body.rawOriginOrMemoryIncluded === true,
      bypassNullSpace: body.bypassNullSpace === true,
    });

    if (g0Prism.status === 'DIVERGENT') {
      return reply.status(422).send({
        success: false,
        version: HOUSE_TOTAL_FLOW_VERSION,
        status: 'DIVERGENT',
        reasonCode: g0Prism.reasonCode,
        reason: g0Prism.reason,
        flipSwitch: FLIP_SWITCH_ARMED,
        execution: 'NOT_EXECUTED' as const,
        externalNetworkSent: false as const,
        ledgerMutation: false as const,
        g0Prism,
        browse: null,
        brain: null,
        vaultEntry: null,
        observedAt: new Date().toISOString(),
      });
    }

    if (g0Prism.status === 'NOT_EXECUTED') {
      const code = body.flipSwitchDispatchRequested === true ? 503 : 200;
      return reply.status(code).send({
        success: body.flipSwitchDispatchRequested !== true,
        version: HOUSE_TOTAL_FLOW_VERSION,
        status: 'NOT_EXECUTED',
        reasonCode: g0Prism.reasonCode,
        reason: g0Prism.reason,
        flipSwitch: FLIP_SWITCH_ARMED,
        execution: 'NOT_EXECUTED' as const,
        externalNetworkSent: false as const,
        ledgerMutation: false as const,
        g0Prism,
        browse: null,
        brain: null,
        vaultEntry: null,
        observedAt: new Date().toISOString(),
      });
    }

    // 2. Concurrent Asynchronous House Fan-Out (`Promise.allSettled`)
    const settled = await Promise.allSettled([
      collectHousePresenceSnapshot(probeFn),
      inspectLlmHealth(),
      checkCompanionTensorHealth({ organ: VOICE_BRIDGE_ORGANS[0], companionFetch }),
      browseUrl
        ? executeBoundedBrowse(browseUrl, {
            browserFetch: options.browserFetch,
            checkSanctuaryEgress: (req) => consentStore.checkOutboundEgress(req),
          })
        : Promise.resolve(null),
      pcPath ? executePcBrowse(pcPath, undefined, options.pcOptions) : Promise.resolve(null),
    ]);

    const snapshot =
      settled[0].status === 'fulfilled'
        ? settled[0].value
        : await collectHousePresenceSnapshot(async () => false);
    const llmHealth =
      settled[1].status === 'fulfilled'
        ? settled[1].value
        : {
            httpStatus: 503,
            payload: {
              success: false,
              status: 'UNKNOWN' as const,
              lastObservation: null,
              error: 'LLM_PROBE_REJECTED',
            },
          };
    const companionHealth =
      settled[2].status === 'fulfilled'
        ? settled[2].value
        : {
            companionOnline: false,
            verified: false,
            status: 'UNKNOWN' as const,
            bridgeMode: 'WEB_AUDIO_SYNTH_FALLBACK' as const,
            organ: VOICE_BRIDGE_ORGANS[0],
            frequencyHz: VOICE_BRIDGE_ORGANS[0].frequencyHz,
            companionSha256: null,
            reason: 'Companion probe rejected',
          };

    const rawBrowseResult: BoundedBrowseResult | null =
      settled[3].status === 'fulfilled'
        ? settled[3].value
        : browseUrl
          ? {
              ok: false,
              statusCode: 502,
              code: 'BROWSE_FETCH_FAILED',
              message: settled[3].reason instanceof Error ? settled[3].reason.message : 'Browse failed',
            }
          : null;

    const rawPcResult: PcBrowseResult | null =
      settled[4].status === 'fulfilled'
        ? settled[4].value
        : pcPath
          ? {
              ok: false,
              statusCode: 400,
              code: 'INVALID_PC_BROWSE_PATH',
              message: settled[4].reason instanceof Error ? settled[4].reason.message : 'PC browse failed',
            }
          : null;

    // 3. Synchronous Body + Water Fold
    const singleBody = foldSingleHouseBody(snapshot);
    const waterSync = foldBrainMindSoulWaterSync(singleBody, { intent, organ: VOICE_BRIDGE_ORGANS[0] });

    // 4. Local Brain / ELION Composition & OMEGA Verification
    const browseContext =
      rawBrowseResult && rawBrowseResult.ok
        ? `[Browse ${rawBrowseResult.scope}: ${rawBrowseResult.entry.url} | Title: ${rawBrowseResult.title} | SHA256: ${rawBrowseResult.entry.contentHash.slice(0, 12)}]\n${rawBrowseResult.excerpt.slice(0, 600)}\n\n`
        : '';
    const pcContext =
      rawPcResult && rawPcResult.ok
        ? `[PC Workspace ${rawPcResult.kind}: ${rawPcResult.relativePath} | Repo: ${rawPcResult.machine.repoName}${rawPcResult.contentHash ? ` | SHA256: ${rawPcResult.contentHash.slice(0, 12)}` : ` | Entries: ${rawPcResult.totalEntries ?? 0}`}]\n`
        : '';
    const enrichedPrompt =
      `${browseContext}${pcContext}[House Ports ${snapshot.activePortsCount}/${snapshot.totalPorts} | DAV N=8=${snapshot.davInvariants.n8 ?? 'ERR'} | Omi Vectors=${g0Prism.vectors.length}]\nIntent: ${intent}`;

    const elionAuthority = deriveAuthorityLevel(authority);
    const elion = await executeElion(enrichedPrompt, elionAuthority, useExternalModel);
    const evidenceHash = sha256Hex(elion.output);
    const omega = verifyOmega({
      output: elion.output,
      evidenceHash,
      authorityLevel: elionAuthority,
    });

    const brainStatus: 'VERIFIED' | 'UNKNOWN' =
      elion.error || omega.status !== 'VERIFIED' ? 'UNKNOWN' : 'VERIFIED';

    // 5. Verify VRØ Vault integrity unconditionally, then stage in VRØ Vault only when opted in
    const preStageChain = vaultStore.verifyChain();
    let vaultEntry: VroVaultRecord | null = null;
    if (preStageChain.valid && stageInVault) {
      const expectedText =
        typeof body.expected === 'string' && body.expected.trim().length > 0
          ? body.expected.trim()
          : `Flow ${g0Prism.vectors.length} Omi vector(s) · Brain=${brainStatus} · Ports=${snapshot.activePortsCount}/${snapshot.totalPorts}`;
      const stagedEval = await stageVroDelta({
        intent,
        expected: expectedText,
        target: 'local-canopy-outbox',
        sanctuaryEnforcement: sanctuary.enforcement,
        channels,
        surfacePaths,
        payload: payloadObj,
      });
      if (stagedEval.accepted && stagedEval.vr0Digest && stagedEval.expectedDigest) {
        vaultEntry = vaultStore.appendStaged({
          intent: stagedEval.intent,
          expected: stagedEval.expected,
          expectedDigest: stagedEval.expectedDigest,
          target: stagedEval.target,
          vr0Digest: stagedEval.vr0Digest,
          vectorCount: stagedEval.vectorCount,
          g0AnnihilatedCount: stagedEval.g0AnnihilatedCount,
        });
      }
    }

    const webPort = snapshot.ports.find((p) => p.id === 'web');
    const apiPort = snapshot.ports.find((p) => p.id === 'api');
    const vaultSummaryAfter = vaultStore.summary();
    const latestVerifiedEntry = vaultStore
      .list(20)
      .find((entry) => entry.status === 'VERIFIED');
    const notionAuthVerified = hasVerifiedNotionObservation(options.observationStore);
    const omiSoul = await evaluateOmiSoulAiBridge({
      intent,
      phase_t: body.phase_t,
      ...(typeof body.observed === 'string'
        ? {
            expected: body.expected,
            observed: body.observed,
            observationSource: body.observationSource === 'independent' ? 'independent' : 'caller',
          }
        : {}),
      sanctuaryEnforcement: sanctuary.enforcement,
      abundanceRequested: body.abundanceRequested === true,
      channels,
      surfacePaths,
      payload: payloadObj,
      notionAuthVerified,
      triSurfacePorts: {
        web3000: Boolean(webPort?.online),
        api5000: apiPort ? Boolean(apiPort.online) : true,
        companion8088: Boolean(companionHealth.companionOnline),
      },
      anglerfishBrain: {
        ollama11434Online: llmHealth.payload.status === 'VERIFIED',
        models: llmHealth.payload.installedModels ?? [],
      },
      coralReef: {
        entriesTotal: vaultSummaryAfter.total,
        verifiedCount: vaultSummaryAfter.verified,
        chainValid: vaultSummaryAfter.chain.valid,
        tipHash: vaultSummaryAfter.chain.tipHash,
        latestVerifiedCheckpoint: latestVerifiedEntry
          ? {
              id: latestVerifiedEntry.id,
              sequence: latestVerifiedEntry.sequence,
              entryHash: latestVerifiedEntry.entryHash,
            }
          : null,
      },
    });
    const biomimetic = omiSoul.biomimetic;

    const browseStatus =
      !rawBrowseResult
        ? ('SKIPPED' as const)
        : rawBrowseResult.ok
          ? ('OBSERVED' as const)
          : rawBrowseResult.sanctuaryBlocked
            ? ('NOT_EXECUTED' as const)
            : ('UNKNOWN' as const);

    const overallStatus =
      !preStageChain.valid ||
      companionHealth.status === 'DIVERGENT' ||
      singleBody.status === 'DIVERGENT' ||
      omiSoul.status === 'DIVERGENT' ||
      Boolean(rawPcResult && !rawPcResult.ok && rawPcResult.g0Violation)
        ? ('DIVERGENT' as const)
        : snapshot.activePortsCount === snapshot.totalPorts &&
            brainStatus === 'VERIFIED' &&
            companionHealth.verified &&
            (!rawBrowseResult || rawBrowseResult.ok) &&
            (!rawPcResult || rawPcResult.ok)
          ? ('VERIFIED' as const)
          : ('UNKNOWN' as const);

    const externalNetworkSent = Boolean(
      rawBrowseResult && rawBrowseResult.ok && rawBrowseResult.scope === 'PUBLIC_WEB',
    );
    const wallClockMs = Math.max(0, Date.now() - startedAt);
    const observedAt = new Date().toISOString();

    flowCounter += 1;
    const historyEntry: HouseTotalFlowHistoryEntry = {
      id: `flow-${flowCounter}`,
      source: flowSource,
      intent,
      status: overallStatus,
      wallClockMs,
      portsActive: snapshot.activePortsCount,
      portsTotal: snapshot.totalPorts,
      brainStatus,
      brainEngine: elion.engine,
      vaultEntryId: vaultEntry?.id ?? null,
      browseUrl: rawBrowseResult?.ok ? rawBrowseResult.entry.url : browseUrl || null,
      pcPath: rawPcResult?.ok ? rawPcResult.relativePath : pcPath || null,
      evidenceHashPrefix: elion.output && evidenceHash ? evidenceHash.slice(0, 12) : null,
      observedAt,
    };
    recentFlows.unshift(historyEntry);
    if (recentFlows.length > MAX_RECENT_FLOWS) {
      recentFlows.length = MAX_RECENT_FLOWS;
    }

    options.onEvent?.('HOUSE_TOTAL_FLOW', {
      actionId: 'house-total-flow',
      flowId: historyEntry.id,
      source: flowSource,
      intent: intent.slice(0, 140),
      status: overallStatus,
      engine: elion.engine,
      provenance: elion.provenance,
      vectors: g0Prism.vectors.length,
      portsActive: snapshot.activePortsCount,
      portsTotal: snapshot.totalPorts,
      vaultEntryId: vaultEntry?.id ?? null,
      biomimeticStatus: biomimetic.status,
      biomimeticStage: biomimetic.nautilus.stage,
      biomimeticHashPrefix: biomimetic.receipt.evidence_hash.slice(0, 12),
      soulHolder: omiSoul.soulVector.holder,
      notionAuth: omiSoul.notionSoulAi.externalConnectorAuth,
      pcPath: rawPcResult?.ok ? rawPcResult.relativePath : undefined,
      url: rawBrowseResult?.ok ? rawBrowseResult.entry.url : browseUrl || undefined,
      httpStatus: rawBrowseResult?.ok ? rawBrowseResult.entry.httpStatus : undefined,
      hashPrefix: evidenceHash ? evidenceHash.slice(0, 12) : undefined,
      observedAt,
    });

    return reply.status(200).send({
      success: overallStatus !== 'DIVERGENT',
      version: HOUSE_TOTAL_FLOW_VERSION,
      flowId: historyEntry.id,
      source: flowSource,
      status: overallStatus,
      wallClockMs,
      intent,
      flipSwitch: FLIP_SWITCH_ARMED,
      execution: 'NOT_EXECUTED' as const,
      externalNetworkSent,
      ledgerMutation: false as const,
      sanctuary,
      asyncLanes: {
        presence: {
          status: snapshot.overallStatus,
          activePortsCount: snapshot.activePortsCount,
          totalPorts: snapshot.totalPorts,
          ports: snapshot.ports,
          presenceDigest: snapshot.presenceDigest,
        },
        localBrain: llmHealth.payload,
        companion: {
          status: companionHealth.status,
          verified: companionHealth.verified,
          companionOnline: companionHealth.companionOnline,
          companionSha256: companionHealth.companionSha256,
          reason: companionHealth.reason,
        },
        pc: rawPcResult
          ? rawPcResult.ok
            ? {
                status: 'OBSERVED' as const,
                kind: rawPcResult.kind,
                relativePath: rawPcResult.relativePath,
                repoName: rawPcResult.machine.repoName,
                totalEntries: rawPcResult.totalEntries ?? null,
                contentHash: rawPcResult.contentHash ?? null,
                preview: rawPcResult.preview ? rawPcResult.preview.slice(0, 500) : null,
              }
            : {
                status: rawPcResult.g0Violation ? ('NOT_EXECUTED' as const) : ('UNKNOWN' as const),
                code: rawPcResult.code,
                message: rawPcResult.message,
              }
          : null,
        browse: rawBrowseResult
          ? rawBrowseResult.ok
            ? {
                status: browseStatus,
                scope: rawBrowseResult.scope,
                url: rawBrowseResult.entry.url,
                title: rawBrowseResult.title,
                httpStatus: rawBrowseResult.entry.httpStatus,
                contentHash: rawBrowseResult.entry.contentHash,
                excerpt: rawBrowseResult.excerpt.slice(0, 500),
              }
            : {
                status: browseStatus,
                code: rawBrowseResult.code,
                message: rawBrowseResult.message,
                sanctuaryBlocked: Boolean(rawBrowseResult.sanctuaryBlocked),
              }
          : null,
      },
      syncFold: {
        bodyStatus: singleBody.status,
        bodyDigest: singleBody.bodyDigest,
        waterSyncStatus: waterSync.status,
        waterSyncDigest: waterSync.waterSyncDigest,
      },
      g0Prism,
      biomimetic,
      omiSoul,
      brain: {
        status: brainStatus,
        engine: elion.engine,
        provenance: elion.provenance,
        output: elion.output || null,
        evidenceHash: elion.output ? evidenceHash : null,
        error: elion.error,
        reason: omega.reason,
      },
      vaultEntry,
      canopy: {
        status: vaultEntry ? vaultEntry.outboxState : g0Prism.canopy.status,
        transport: 'NONE' as const,
        externalNetworkSent,
      },
      evidenceBoundary:
        'Total flow executes bounded read-only async probes, opt-in local Ollama (:11434) or deterministic composition, SSRF-hardened browsing, G_Ø null-space filtering, and VRØ Vault STAGED_ONLY persistence without mutating kai_ledger.json.',
      observedAt,
    });
  };

  for (const path of ['/v1/house/flow', '/api/v1/house/flow']) {
    fastify.post(path, totalFlowHandler);
  }

  for (const historyPath of ['/v1/house/flow/history', '/api/v1/house/flow/history']) {
    fastify.get(historyPath, async (_request, reply) => {
      return reply.status(200).send({
        success: true,
        version: HOUSE_TOTAL_FLOW_VERSION,
        count: recentFlows.length,
        flows: recentFlows,
        flipSwitch: FLIP_SWITCH_ARMED,
        execution: 'NOT_EXECUTED' as const,
        ledgerMutation: false as const,
      });
    });
  }
}
