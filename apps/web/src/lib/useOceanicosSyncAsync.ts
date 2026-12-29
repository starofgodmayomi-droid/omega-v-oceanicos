import { useCallback, useEffect, useRef, useState } from 'react';
import {
  apiUrl,
  fetchHouseAsyncSnapshot,
  subscribeHouseStream,
  toHouseVerdict,
  type HouseAsyncSnapshot,
} from './house-async-spine';
import { extractProbeErrorMessage, isAbortError, requestProbeEnvelope } from '../probe-response';

export type FrontierEvidenceState =
  | 'OBSERVED'
  | 'VERIFYING'
  | 'VERIFIED'
  | 'AUTHORIZED'
  | 'EXECUTING'
  | 'UNKNOWN'
  | 'DIVERGENT'
  | 'STAGED_ONLY'
  | 'NOT_EXECUTED';

export type FrontierViewMode = 'STREAM' | 'SWARM_MAP' | 'DAV_4D' | 'BELVILLE' | 'BROWSER';

export interface FrontierLimbTelemetry {
  id: string;
  name: string;
  layer: 'Δ' | 'Σ' | 'Θ' | 'Ψ' | 'Ω';
  port: number;
  state: FrontierEvidenceState;
  detail: string;
  latencyMs?: number;
}

export interface FrontierWorkerNode {
  id: string;
  role: string;
  risk: string;
  enabled: boolean;
  humanApprovalRequired: boolean;
}

export interface FrontierGenUITile {
  id: string;
  ts: string;
  mode: 'SYNC' | 'ASYNC';
  kind: 'ANSWER' | 'CONSENT_GATE' | 'SYSTEM' | 'VOICE' | 'BROWSER';
  connector: string;
  title: string;
  body: string;
  payload: Record<string, unknown>;
  hash: string;
  state: FrontierEvidenceState;
  blastRadius?: string;
}

export interface FrontierBrowserSnapshot {
  url: string;
  scope: string;
  httpStatus: number;
  title: string;
  excerpt: string;
  contentHash: string;
  elapsedMs: number;
}

export interface FrontierBelvilleSnapshot {
  station: string;
  stabilityScore: number;
  awakeningPct: number;
  frequency6Decoded: boolean;
  evidenceDigest: string;
  cluesCount: number;
}

export interface McpCatalogEntry {
  tag: string;
  desc: string;
  mutating: boolean;
}

export const FRONTIER_MCP_CATALOG: readonly McpCatalogEntry[] = [
  { tag: '@house/fold', desc: 'Read-only ecosystem fold (/v1/house/body)', mutating: false },
  { tag: '@ollama/qwen', desc: 'Opt-in local Ollama inference (:11434 qwen2.5:0.5b via /api/execute)', mutating: false },
  { tag: '@python/dav', desc: 'Verify 4D DAV hypercube tensor (:8088 / API /tensor/:n)', mutating: false },
  { tag: '@belville/term', desc: 'Inspect Project Belville state (/v1/belville/state)', mutating: false },
  { tag: '@github/attest', desc: 'Stage external connector / ledger attestation (Human Gate)', mutating: true },
  { tag: '@glober/mcp', desc: 'Stage read-only Glober MCP dispatch (/v1/omega/composio/read)', mutating: true },
];

export function davChecksum(n: 4 | 6 | 8): number {
  return 2 * Math.pow(n, 4) * (n - 1);
}

const DEFAULT_LIMBS: FrontierLimbTelemetry[] = [
  { id: 'api', name: 'SPINE', layer: 'Θ', port: 5000, state: 'UNKNOWN', detail: ':5000 Fastify API' },
  { id: 'web', name: 'SKIN', layer: 'Ω', port: 3000, state: 'UNKNOWN', detail: ':3000 VibeOS' },
  { id: 'belville', name: 'BELVILLE', layer: 'Ω', port: 3001, state: 'UNKNOWN', detail: ':3001 Next.js' },
  { id: 'voice', name: 'COMPANION', layer: 'Ψ', port: 8088, state: 'UNKNOWN', detail: ':8088 tensor-only' },
  { id: 'ollama', name: 'OLLAMA', layer: 'Ψ', port: 11434, state: 'UNKNOWN', detail: ':11434 qwen2.5:0.5b' },
];

type HouseBodyLimbRaw = {
  id?: string;
  label?: string;
  status?: string;
  detail?: string;
};

type HouseBodyPayload = {
  status?: string;
  bodyDigest?: string;
  limbs?: HouseBodyLimbRaw[];
};

const PORT_LIMB_META: Record<string, { name: string; layer: FrontierLimbTelemetry['layer']; port: number }> = {
  api: { name: 'SPINE', layer: 'Θ', port: 5000 },
  web: { name: 'SKIN', layer: 'Ω', port: 3000 },
  belville: { name: 'BELVILLE', layer: 'Ω', port: 3001 },
  voice: { name: 'COMPANION', layer: 'Ψ', port: 8088 },
  ollama: { name: 'OLLAMA', layer: 'Ψ', port: 11434 },
};

function makeLocalTileHash(seed: string): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return `local-pending:${globalThis.crypto.randomUUID().replace(/-/g, '')}`;
  }
  return `local-pending:${seed}`;
}

export function useOceanicosSyncAsync(options: { initialView?: FrontierViewMode; enabled?: boolean } = {}) {
  const { initialView = 'STREAM', enabled = true } = options;

  const [view, setView] = useState<FrontierViewMode>(initialView);
  const [flipSwitch, setFlipSwitch] = useState<boolean>(false); // false = ARMED, true = VETO LOCKED (503)
  const [davN, setDavN] = useState<4 | 6 | 8>(8);
  const [davServerDigest, setDavServerDigest] = useState<string | null>(null);
  const [useExternalModel, setUseExternalModel] = useState<boolean>(false);
  const [voiceActive, setVoiceActive] = useState<boolean>(false);
  const [voiceReceipt, setVoiceReceipt] = useState<string>('432Hz NOT_EXECUTED');
  const [limbs, setLimbs] = useState<FrontierLimbTelemetry[]>(DEFAULT_LIMBS);
  const [bodyDigest, setBodyDigest] = useState<string | null>(null);
  const [bodyStatus, setBodyStatus] = useState<FrontierEvidenceState>('UNKNOWN');
  const [asyncSnapshot, setAsyncSnapshot] = useState<HouseAsyncSnapshot | null>(null);
  const [workers, setWorkers] = useState<FrontierWorkerNode[]>([]);
  const [streamConnected, setStreamConnected] = useState<boolean>(false);
  const [selectedReceipt, setSelectedReceipt] = useState<FrontierGenUITile | null>(null);
  const [browserSnapshot, setBrowserSnapshot] = useState<FrontierBrowserSnapshot | null>(null);
  const [browserError, setBrowserError] = useState<string | null>(null);
  const [browserBusy, setBrowserBusy] = useState<boolean>(false);
  const [belvilleSnapshot, setBelvilleSnapshot] = useState<FrontierBelvilleSnapshot | null>(null);
  const [belvilleError, setBelvilleError] = useState<string | null>(null);

  const [tiles, setTiles] = useState<FrontierGenUITile[]>(() => [
    {
      id: 'Δ-INIT',
      ts: new Date().toISOString().slice(11, 19),
      mode: 'SYNC',
      kind: 'SYSTEM',
      connector: '@house/fold',
      title: 'Obsidian Mirror-Water Kernel Ready — ATTEST, DON\'T ASSERT',
      body: 'Offline or unprobed limbs stay UNKNOWN until observed via :5000 /v1/house/body. Mutations pause at the Human Consent Gate.',
      payload: {
        doctrine: "ATTEST, DON'T ASSERT",
        contract: 'TypeScript-bounded (@oceanicos/types, NO ZOD)',
        flipSwitch: false,
        davN: 8,
        checksum: davChecksum(8),
      },
      hash: 'genesis-init-unexecuted',
      state: 'OBSERVED',
    },
  ]);

  const mountedRef = useRef(true);
  const pollControllerRef = useRef<AbortController | null>(null);
  const actionControllersRef = useRef<Set<AbortController>>(new Set());
  const tileSeqRef = useRef(0);

  const runTracked = useCallback(async <T>(fn: (signal: AbortSignal) => Promise<T>): Promise<T | null> => {
    const controller = new AbortController();
    actionControllersRef.current.add(controller);
    try {
      return await fn(controller.signal);
    } catch (err) {
      if (isAbortError(err) || !mountedRef.current) return null;
      throw err;
    } finally {
      actionControllersRef.current.delete(controller);
    }
  }, []);

  const refreshSyncAndAsync = useCallback(async () => {
    pollControllerRef.current?.abort();
    const controller = new AbortController();
    pollControllerRef.current = controller;
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();

    try {
      const [bodyEnv, asyncData, workersEnv] = await Promise.all([
        requestProbeEnvelope<HouseBodyPayload>(apiUrl('/v1/house/body'), {
          headers: { accept: 'application/json' },
          signal: controller.signal,
        }).catch(() => null),
        fetchHouseAsyncSnapshot({ signal: controller.signal }).catch(() => null),
        requestProbeEnvelope<{ workers?: Array<Record<string, unknown>> }>(apiUrl('/v1/omega/workers'), {
          headers: { accept: 'application/json' },
          signal: controller.signal,
        }).catch(() => null),
      ]);

      if (!mountedRef.current || controller.signal.aborted) return;
      const elapsedMs = Math.max(
        1,
        Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0),
      );

      if (bodyEnv && bodyEnv.ok && !bodyEnv.parseError && bodyEnv.data) {
        const rawLimbs = Array.isArray(bodyEnv.data.limbs) ? bodyEnv.data.limbs : [];
        const mapped: FrontierLimbTelemetry[] = Object.entries(PORT_LIMB_META).map(([id, meta]) => {
          const found = rawLimbs.find((item) => item.id === id);
          return {
            id,
            name: meta.name,
            layer: meta.layer,
            port: meta.port,
            state: found ? toHouseVerdict(found.status) : 'UNKNOWN',
            detail: found?.detail || `:${meta.port}`,
            latencyMs: found?.status === 'VERIFIED' || id === 'api' ? elapsedMs : undefined,
          };
        });
        setLimbs(mapped);
        setBodyStatus(toHouseVerdict(bodyEnv.data.status));
        setBodyDigest(typeof bodyEnv.data.bodyDigest === 'string' ? bodyEnv.data.bodyDigest : null);
      } else {
        setLimbs(DEFAULT_LIMBS);
        setBodyStatus('UNKNOWN');
      }

      if (asyncData) {
        setAsyncSnapshot(asyncData);
      }

      if (workersEnv && workersEnv.ok && !workersEnv.parseError && Array.isArray(workersEnv.data?.workers)) {
        setWorkers(
          workersEnv.data.workers.map((w) => ({
            id: typeof w.id === 'string' ? w.id : 'worker',
            role: typeof w.role === 'string' ? w.role : 'read-only',
            risk: typeof w.risk === 'string' ? w.risk : 'read-only',
            enabled: Boolean(w.enabled),
            humanApprovalRequired: Boolean(w.humanApprovalRequired),
          })),
        );
      }
    } finally {
      if (pollControllerRef.current === controller) {
        pollControllerRef.current = null;
      }
    }
  }, []);

  // Verify active DAV N={4,6,8} tensor against /api/tensor/:n
  const selectDavOrder = useCallback(
    async (nextN: 4 | 6 | 8) => {
      setDavN(nextN);
      setDavServerDigest(null);
      try {
        const env = await runTracked((signal) =>
          requestProbeEnvelope<{ sha256?: string; status?: string }>(apiUrl(`/tensor/${nextN}`), {
            headers: { accept: 'application/json' },
            signal,
          }),
        );
        if (mountedRef.current && env?.ok && !env.parseError && env.data?.status === 'VERIFIED' && typeof env.data.sha256 === 'string') {
          setDavServerDigest(env.data.sha256);
        }
      } catch {
        if (mountedRef.current) setDavServerDigest(null);
      }
    },
    [runTracked],
  );

  // Sync Poll + SSE Stream Subscription
  useEffect(() => {
    mountedRef.current = true;
    if (!enabled) return () => {
      mountedRef.current = false;
    };

    void refreshSyncAndAsync();
    const timer = window.setInterval(() => {
      void refreshSyncAndAsync();
    }, 3500);

    const unsubscribe = subscribeHouseStream({
      onOpen: () => {
        if (mountedRef.current) setStreamConnected(true);
      },
      onError: () => {
        if (mountedRef.current) setStreamConnected(false);
      },
      onRefresh: () => {
        void refreshSyncAndAsync();
      },
    });

    return () => {
      mountedRef.current = false;
      window.clearInterval(timer);
      unsubscribe();
      pollControllerRef.current?.abort();
      actionControllersRef.current.forEach((c) => c.abort());
      actionControllersRef.current.clear();
    };
  }, [enabled, refreshSyncAndAsync]);

  // Belville probe when BELVILLE view is opened
  const refreshBelvilleState = useCallback(async () => {
    try {
      const env = await runTracked((signal) =>
        requestProbeEnvelope<{
          success?: boolean;
          station?: string;
          evidenceDigest?: string;
          clues?: unknown[];
          session?: { stabilityScore?: number; awakeningPct?: number; frequency6Decoded?: boolean };
          error?: string;
        }>(apiUrl('/v1/belville/state'), { headers: { accept: 'application/json' }, signal }),
      );
      if (!env || !mountedRef.current) return;
      if (!env.ok || env.parseError || !env.data?.session) {
        setBelvilleError(extractProbeErrorMessage(env.data) || `Belville API HTTP ${env.status}`);
        return;
      }
      setBelvilleSnapshot({
        station: env.data.station ?? 'PROJECT_BELVILLE_SIMULANT_TERMINAL',
        stabilityScore: env.data.session.stabilityScore ?? 0,
        awakeningPct: env.data.session.awakeningPct ?? 0,
        frequency6Decoded: Boolean(env.data.session.frequency6Decoded),
        evidenceDigest: env.data.evidenceDigest ?? '',
        cluesCount: Array.isArray(env.data.clues) ? env.data.clues.length : 0,
      });
      setBelvilleError(null);
    } catch (err) {
      if (mountedRef.current) {
        setBelvilleError(err instanceof Error ? err.message : 'Belville probe unavailable');
      }
    }
  }, [runTracked]);

  useEffect(() => {
    if (enabled && view === 'BELVILLE') {
      void refreshBelvilleState();
    }
  }, [enabled, view, refreshBelvilleState]);

  const browseRealityUrl = useCallback(
    async (targetUrl: string) => {
      const trimmed = targetUrl.trim();
      if (!trimmed) return;
      setBrowserBusy(true);
      setBrowserError(null);
      try {
        const env = await runTracked((signal) =>
          requestProbeEnvelope<{
            success?: boolean;
            message?: string;
            error?: string;
            title?: string;
            excerpt?: string;
            entry?: {
              url: string;
              scope: string;
              httpStatus: number;
              contentHash?: string;
              elapsedMs?: number;
            };
          }>(apiUrl('/v1/reality/browser/browse'), {
            method: 'POST',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            signal,
            body: JSON.stringify({ url: trimmed }),
          }),
        );
        if (!env || !mountedRef.current) return;
        if (!env.ok || env.parseError || !env.data?.success || !env.data.entry) {
          setBrowserSnapshot(null);
          setBrowserError(
            env.data?.message || extractProbeErrorMessage(env.data) || `Browse failed (HTTP ${env.status})`,
          );
          return;
        }
        setBrowserSnapshot({
          url: env.data.entry.url,
          scope: env.data.entry.scope,
          httpStatus: env.data.entry.httpStatus,
          title: env.data.title ?? env.data.entry.url,
          excerpt: env.data.excerpt ?? '',
          contentHash: env.data.entry.contentHash ?? '',
          elapsedMs: env.data.entry.elapsedMs ?? 0,
        });
      } catch (err) {
        if (mountedRef.current) {
          setBrowserSnapshot(null);
          setBrowserError(err instanceof Error ? err.message : 'Browser request failed');
        }
      } finally {
        if (mountedRef.current) setBrowserBusy(false);
      }
    },
    [runTracked],
  );

  const toggleVoice432 = useCallback(async () => {
    const next = !voiceActive;
    setVoiceActive(next);
    if (!next) {
      setVoiceReceipt('432Hz NOT_EXECUTED');
      return;
    }
    try {
      const env = await runTracked((signal) =>
        requestProbeEnvelope<{
          success?: boolean;
          status?: string;
          sha256?: string;
          bridgeMode?: string;
          error?: string;
        }>(apiUrl('/v1/presence/voice-synth'), {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          signal,
          body: JSON.stringify({ organ: 'Soul AI', frequencyHz: 432 }),
        }),
      );
      if (!env || !mountedRef.current) return;
      if (env.ok && !env.parseError && env.data?.success && env.data.status === 'VERIFIED') {
        const seal = typeof env.data.sha256 === 'string' ? env.data.sha256.slice(0, 12) : 'ok';
        setVoiceReceipt(`VERIFIED · 432Hz ${env.data.bridgeMode ?? 'FALLBACK'} · ${seal}`);
      } else {
        setVoiceReceipt(
          `UNKNOWN · ${extractProbeErrorMessage(env.data) || `Voice bridge HTTP ${env.status}`}`,
        );
      }
    } catch {
      if (mountedRef.current) setVoiceReceipt('UNKNOWN · Voice bridge unreachable');
    }
  }, [runTracked, voiceActive]);

  const executeThroughSpine = useCallback(
    async (tileId: string, intentText: string) => {
      try {
        const env = await runTracked((signal) =>
          requestProbeEnvelope<{
            status?: string;
            response?: string;
            evidence_hash?: string;
            reason?: string;
            engine?: string;
            error?: string;
            message?: string;
          }>(apiUrl('/execute'), {
            method: 'POST',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            signal,
            body: JSON.stringify({
              intent: intentText,
              authorityLevel: 'READ_ONLY',
              useExternalModel,
            }),
          }),
        );
        if (!env || !mountedRef.current) return;
        if (!env.ok || env.parseError || !env.data) {
          const errMsg =
            extractProbeErrorMessage(env.data) ||
            (env.parseError ? `Invalid JSON response (HTTP ${env.status})` : `API HTTP ${env.status}`);
          setTiles((prev) =>
            prev.map((t) => (t.id === tileId ? { ...t, body: errMsg, state: 'UNKNOWN' } : t)),
          );
          return;
        }
        const verdict = toHouseVerdict(env.data.status, 'UNKNOWN');
        const nextBody =
          env.data.response ||
          env.data.reason ||
          `Completed with status ${verdict}.`;
        setTiles((prev) =>
          prev.map((t) =>
            t.id === tileId
              ? {
                  ...t,
                  body: nextBody,
                  state: verdict,
                  hash: typeof env.data?.evidence_hash === 'string' && env.data.evidence_hash
                    ? `sha256:${env.data.evidence_hash}`
                    : t.hash,
                  payload: {
                    ...t.payload,
                    engine: env.data?.engine ?? 'unknown',
                    verifiedStatus: verdict,
                  },
                }
              : t,
          ),
        );
      } catch (err) {
        if (!mountedRef.current) return;
        setTiles((prev) =>
          prev.map((t) =>
            t.id === tileId
              ? {
                  ...t,
                  body: err instanceof Error ? err.message : 'Spine /execute unreachable — state UNKNOWN.',
                  state: 'UNKNOWN',
                }
              : t,
          ),
        );
      }
    },
    [runTracked, useExternalModel],
  );

  const emitIntent = useCallback(
    async (rawInput: string) => {
      const raw = rawInput.trim();
      if (!raw) return;

      if (raw.startsWith('/dav')) {
        const parsed = Number(raw.split(/\s+/)[1]);
        const target = parsed === 4 || parsed === 6 || parsed === 8 ? parsed : davN;
        setView('DAV_4D');
        await selectDavOrder(target);
        return;
      }
      if (raw === '/house' || raw === '/swarm') {
        setView('SWARM_MAP');
        return;
      }
      if (raw === '/belville') {
        setView('BELVILLE');
        return;
      }
      if (raw === '/browser') {
        setView('BROWSER');
        return;
      }

      const matched = FRONTIER_MCP_CATALOG.find((item) => raw.includes(item.tag));
      const hasAtConnector = /(?:^|\s)@[a-z0-9/_-]+/i.test(raw);
      const isMutatingConnector = matched ? matched.mutating : hasAtConnector;
      const connector = matched?.tag || (isMutatingConnector ? '@glober/mcp' : useExternalModel ? '@ollama/qwen' : '@house/fold');
      tileSeqRef.current += 1;
      const id = `Δ-${String(tileSeqRef.current).padStart(3, '0')}`;
      const ts = new Date().toISOString().slice(11, 19);

      if (flipSwitch) {
        setTiles((prev) => [
          {
            id,
            ts,
            mode: isMutatingConnector ? 'ASYNC' : 'SYNC',
            kind: 'SYSTEM',
            connector,
            title: 'BLOCKED BY SOVEREIGN VETO SWITCH (FLIP_SWITCH = TRUE)',
            body: `Fail-closed halt (503 / DIVERGENT): "${raw}". Unlock Sovereign Veto in the top bar before staging or dispatching.`,
            payload: { code: 503, status: 'DIVERGENT', flipSwitch: true, intent: raw },
            hash: makeLocalTileHash(`veto-${id}`),
            state: 'DIVERGENT',
          },
          ...prev,
        ]);
        return;
      }

      if (isMutatingConnector) {
        setTiles((prev) => [
          {
            id,
            ts,
            mode: 'ASYNC',
            kind: 'CONSENT_GATE',
            connector,
            title: `Human Consent Gate: ${connector}`,
            body: raw,
            blastRadius: 'Bounded READ_ONLY spine dispatch (/api/execute); external writes require separate server policy gate.',
            payload: {
              connector,
              contract: 'TypeScript-bounded (@oceanicos/types)',
              davN,
              checksum: davChecksum(davN),
              intent: raw,
            },
            hash: makeLocalTileHash(`stage-${id}`),
            state: 'STAGED_ONLY',
          },
          ...prev,
        ]);
        return;
      }

      setView('STREAM');
      setTiles((prev) => [
        {
          id,
          ts,
          mode: 'SYNC',
          kind: 'ANSWER',
          connector,
          title: raw,
          body: 'Routing through KAI → ELION → OMEGA via /execute…',
          payload: {
            endpoint: '/execute',
            useExternalModel,
            davN,
            davChecksum: davChecksum(davN),
          },
          hash: makeLocalTileHash(`sync-${id}`),
          state: 'VERIFYING',
        },
        ...prev,
      ]);

      await executeThroughSpine(id, raw);
    },
    [davN, executeThroughSpine, flipSwitch, selectDavOrder, useExternalModel],
  );

  const resolveGateDecision = useCallback(
    async (tileId: string, decision: 'AUTHORIZE' | 'ABORT') => {
      if (flipSwitch && decision === 'AUTHORIZE') return;
      const target = tiles.find((t) => t.id === tileId);
      if (!target) return;

      if (decision === 'ABORT') {
        setTiles((prev) =>
          prev.map((t) =>
            t.id === tileId
              ? {
                  ...t,
                  state: 'DIVERGENT',
                  body: `Halted at Human Consent Gate: ${t.body}`,
                }
              : t,
          ),
        );
        return;
      }

      setTiles((prev) =>
        prev.map((t) =>
          t.id === tileId ? { ...t, state: 'EXECUTING', body: `Authorized by human gate. Verifying "${t.body}" via /execute…` } : t,
        ),
      );
      await executeThroughSpine(tileId, target.body);
    },
    [executeThroughSpine, flipSwitch, tiles],
  );

  return {
    view,
    setView,
    flipSwitch,
    setFlipSwitch,
    davN,
    davServerDigest,
    selectDavOrder,
    useExternalModel,
    setUseExternalModel,
    voiceActive,
    voiceReceipt,
    toggleVoice432,
    limbs,
    bodyStatus,
    bodyDigest,
    asyncSnapshot,
    workers,
    streamConnected,
    tiles,
    selectedReceipt,
    setSelectedReceipt,
    browserSnapshot,
    browserError,
    browserBusy,
    browseRealityUrl,
    belvilleSnapshot,
    belvilleError,
    refreshBelvilleState,
    refreshSyncAndAsync,
    emitIntent,
    resolveGateDecision,
  };
}
