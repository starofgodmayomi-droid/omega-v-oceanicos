'use client';

import React, { useEffect, useRef, useState } from 'react';
import type { ArtifactRecord } from '@/lib/belvilleDb';

interface ArtifactModalProps {
  artifact: ArtifactRecord;
  muted: boolean;
  audioSupported: boolean;
  onClose: () => void;
  onPlayTone: (freqHz: number) => void;
}

export function ArtifactModal({
  artifact,
  muted,
  audioSupported,
  onClose,
  onPlayTone,
}: ArtifactModalProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const [pageIdx, setPageIdx] = useState(0);
  const [tunerHz, setTunerHz] = useState(Number(artifact.payload.defaultHz ?? 6));

  useEffect(() => {
    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const pages = Array.isArray(artifact.payload.pages)
    ? (artifact.payload.pages as Array<{ title: string; body: string }>)
    : [];
  const bands = Array.isArray(artifact.payload.bands)
    ? (artifact.payload.bands as Array<{ band: string; value: number }>)
    : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={artifact.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-cyan-400 bg-[#071117] p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-3">
          <div>
            <span className="rounded border border-amber-500/40 bg-amber-950/40 px-2 py-0.5 text-[10px] text-amber-200">
              SIMULATED ARTIFACT · {artifact.type}
            </span>
            <h2 className="mt-1.5 text-lg font-bold text-cyan-300">{artifact.title}</h2>
            <p className="text-xs text-slate-400">{artifact.description}</p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            className="rounded border border-slate-600 bg-slate-900 px-3 py-1 text-xs text-slate-200 hover:bg-slate-800"
          >
            Close (Esc)
          </button>
        </div>

        <div className="mt-4">
          {artifact.type === 'ZINE' && pages[pageIdx] && (
            <div className="rounded border border-amber-500/40 bg-[#0d1620] p-4">
              <h3 className="text-sm font-bold text-amber-200">{pages[pageIdx].title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-200">{pages[pageIdx].body}</p>
              <div className="mt-4 flex items-center justify-between text-xs">
                <button
                  type="button"
                  disabled={pageIdx === 0}
                  onClick={() => setPageIdx((i) => Math.max(0, i - 1))}
                  className="rounded border border-slate-600 px-2.5 py-1 disabled:opacity-40"
                >
                  Prev Page
                </button>
                <span className="text-slate-400">
                  Page {pageIdx + 1} of {pages.length}
                </span>
                <button
                  type="button"
                  disabled={pageIdx >= pages.length - 1}
                  onClick={() => setPageIdx((i) => Math.min(pages.length - 1, i + 1))}
                  className="rounded border border-slate-600 px-2.5 py-1 disabled:opacity-40"
                >
                  Next Page
                </button>
              </div>
            </div>
          )}

          {artifact.type === 'SPECTRUM' && (
            <div className="rounded border border-cyan-500/40 bg-[#040c12] p-4">
              <div className="mb-3 flex justify-between text-xs text-cyan-300">
                <span>Simulated RF Spectral Distribution ({String(artifact.payload.unit ?? 'MHz')})</span>
                <span>{String(artifact.payload.status ?? 'SIMULATED')}</span>
              </div>
              <div className="space-y-2">
                {bands.map((b) => (
                  <div key={b.band} className="grid grid-cols-[90px_1fr_44px] items-center gap-2 text-xs">
                    <span className="text-slate-300">{b.band}</span>
                    <div className="h-3 overflow-hidden rounded bg-slate-900">
                      <div
                        className={`h-full ${b.value >= 90 ? 'bg-red-500' : 'bg-cyan-500'}`}
                        style={{ width: `${Math.min(100, b.value)}%` }}
                      />
                    </div>
                    <span className="text-right text-slate-400">{b.value}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {artifact.type === 'TUNER' && (
            <div className="rounded border border-cyan-500/40 bg-[#09131a] p-4">
              <label htmlFor="belville-elf-tuner" className="block text-xs font-bold text-cyan-300">
                Simulated ELF Carrier Tuner: {tunerHz} Hz
              </label>
              <input
                id="belville-elf-tuner"
                type="range"
                min={Number(artifact.payload.minHz ?? 1)}
                max={Number(artifact.payload.maxHz ?? 20)}
                step={1}
                value={tunerHz}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  setTunerHz(next);
                  onPlayTone(next * 110);
                }}
                className="mt-3 w-full accent-cyan-400"
              />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                <span>
                  Carrier Lock: {tunerHz === 6 ? '6 Hz RESONANCE MATCH (SIMULATED)' : `${tunerHz} Hz SCANNING`}
                </span>
                <button
                  type="button"
                  onClick={() => onPlayTone(tunerHz * 110)}
                  className="rounded border border-cyan-500/50 bg-cyan-950/50 px-3 py-1 text-cyan-200 hover:bg-cyan-900"
                >
                  {muted || !audioSupported ? 'Visual Pulse (Audio Muted/Off)' : 'Emit Sonar Tone'}
                </button>
              </div>
              <p className="mt-2 text-[11px] text-slate-400">{String(artifact.payload.note ?? '')}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
