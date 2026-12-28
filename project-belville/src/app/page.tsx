'use client';

import Image from 'next/image';
import React, { useEffect, useRef, useState } from 'react';
import type {
  ArtifactRecord,
  ClueRecord,
  ConnectionRecord,
  SimulationMeta,
  TelemetryEventRecord,
} from '@/lib/belvilleDb';
import { ConspiracyBoard } from '@/components/ConspiracyBoard';
import { ArtifactModal } from '@/components/ArtifactModal';
import { BelvilleSoundEngine } from '@/components/belvilleSound';

type BoardResponse = {
  simulated: true;
  simulation: SimulationMeta;
  clues: ClueRecord[];
  connections: ConnectionRecord[];
  artifacts: ArtifactRecord[];
};

type WaterSyncTelemetry = {
  status: string;
  organs?: Array<{ id: string; status: string }>;
  water?: { stagesCount?: number; law?: string };
  projection360?: {
    notation?: string;
    filled?: number;
    capacity?: number;
    roundTrip?: { status?: string; lossless?: boolean };
    compressionDigest?: string | null;
  };
  waterSyncDigest?: string;
};

type StreamState = 'connecting' | 'live' | 'reconnecting' | 'offline';

const WEB_URL = process.env.NEXT_PUBLIC_WEB_URL || 'http://127.0.0.1:3000';
const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:5000';

export default function Home() {
  const [board, setBoard] = useState<BoardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [streamState, setStreamState] = useState<StreamState>('connecting');
  const [telemetry, setTelemetry] = useState<TelemetryEventRecord[]>([]);
  const [wireframe, setWireframe] = useState(false);
  const [activeArtifact, setActiveArtifact] = useState<ArtifactRecord | null>(null);
  const [muted, setMuted] = useState(true);
  const [audioSupported, setAudioSupported] = useState(false);
  const [waterSync, setWaterSync] = useState<WaterSyncTelemetry | null>(null);
  const soundRef = useRef<BelvilleSoundEngine | null>(null);
  const seenIds = useRef<Set<string>>(new Set());

  const fetchBelvilleWaterSync = async (signal?: AbortSignal): Promise<WaterSyncTelemetry> => {
    try {
      const res = await fetch('/api/water-sync', { cache: 'no-store', signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as WaterSyncTelemetry;
    } catch {
      return { status: 'UNKNOWN', organs: [], water: { stagesCount: 0 } };
    }
  };

  const refreshWaterSync = async () => {
    setWaterSync(await fetchBelvilleWaterSync());
  };

  useEffect(() => {
    let active = true;
    const syncOnce = async () => {
      const next = await fetchBelvilleWaterSync();
      if (active) setWaterSync(next);
    };
    void syncOnce();
    const interval = setInterval(() => void syncOnce(), 15_000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    soundRef.current = new BelvilleSoundEngine();
    setAudioSupported(soundRef.current.isSupported());
    return () => {
      soundRef.current?.dispose();
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/board')
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return (await res.json()) as BoardResponse;
      })
      .then((data) => {
        if (active) {
          setBoard(data);
          setError(null);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load /api/board');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    let source: EventSource | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let backoffMs = 1500;

    const connect = () => {
      if (!active || typeof window === 'undefined' || typeof EventSource === 'undefined') {
        setStreamState('offline');
        return;
      }
      source = new EventSource('/api/telemetry');
      source.onopen = () => {
        if (!active) return;
        backoffMs = 1500;
        setStreamState('live');
      };

      const onTelemetry = (e: MessageEvent) => {
        if (!active) return;
        try {
          const evt = JSON.parse(e.data) as TelemetryEventRecord;
          if (!evt?.id || seenIds.current.has(evt.id)) return;
          seenIds.current.add(evt.id);
          setTelemetry((prev) => [evt, ...prev].slice(0, 24));
        } catch {
          // Ignore malformed event chunks
        }
      };

      source.addEventListener('pathfinding_anomaly', onTelemetry);
      source.addEventListener('boundary_reset', onTelemetry);
      source.addEventListener('frequency_tick', onTelemetry);
      source.onmessage = onTelemetry;

      source.onerror = () => {
        source?.close();
        if (!active) return;
        setStreamState('reconnecting');
        retryTimer = setTimeout(connect, backoffMs);
        backoffMs = Math.min(12000, backoffMs * 2);
      };
    };

    connect();
    return () => {
      active = false;
      source?.close();
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, []);

  const handlePersistClue = async (
    id: string,
    patch: { x?: number; y?: number; decrypted?: boolean }
  ) => {
    if (!board) return;
    const previous = board;
    setBoard((prev) =>
      prev
        ? {
            ...prev,
            clues: prev.clues.map((c) => (c.id === id ? { ...c, ...patch } : c)),
          }
        : prev
    );

    try {
      const res = await fetch(`/api/board/clues/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const updated = (await res.json()) as {
        clue: ClueRecord;
        simulation: SimulationMeta;
      };
      setBoard((prev) =>
        prev
          ? {
              ...prev,
              simulation: updated.simulation,
              clues: prev.clues.map((c) => (c.id === updated.clue.id ? updated.clue : c)),
            }
          : prev
      );
      if (patch.decrypted) {
        soundRef.current?.playBlip(528, 0.1);
      }
      setError(null);
    } catch (err) {
      setBoard(previous);
      setError(err instanceof Error ? err.message : 'Rollback: failed to persist clue');
    }
  };

  return (
    <div
      className={`min-h-screen px-5 py-6 font-mono motion-reduce:transition-none ${
        wireframe
          ? 'bg-[#030e14] text-cyan-100 [background-image:linear-gradient(rgba(6,182,212,0.12)_1px,transparent_1px),linear-gradient(90deg,rgba(6,182,212,0.12)_1px,transparent_1px)] [background-size:28px_28px]'
          : 'bg-[#05090e] text-[#d7f5e8]'
      }`}
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-5">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-cyan-500/40 bg-[#081218] p-4">
          <div className="flex items-center gap-4">
            <Image
              src="/belville-character-reference.png"
              alt="Glober Hydro-Simulant visual architecture reference"
              width={96}
              height={56}
              className="h-14 w-24 rounded border border-red-500/50 object-cover"
            />
            <div>
              <div className="text-[10px] tracking-widest text-amber-300">
                SIMULATED: TRUE · NOT AN OFFICIAL GTA PRODUCT · SOUTH LEONARD FICTIONAL INTERFACE
              </div>
              <h1 className="text-lg font-bold text-cyan-300">
                PROJECT BELVILLE: CONSPIRACY &amp; FLUID TELEMETRY (NEXT.JS + SQLITE)
              </h1>
              <div className="text-[11px] text-slate-400">
                SSE: {streamState.toUpperCase()} · Stability {board?.simulation.stability ?? '--'}% · Awakening{' '}
                {board?.simulation.awakening ?? '--'}%
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setWireframe((w) => !w)}
              className={`rounded border px-2.5 py-1.5 ${
                wireframe
                  ? 'border-cyan-400 bg-cyan-950 text-cyan-200'
                  : 'border-slate-600 bg-slate-900 text-slate-200'
              }`}
            >
              {wireframe ? 'Wireframe: ON' : 'Wireframe: OFF'}
            </button>
            <button
              type="button"
              onClick={() => {
                const next = soundRef.current?.toggleMute() ?? true;
                setMuted(next);
              }}
              className="rounded border border-slate-600 bg-slate-900 px-2.5 py-1.5 text-slate-200"
            >
              {muted || !audioSupported ? 'Audio: MUTED' : 'Audio: ON'}
            </button>
            <a
              href={`${WEB_URL}/?terminal=belville`}
              className="rounded border border-cyan-500/50 bg-cyan-950/60 px-2.5 py-1.5 text-cyan-200 hover:bg-cyan-900"
            >
              Vibe Belville (:3000)
            </a>
            <a
              href={`${API_URL}/v1/continuum/audit`}
              className="rounded border border-slate-600 bg-slate-900 px-2.5 py-1.5 text-slate-200 hover:bg-slate-800"
            >
              Continuum (:5000)
            </a>
          </div>
        </header>

        {loading && (
          <div role="status" className="rounded border border-slate-700 bg-slate-900 p-4 text-xs">
            Loading persisted SQLite Belville board…
          </div>
        )}
        {error && (
          <div role="alert" className="rounded border border-red-500/60 bg-red-950/40 p-3 text-xs text-red-200">
            {error}
          </div>
        )}

        {board && (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
            <ConspiracyBoard
              clues={board.clues}
              connections={board.connections}
              wireframe={wireframe}
              onPersistClue={handlePersistClue}
            />

            <aside className="flex flex-col gap-4">
              <div className="rounded-lg border border-cyan-500/40 bg-[#081218] p-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs font-bold tracking-wider text-cyan-300">
                    ΔVRØ HOUSE · BRAIN · MIND · SOUL · WATER
                  </h2>
                  <button
                    type="button"
                    onClick={() => void refreshWaterSync()}
                    className="rounded border border-cyan-500/50 bg-cyan-950/60 px-2 py-0.5 text-[10px] text-cyan-200 hover:bg-cyan-900"
                  >
                    Refresh Sync
                  </button>
                </div>
                <div className="mt-2 space-y-1 text-[11px] text-slate-300">
                  <div>
                    Status:{' '}
                    <strong className={waterSync?.status === 'VERIFIED' ? 'text-emerald-300' : 'text-amber-300'}>
                      {waterSync?.status ?? 'UNKNOWN'}
                    </strong>{' '}
                    · {waterSync?.water?.stagesCount ?? 0}-stage Formless Flow
                  </div>
                  {Array.isArray(waterSync?.organs) && waterSync.organs.length > 0 && (
                    <div className="text-[10px] text-slate-400">
                      {waterSync.organs.map((o) => `${o.id.toUpperCase()}=${o.status}`).join(' · ')}
                    </div>
                  )}
                  {waterSync?.projection360 && typeof waterSync.projection360.filled === 'number' && (
                    <div className="text-[10px] text-slate-400">
                      360° 4⁴: {waterSync.projection360.filled}/{waterSync.projection360.capacity ?? 256} · reverse{' '}
                      {waterSync.projection360.roundTrip?.status ?? 'UNKNOWN'}
                    </div>
                  )}
                  {waterSync?.waterSyncDigest && (
                    <div className="text-[10px] text-cyan-400/80">
                      Digest: {waterSync.waterSyncDigest.slice(0, 14)}… (read-only)
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-lg border border-cyan-500/30 bg-[#081218] p-4">
                <h2 className="text-xs font-bold tracking-wider text-cyan-300">SIMULATED ARTIFACTS</h2>
                <div className="mt-2.5 flex flex-col gap-2">
                  {board.artifacts.map((art) => (
                    <button
                      key={art.id}
                      type="button"
                      onClick={() => setActiveArtifact(art)}
                      className="flex items-center justify-between rounded border border-slate-700 bg-slate-900/90 px-3 py-2 text-left text-xs hover:border-cyan-400"
                    >
                      <span>{art.title}</span>
                      <span className="text-[10px] text-cyan-300">{art.type}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-cyan-500/30 bg-[#081218] p-4">
                <h2 className="text-xs font-bold tracking-wider text-cyan-300">
                  SSE TELEMETRY ({telemetry.length})
                </h2>
                {telemetry.length === 0 ? (
                  <p className="mt-2 text-[11px] text-slate-400">
                    Waiting for simulated telemetry tick ({streamState})…
                  </p>
                ) : (
                  <div className="mt-2 max-h-[290px] space-y-2 overflow-y-auto">
                    {telemetry.map((evt) => (
                      <div
                        key={evt.id}
                        className="rounded border-l-2 border-cyan-400 bg-slate-900/80 px-2.5 py-1.5 text-[11px]"
                      >
                        <div className="text-[10px] text-slate-400">
                          {evt.eventType} · {evt.severity}
                        </div>
                        <div className="text-slate-200">{evt.message}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </aside>
          </div>
        )}
      </div>

      {activeArtifact && (
        <ArtifactModal
          artifact={activeArtifact}
          muted={muted}
          audioSupported={audioSupported}
          onClose={() => setActiveArtifact(null)}
          onPlayTone={(freq) => {
            soundRef.current?.playBlip(freq, 0.12);
          }}
        />
      )}
    </div>
  );
}
