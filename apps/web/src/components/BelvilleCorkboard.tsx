import React, { useRef, useState } from 'react';

export interface CorkboardClue {
  id: string;
  slug: string;
  title: string;
  quote: string;
  detail: string;
  category: string;
  posX: number;
  posY: number;
  pinned: boolean;
  decrypted: boolean;
  cipherText: string;
  decryptedNote: string;
  confidence: number;
}

export interface CorkboardEdge {
  id: string;
  fromClueId: string;
  toClueId: string;
  label: string;
  color: string;
}

interface BelvilleCorkboardProps {
  clues: CorkboardClue[];
  edges: CorkboardEdge[];
  onMoveClue: (id: string, posX: number, posY: number, pinned?: boolean) => void;
  onDecryptClue: (id: string) => void;
  onCreateEdge: (fromClueId: string, toClueId: string) => void;
}

const CARD_HALF_W = 122;
const CARD_PIN_OFFSET_Y = 14;

export function BelvilleCorkboard({
  clues,
  edges,
  onMoveClue,
  onDecryptClue,
  onCreateEdge,
}: BelvilleCorkboardProps) {
  const boardRef = useRef<HTMLDivElement | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [linkSourceId, setLinkSourceId] = useState<string | null>(null);
  const [draftPositions, setDraftPositions] = useState<Record<string, { x: number; y: number }>>({});
  const dragOffset = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });

  const getCoords = (clue: CorkboardClue) => {
    const draft = draftPositions[clue.id];
    return draft ?? { x: clue.posX, y: clue.posY };
  };

  const handlePointerDown = (clue: CorkboardClue, e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('button')) return;

    const boardRect = boardRef.current?.getBoundingClientRect();
    if (!boardRect) return;

    const current = getCoords(clue);
    dragOffset.current = {
      dx: e.clientX - boardRect.left - current.x,
      dy: e.clientY - boardRect.top - current.y,
    };
    setDraggingId(clue.id);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (clue: CorkboardClue, e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingId !== clue.id || !boardRef.current) return;
    const boardRect = boardRef.current.getBoundingClientRect();
    const nextX = Math.max(16, Math.min(920, Math.round(e.clientX - boardRect.left - dragOffset.current.dx)));
    const nextY = Math.max(16, Math.min(480, Math.round(e.clientY - boardRect.top - dragOffset.current.dy)));
    setDraftPositions((prev) => ({ ...prev, [clue.id]: { x: nextX, y: nextY } }));
  };

  const handlePointerUp = (clue: CorkboardClue, e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingId !== clue.id) return;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    const pos = draftPositions[clue.id];
    setDraggingId(null);
    if (pos) {
      onMoveClue(clue.id, pos.x, pos.y);
      setDraftPositions((prev) => {
        const copy = { ...prev };
        delete copy[clue.id];
        return copy;
      });
    }
  };

  const handleLinkClick = (clueId: string) => {
    if (!linkSourceId) {
      setLinkSourceId(clueId);
      return;
    }
    if (linkSourceId !== clueId) {
      onCreateEdge(linkSourceId, clueId);
    }
    setLinkSourceId(null);
  };

  const clueMap = new Map(clues.map((c) => [c.id, c]));

  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 8,
          fontSize: 11,
          color: '#cbd5e1',
        }}
      >
        <span>
          BELVILLE GARAGE WALL · DRAG NOTES TO REPOSITION ·{' '}
          {linkSourceId ? 'CLICK TARGET NOTE TO TIE RED YARN' : 'CLICK DECRYPT TO REVEAL MARGINALIA'}
        </span>
        {linkSourceId && (
          <button type="button" className="belville-btn belville-btn-danger" onClick={() => setLinkSourceId(null)}>
            Cancel Yarn Link
          </button>
        )}
      </div>

      <div
        ref={boardRef}
        className="belville-corkboard"
        role="region"
        aria-label="Simulation Conspiracy Corkboard"
      >
        <svg className="belville-yarn-svg" viewBox="0 0 1060 560" preserveAspectRatio="none" aria-hidden="true">
          {edges.map((edge) => {
            const fromClue = clueMap.get(edge.fromClueId);
            const toClue = clueMap.get(edge.toClueId);
            if (!fromClue || !toClue) return null;
            const fromPos = getCoords(fromClue);
            const toPos = getCoords(toClue);
            const x1 = fromPos.x + CARD_HALF_W;
            const y1 = fromPos.y + CARD_PIN_OFFSET_Y;
            const x2 = toPos.x + CARD_HALF_W;
            const y2 = toPos.y + CARD_PIN_OFFSET_Y;
            const cx = (x1 + x2) / 2;
            const cy = Math.max(y1, y2) + 36;
            return (
              <g key={edge.id}>
                <path
                  d={`M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`}
                  fill="none"
                  stroke={edge.color || '#dc2626'}
                  strokeWidth="2"
                  strokeDasharray={fromClue.decrypted && toClue.decrypted ? undefined : '5 3'}
                  opacity="0.85"
                />
                <text
                  x={cx}
                  y={(y1 + y2) / 2 + 16}
                  fill="#fca5a5"
                  fontSize="9"
                  textAnchor="middle"
                  style={{ letterSpacing: '0.08em' }}
                >
                  {edge.label}
                </text>
              </g>
            );
          })}
        </svg>

        {clues.map((clue) => {
          const pos = getCoords(clue);
          const isLinkingFrom = linkSourceId === clue.id;
          return (
            <div
              key={clue.id}
              data-testid={`clue-card-${clue.slug}`}
              className={`belville-note-card ${clue.decrypted ? 'is-decrypted' : ''}`}
              style={{
                left: pos.x,
                top: pos.y,
                borderColor: isLinkingFrom ? '#f43f5e' : undefined,
              }}
              onPointerDown={(e) => handlePointerDown(clue, e)}
              onPointerMove={(e) => handlePointerMove(clue, e)}
              onPointerUp={(e) => handlePointerUp(clue, e)}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 10 }}>
                <span>
                  <span className="belville-note-pin" aria-hidden="true" />
                  {clue.category} · {clue.confidence}%
                </span>
                <span>{clue.pinned ? 'PINNED' : 'LOOSE'}</span>
              </div>

              <div className="belville-note-quote belville-glitchable">"{clue.quote}"</div>
              <p className="belville-note-detail">{clue.detail}</p>

              <div className={`belville-note-cipher ${clue.decrypted ? 'is-clear' : ''}`}>
                {clue.decrypted ? `DECRYPTED: ${clue.decryptedNote}` : `CIPHER: ${clue.cipherText}`}
              </div>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {!clue.decrypted && (
                  <button
                    type="button"
                    className="belville-btn"
                    onClick={() => onDecryptClue(clue.id)}
                  >
                    Decrypt Note
                  </button>
                )}
                <button
                  type="button"
                  className="belville-btn"
                  onClick={() => onMoveClue(clue.id, pos.x, pos.y, !clue.pinned)}
                >
                  {clue.pinned ? 'Unpin' : 'Pin'}
                </button>
                <button
                  type="button"
                  className={`belville-btn ${isLinkingFrom ? 'belville-btn-danger' : ''}`}
                  onClick={() => handleLinkClick(clue.id)}
                >
                  {linkSourceId && linkSourceId !== clue.id ? 'Attach Here' : 'Tie Yarn'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
