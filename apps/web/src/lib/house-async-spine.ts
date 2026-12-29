import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchProbeJson, isAbortError } from '../probe-response';
import { summarizeHouseStreamEvent, type ParsedHouseStreamEvent } from './stream-events';

export type HouseVerdict = 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN' | 'NOT_EXECUTED';

export type WaterSyncSummary = {
  status: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN';
  organs: Array<{ id: string; status: string }>;
  stagesCount: number;
  waterSyncDigest: string | null;
  projection360: {
    filled: number;
    capacity: number;
    roundTripStatus: string;
  } | null;
};

export type HouseAsyncTaskSummary = {
  id: string;
  settled: 'fulfilled' | 'rejected';
  status: string;
  elapsedMs: number | null;
  detail: string;
};

export type HouseAsyncSnapshot = {
  status: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN';
  mode: string;
  concurrentTasks: number;
  wallClockMs: number | null;
  asyncDigest: string | null;
  organId: string | null;
  organFrequencyHz: number | null;
  activePortsCount: number;
  totalPorts: number;
  bodyStatus: HouseVerdict;
  bodyDigest: string | null;
  waterSync: WaterSyncSummary | null;
  eteStatus: HouseVerdict;
  sanctuaryEnforcement: string | null;
  okunStatus: HouseVerdict;
  tasks: HouseAsyncTaskSummary[];
  ledgerMutation: boolean;
  execution: string;
  observedAt: string | null;
};

export function resolveApiBaseUrl(): string {
  return (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '');
}

export function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${resolveApiBaseUrl()}${normalized}`;
}

export function toHouseVerdict(value: unknown, fallback: HouseVerdict = 'UNKNOWN'): HouseVerdict {
  if (value === 'VERIFIED' || value === 'DIVERGENT' || value === 'UNKNOWN' || value === 'NOT_EXECUTED') {
    return value;
  }
  return fallback;
}

/**
 * Extracts a fail-closed Brain-Mind-Soul-Water sync summary from `/v1/house/water-sync`,
 * `/v1/presence/bridge` (`waterSync` field), or `/v1/house/async`.
 */
export function parseWaterSyncSummary(payload: unknown): WaterSyncSummary | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return null;
  }
  const record = payload as Record<string, unknown>;
  const water = record.water as Record<string, unknown> | undefined;
  if (typeof water?.stagesCount !== 'number' || !Array.isArray(record.organs)) {
    return null;
  }
  const projection = record.projection360 as Record<string, unknown> | undefined;
  const roundTrip = projection?.roundTrip as Record<string, unknown> | undefined;
  const status =
    record.status === 'VERIFIED' || record.status === 'DIVERGENT' ? record.status : 'UNKNOWN';

  return {
    status,
    organs: record.organs
      .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
      .filter((entry) => typeof entry.id === 'string' && typeof entry.status === 'string')
      .map((entry) => ({ id: entry.id as string, status: entry.status as string })),
    stagesCount: water.stagesCount,
    waterSyncDigest: typeof record.waterSyncDigest === 'string' ? record.waterSyncDigest : null,
    projection360:
      projection && typeof projection.filled === 'number' && typeof projection.capacity === 'number'
        ? {
            filled: projection.filled,
            capacity: projection.capacity,
            roundTripStatus: typeof roundTrip?.status === 'string' ? roundTrip.status : 'UNKNOWN',
          }
        : null,
  };
}

/**
 * Parses `/v1/house/async` into a normalized snapshot without ever promoting
 * offline, rejected, or missing subsystems above `UNKNOWN`.
 */
export function parseHouseAsyncSnapshot(payload: unknown): HouseAsyncSnapshot | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return null;
  }
  const record = payload as Record<string, unknown>;
  if (typeof record.status !== 'string') {
    return null;
  }
  if (record.mode !== 'WHOLE_HOUSE_ASYNC_CONCURRENT_SWEEP' && !Array.isArray(record.tasks)) {
    return null;
  }

  const presence = (record.presence ?? {}) as Record<string, unknown>;
  const singleBody = (record.singleBody ?? {}) as Record<string, unknown>;
  const eteHouse = (record.eteHouse ?? {}) as Record<string, unknown>;
  const sanctuaryRuntime = (eteHouse.sanctuaryRuntime ?? {}) as Record<string, unknown>;
  const okun = (record.okun ?? {}) as Record<string, unknown>;
  const organ = (record.organ ?? {}) as Record<string, unknown>;
  const tasksRaw = Array.isArray(record.tasks) ? record.tasks : [];

  const tasks: HouseAsyncTaskSummary[] = tasksRaw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      id: typeof item.id === 'string' ? item.id : 'unknown',
      settled: item.settled === 'rejected' ? 'rejected' : 'fulfilled',
      status: typeof item.status === 'string' ? item.status : 'UNKNOWN',
      elapsedMs: typeof item.elapsedMs === 'number' ? item.elapsedMs : null,
      detail: typeof item.detail === 'string' ? item.detail : '',
    }));

  const status =
    record.status === 'VERIFIED' || record.status === 'DIVERGENT' ? record.status : 'UNKNOWN';

  return {
    status,
    mode: typeof record.mode === 'string' ? record.mode : 'WHOLE_HOUSE_ASYNC_CONCURRENT_SWEEP',
    concurrentTasks:
      typeof record.concurrentTasks === 'number' ? record.concurrentTasks : tasks.length,
    wallClockMs: typeof record.wallClockMs === 'number' ? record.wallClockMs : null,
    asyncDigest: typeof record.asyncDigest === 'string' ? record.asyncDigest : null,
    organId: typeof organ.id === 'string' ? organ.id : null,
    organFrequencyHz: typeof organ.frequencyHz === 'number' ? organ.frequencyHz : null,
    activePortsCount: typeof presence.activePortsCount === 'number' ? presence.activePortsCount : 0,
    totalPorts: typeof presence.totalPorts === 'number' ? presence.totalPorts : 0,
    bodyStatus: toHouseVerdict(singleBody.status),
    bodyDigest: typeof singleBody.bodyDigest === 'string' ? singleBody.bodyDigest : null,
    waterSync: parseWaterSyncSummary(record.waterSync),
    eteStatus: toHouseVerdict(eteHouse.status),
    sanctuaryEnforcement:
      typeof sanctuaryRuntime.enforcement === 'string' ? sanctuaryRuntime.enforcement : null,
    okunStatus: toHouseVerdict(okun.status),
    tasks,
    ledgerMutation: record.ledgerMutation === true,
    execution: typeof record.execution === 'string' ? record.execution : 'NOT_EXECUTED',
    observedAt: typeof record.observedAt === 'string' ? record.observedAt : null,
  };
}

export async function fetchHouseAsyncSnapshot(
  options: { signal?: AbortSignal; intent?: string; organ?: string } = {},
): Promise<HouseAsyncSnapshot | null> {
  const params = new URLSearchParams();
  if (options.organ?.trim()) params.set('organ', options.organ.trim());
  if (options.intent?.trim()) params.set('intent', options.intent.trim());
  const qs = params.toString();
  const payload = await fetchProbeJson(apiUrl(`/v1/house/async${qs ? `?${qs}` : ''}`), {
    init: options.signal ? { signal: options.signal } : undefined,
    formatHttpError: (status) => `House async sweep unavailable (${status})`,
  });
  return parseHouseAsyncSnapshot(payload);
}

/**
 * Subscribes a House surface to `/v1/stream` and fires `onRefresh` only on
 * live state-changing stream events (`EXECUTE_CYCLE`, `PRESENCE_ACTION`, `REALITY_INTENT`).
 */
export function subscribeHouseStream(handlers: {
  onRefresh?: (frame: ParsedHouseStreamEvent) => void;
  onOpen?: () => void;
  onError?: () => void;
  path?: string;
}): () => void {
  const EventSourceCtor =
    typeof window !== 'undefined' && typeof window.EventSource === 'function'
      ? window.EventSource
      : typeof EventSource === 'function'
        ? EventSource
        : null;
  if (!EventSourceCtor) {
    handlers.onError?.();
    return () => {};
  }

  const source = new EventSourceCtor(apiUrl(handlers.path ?? '/v1/stream'));
  if (handlers.onOpen) {
    source.onopen = () => handlers.onOpen?.();
  }
  if (handlers.onError) {
    source.onerror = () => handlers.onError?.();
  }
  source.onmessage = (evt) => {
    const frame = summarizeHouseStreamEvent(evt.data);
    if (frame?.liveRefreshWorthy) {
      handlers.onRefresh?.(frame);
    }
  };
  return () => {
    source.close();
  };
}

export function useHouseAsyncSnapshot(
  options: {
    enabled?: boolean;
    autoFetch?: boolean;
    autoStream?: boolean;
    organ?: string;
    intent?: string;
  } = {},
) {
  const { enabled = true, autoFetch = false, autoStream = false, organ, intent } = options;
  const [snapshot, setSnapshot] = useState<HouseAsyncSnapshot | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);
  const seqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    const seq = ++seqRef.current;
    abortRef.current?.abort();
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    abortRef.current = controller;
    setRefreshing(true);
    setError(null);
    try {
      const next = await fetchHouseAsyncSnapshot({
        signal: controller?.signal,
        organ,
        intent,
      });
      if (!mountedRef.current || seqRef.current !== seq) return null;
      if (!next) {
        setSnapshot(null);
        setError('House async sweep returned incomplete telemetry.');
        return null;
      }
      setSnapshot(next);
      return next;
    } catch (cause) {
      if (isAbortError(cause) || !mountedRef.current || seqRef.current !== seq) {
        return null;
      }
      setSnapshot(null);
      setError(cause instanceof Error ? cause.message : 'House async sweep unavailable');
      return null;
    } finally {
      if (mountedRef.current && seqRef.current === seq) {
        setRefreshing(false);
      }
    }
  }, [organ, intent]);

  useEffect(() => {
    mountedRef.current = true;
    if (enabled && autoFetch) {
      void refresh();
    }
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
    };
  }, [enabled, autoFetch, refresh]);

  useEffect(() => {
    if (!enabled || !autoStream) return;
    return subscribeHouseStream({
      onRefresh: () => {
        void refresh();
      },
    });
  }, [enabled, autoStream, refresh]);

  return { snapshot, refreshing, error, refresh };
}
