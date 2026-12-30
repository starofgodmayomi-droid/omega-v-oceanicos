'use client';

import React, { useRef, useState } from 'react';
import type { ClueRecord, ConnectionRecord } from '@/lib/belvilleDb';

interface ConspiracyBoardProps {
  clues: ClueRecord[];
  connections: ConnectionRecord[];
  wireframe: boolean;
  onPersistClue: (id: string, patch: { x?: number; y?: number; decrypted?: boolean }) => Promise<void>;
}

const CARD_HALF_W = 118;
const PIN_OFFSET_Y = 14;

export function ConspiracyBoard({
  clues,
  connections,
  wireframe,
  onPersistClue,
}: ConspiracyBoardProps) {
  const boardRef = useRef<HTMLDivElement | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [draftPos, setDraftPos] = useState<Record<string, { x: number; y: number }>>({});
  const dragDelta = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const coordsOf = (clue: ClueRecord) => draftPos[clue.id] ?? { x: clue.x, y: clue.y };

  const handlePointerDown = (clue: ClueRecord, e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect) return;
    const current = coordsOf(clue);
    dragDelta.current = {
      dx: e.clientX - rect.left - current.x,
      dy: e.clientY - rect.top - current.y,
    };
    setDraggingId(clue.id);
    setSelectedId(clue.id);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (clue: ClueRecord, e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingId !== clue.id || !boardRef.current) return;
    const rect = boardRef.current.getBoundingClientRect();
    const x = Math.max(12, Math.min(820, Math.round(e.clientX - rect.left - dragDelta.current.dx)));
    const y = Math.max(12, Math.min(420, Math.round(e.clientY - rect.top - dragDelta.current.dy)));
    setDraftPos((prev) => ({ ...prev, [clue.id]: { x, y } }));
  };

  const handlePointerUp = async (clue: ClueRecord, e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingId !== clue.id) return;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    setDraggingId(null);
    const pos = draftPos[clue.id];
    setDraftPos((prev) => {
      const next = { ...prev };
      delete next[clue.id];
      return next;
    });
    if (pos) {
      await onPersistClue(clue.id, { x: pos.x, y: pos.y });
    }
  };

  const handleKeyMove = async (clue: ClueRecord, e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 24 : 12;
    let dx = 0;
    let dy = 0;
    if (e.key === 'ArrowLeft') dx = -step;
    else if (e.key === 'ArrowRight') dx = step;
    else if (e.key === 'ArrowUp') dy = -step;
    else if (e.key === 'ArrowDown') dy = step;
    else return;

    e.preventDefault();
    const nextX = Math.max(12, Math.min(820, clue.x + dx));
    const nextY = Math.max(12, Math.min(420, clue.y + dy));
    await onPersistClue(clue.id, { x: nextX, y: nextY });
  };

  const clueMap = new Map(clues.map((c) => [c.id, c]));
  const selectedClue = selectedId ? clueMap.get(selectedId) ?? null : null;

  return (
    <section aria-label="Interactive Conspiracy Board" className="flex flex-col gap-3">
      <div
        ref={boardRef}
        className={`relative min-h-[500px] overflow-auto rounded-lg border-2 select-none ${
          wireframe
            ? 'border-cyan-400 bg-[#041118]'
            : 'border-amber-700/60 bg-[radial-gradient(rgba(217,155,86,0.14)_1px,transparent_1px),linear-gradient(145deg,#241912,#140f0c)] bg-[length:16px_16px,100%_100%]'
        }`}
      >
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox="0 0 1000 500"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {connections.map((edge) => {
            const from = clueMap.get(edge.sourceClueId);
            const to = clueMap.get(edge.targetClueId);
            if (!from || !to) return null;
            const p1 = coordsOf(from);
            const p2 = coordsOf(to);
            const x1 = p1.x + CARD_HALF_W;
            const y1 = p1.y + PIN_OFFSET_Y;
            const x2 = p2.x + CARD_HALF_W;
            const y2 = p2.y + PIN_OFFSET_Y;
            const cx = (x1 + x2) / 2;
            const cy = Math.max(y1, y2) + 34;
            const stroke = edge.edgeKind === 'FLOW' ? '#06b6d4' : '#dc2626';
            return (
              <g key={edge.id}>
                <path
                  d={`M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`}
                  fill="none"
                  stroke={stroke}
                  strokeWidth="2.2"
                  strokeDasharray={edge.edgeKind === 'FLOW' ? '6 3' : undefined}
                />
                {edge.label && (
                  <text
                    x={cx}
                    y={(y1 + y2) / 2 + 16}
                    fontSize="9"
                    textAnchor="middle"
                    fill={edge.edgeKind === 'FLOW' ? '#67e8f9' : '#fca5a5'}
                  >
                    {edge.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {clues.map((clue) => {
          const pos = coordsOf(clue);
          return (
            <div
              key={clue.id}
              tabIndex={0}
              role="group"
              aria-label={`Clue ${clue.title} (use arrow keys or drag to reposition)`}
              onClick={() => setSelectedId(clue.id)}
              onKeyDown={(e) => void handleKeyMove(clue, e)}
              onPointerDown={(e) => handlePointerDown(clue, e)}
              onPointerMove={(e) => handlePointerMove(clue, e)}
              onPointerUp={(e) => void handlePointerUp(clue, e)}
              style={{ left: pos.x, top: pos.y }}
              className={`absolute z-10 w-[236px] cursor-grab rounded border p-3 text-xs shadow-xl focus:ring-2 focus:ring-cyan-400 focus:outline-none active:cursor-grabbing ${
                clue.decrypted
                  ? 'border-cyan-400 bg-[#091c22]'
                  : 'border-amber-500/50 bg-[#151b22]'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-red-600" aria-hidden="true" />
                  {clue.category}
                </span>
                <span>
                  ({pos.x}, {pos.y})
                </span>
              </div>
              <div className="mt-1.5 font-bold text-amber-200">{clue.title}</div>
              <p className="mt-1 text-[11px] leading-snug text-slate-300">{clue.summary}</p>
              <div
                className={`mt-2 rounded border px-2 py-1 text-[10px] ${
                  clue.decrypted
                    ? 'border-cyan-500/60 bg-cyan-950/30 text-cyan-200'
                    : 'border-red-500/40 border-dashed bg-slate-950/70 text-red-300'
                }`}
              >
                {clue.decrypted ? clue.decryptedMsg : `CIPHER: ${clue.cipherText}`}
              </div>
              {!clue.decrypted && (
                <button
                  type="button"
                  onClick={() => void onPersistClue(clue.id, { decrypted: true })}
                  className="mt-2 rounded border border-cyan-500/50 bg-cyan-950/50 px-2.5 py-1 text-[11px] text-cyan-200 hover:bg-cyan-900"
                >
                  Decrypt Note
                </button>
              )}
            </div>
          );
        })}
      </div>

      {selectedClue && (
        <div
          className="rounded border border-slate-700 bg-slate-900/90 px-3 py-2 text-[11px] text-slate-300"
          aria-live="polite"
        >
          Selected Node: <strong className="text-cyan-300">{selectedClue.title}</strong> · Connections:{' '}
          {connections
            .filter((e) => e.sourceClueId === selectedClue.id || e.targetClueId === selectedClue.id)
            .map((e) => `${e.edgeKind}${e.label ? `(${e.label})` : ''}`)
            .join(', ') || 'none'}
        </div>
      )}
    </section>
  );
}
