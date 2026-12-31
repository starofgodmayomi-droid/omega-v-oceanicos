import React, { useEffect, useRef, useState } from 'react';
import { useModalFocusTrap } from './useModalFocusTrap';

export interface BelvilleArtifactView {
  id: string;
  slug: 'foiled-329' | 'sub-bed-meteorite' | 'desk-collectible-card';
  name: string;
  locationNote: string;
  inspected: boolean;
  decrypted: boolean;
  stabilityImpact: number;
  payload: Record<string, any>;
}

interface BelvilleInventoryModalProps {
  artifact: BelvilleArtifactView;
  onClose: () => void;
  onDecryptCard: () => Promise<void>;
}

export function BelvilleInventoryModal({
  artifact,
  onClose,
  onDecryptCard,
}: BelvilleInventoryModalProps) {
  const [pageIdx, setPageIdx] = useState(0);
  const [sweepMhz, setSweepMhz] = useState(1536);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useModalFocusTrap(dialogRef, onClose);

  useEffect(() => {
    if (artifact.slug !== 'sub-bed-meteorite' || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let angle = 0;

    const renderFrame = () => {
      angle += 0.025;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      ctx.fillStyle = '#040a0e';
      ctx.fillRect(0, 0, w, h);

      // Subtle wireframe background grid
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.14)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < w; gx += 24) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 0; gy < h; gy += 24) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      // 3D wireframe octahedron projection of the sub-bed meteorite
      const cx = w * 0.28;
      const cy = h * 0.5;
      const radius = 52;
      const verts: [number, number, number][] = [
        [0, -1.1, 0],
        [1, 0.1, 0],
        [0, -0.1, 1],
        [-1, 0.2, 0],
        [0, 0, -1],
        [0, 1.15, 0],
      ];
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const projected = verts.map(([vx, vy, vz]) => {
        const rx = vx * cosA - vz * sinA;
        const rz = vx * sinA + vz * cosA;
        const scale = 1 / (2.4 - rz * 0.6);
        return [cx + rx * radius * scale * 2.1, cy + vy * radius * scale * 2.1] as const;
      });
      const edges = [
        [0, 1], [0, 2], [0, 3], [0, 4],
        [5, 1], [5, 2], [5, 3], [5, 4],
        [1, 2], [2, 3], [3, 4], [4, 1],
      ];
      ctx.strokeStyle = sweepMhz >= 1500 && sweepMhz <= 1580 ? '#ef4444' : '#2dd4bf';
      ctx.lineWidth = 1.6;
      for (const [a, b] of edges) {
        ctx.beginPath();
        ctx.moveTo(projected[a][0], projected[a][1]);
        ctx.lineTo(projected[b][0], projected[b][1]);
        ctx.stroke();
      }

      // Spectral distribution graph on right half
      const bands: Array<{ freqMhz: number; amplitude: number; label: string }> =
        artifact.payload?.spectrumBands ?? [];
      const chartX = w * 0.54;
      const chartW = w * 0.42;
      const baseY = h - 28;
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px monospace';
      ctx.fillText(`SWEEP: ${sweepMhz} MHz`, chartX, 18);

      bands.forEach((band, idx) => {
        const bx = chartX + idx * (chartW / Math.max(1, bands.length));
        const bh = band.amplitude * (h - 68);
        const isLocked = Math.abs(band.freqMhz - sweepMhz) <= 220;
        ctx.fillStyle = band.freqMhz === 1536 ? '#ef4444' : isLocked ? '#fde047' : '#14b8a6';
        ctx.fillRect(bx, baseY - bh, 18, bh);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(String(band.freqMhz), bx - 2, baseY + 12);
      });

      if (typeof window.requestAnimationFrame === 'function') {
        animId = window.requestAnimationFrame(renderFrame);
      }
    };

    renderFrame();
    return () => {
      if (animId) window.cancelAnimationFrame(animId);
    };
  }, [artifact, sweepMhz]);

  const pages: Array<{ pageNumber: number; title: string; kicker: string; body: string }> =
    artifact.payload?.pages ?? [];
  const currentPage = pages[pageIdx];

  return (
    <div
      ref={dialogRef}
      className="belville-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={artifact.name}
      tabIndex={-1}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="belville-modal">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <div>
            <h3 style={{ margin: 0, color: '#5eead4', fontSize: 15 }}>{artifact.name}</h3>
            <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>{artifact.locationNote}</div>
          </div>
          <button type="button" className="belville-btn" onClick={onClose}>
            Close Artifact
          </button>
        </div>

        {artifact.slug === 'foiled-329' && currentPage && (
          <div style={{ border: '1px solid rgba(251, 191, 36, 0.45)', borderRadius: 6, padding: 14, background: '#0e1720' }}>
            <div style={{ fontSize: 10, color: '#fbbf24', letterSpacing: '0.08em' }}>{currentPage.kicker}</div>
            <h4 style={{ margin: '6px 0 8px', color: '#fef3c7', fontSize: 14 }}>{currentPage.title}</h4>
            <p style={{ margin: 0, fontSize: 12, lineHeight: 1.6, color: '#e2e8f0' }}>{currentPage.body}</p>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 }}>
              <button
                type="button"
                className="belville-btn"
                disabled={pageIdx === 0}
                onClick={() => setPageIdx((i) => Math.max(0, i - 1))}
              >
                Prev Page
              </button>
              <span style={{ fontSize: 11, color: '#cbd5e1' }}>
                Issue 329 · Page {pageIdx + 1} of {pages.length}
              </span>
              <button
                type="button"
                className="belville-btn"
                disabled={pageIdx >= pages.length - 1}
                onClick={() => setPageIdx((i) => Math.min(pages.length - 1, i + 1))}
              >
                Next Page
              </button>
            </div>
          </div>
        )}

        {artifact.slug === 'sub-bed-meteorite' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <canvas
              ref={canvasRef}
              width={660}
              height={220}
              aria-label="Sub-Bed Meteorite 3D Spectral Analyzer"
              style={{ width: '100%', height: 220, borderRadius: 6, border: '1px solid rgba(45, 212, 191, 0.4)' }}
            />
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 11 }}>
              <label htmlFor="meteorite-sweep-range">RF Analyzer Sweep (432–3072 MHz):</label>
              <input
                id="meteorite-sweep-range"
                type="range"
                min={432}
                max={3072}
                step={24}
                value={sweepMhz}
                onChange={(e) => setSweepMhz(Number(e.target.value))}
              />
              <span style={{ color: sweepMhz >= 1500 && sweepMhz <= 1580 ? '#fca5a5' : '#5eead4' }}>
                {sweepMhz} MHz {sweepMhz >= 1500 && sweepMhz <= 1580 ? '· SIM_CLOCK ANOMALY DETECTED' : ''}
              </span>
            </div>
            <div style={{ fontSize: 11, color: '#cbd5e1', lineHeight: 1.5 }}>
              <div>Composition: {String(artifact.payload?.composition)}</div>
              <div>ELF Resonance: {String(artifact.payload?.elfResonanceHz)} Hz | Peak: {String(artifact.payload?.dominantPeakGhz)} GHz</div>
              <div style={{ color: '#fcd34d', marginTop: 4 }}>{String(artifact.payload?.note)}</div>
            </div>
          </div>
        )}

        {artifact.slug === 'desk-collectible-card' && (
          <div style={{ border: '1px solid rgba(45, 212, 191, 0.45)', borderRadius: 6, padding: 14, background: '#0b141c' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#5eead4' }}>
              <span>{String(artifact.payload?.series)}</span>
              <span>{String(artifact.payload?.serial)}</span>
            </div>
            <div
              style={{
                marginTop: 10,
                padding: '10px 12px',
                background: '#020617',
                border: '1px dashed rgba(248, 113, 113, 0.5)',
                borderRadius: 4,
                fontSize: 11,
                color: '#fca5a5',
              }}
            >
              CIPHER_HEX: {String(artifact.payload?.cipherHex)}
            </div>
            {!artifact.decrypted ? (
              <div style={{ marginTop: 12 }}>
                <div style={{ fontSize: 11, color: '#cbd5e1', marginBottom: 8 }}>
                  Hint: {String(artifact.payload?.hint)}
                </div>
                <button type="button" className="belville-btn" onClick={() => void onDecryptCard()}>
                  Run Hardware Decrypt (#006)
                </button>
              </div>
            ) : (
              <div
                style={{
                  marginTop: 12,
                  padding: 10,
                  background: 'rgba(13, 148, 136, 0.16)',
                  border: '1px solid #2dd4bf',
                  borderRadius: 5,
                  fontSize: 11,
                  color: '#99f6e4',
                  lineHeight: 1.6,
                }}
              >
                <div>BUILD TAG: {String(artifact.payload?.decryptedMetadata?.buildTag)}</div>
                <div>
                  EXCEPTION AGENTS:{' '}
                  {Array.isArray(artifact.payload?.decryptedMetadata?.exceptionAgents)
                    ? artifact.payload.decryptedMetadata.exceptionAgents.join(' | ')
                    : ''}
                </div>
                <div>INVARIANT: {String(artifact.payload?.decryptedMetadata?.spawnInvariant)}</div>
                <div style={{ color: '#fde68a', marginTop: 4 }}>
                  NOTE: {String(artifact.payload?.decryptedMetadata?.garageNote)}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
