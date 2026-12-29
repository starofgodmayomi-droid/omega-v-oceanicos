import { useMemo } from 'react';
import {
  davChecksum,
  type FrontierEvidenceState,
  type FrontierGenUITile,
  type FrontierLimbTelemetry,
  type FrontierWorkerNode,
} from '../lib/useOceanicosSyncAsync';

export function evidenceStateClass(state: FrontierEvidenceState): string {
  if (state === 'VERIFIED' || state === 'AUTHORIZED') return 'frontier-badge frontier-badge--verified';
  if (state === 'OBSERVED' || state === 'VERIFYING' || state === 'EXECUTING') {
    return 'frontier-badge frontier-badge--cyan';
  }
  if (state === 'DIVERGENT') return 'frontier-badge frontier-badge--divergent';
  return 'frontier-badge frontier-badge--unknown';
}

export function ConsentGateCard({
  tile,
  flipSwitch,
  onDecision,
  onInspect,
}: {
  tile: FrontierGenUITile;
  flipSwitch: boolean;
  onDecision: (tileId: string, decision: 'AUTHORIZE' | 'ABORT') => void;
  onInspect: (tile: FrontierGenUITile) => void;
}) {
  return (
    <article className="frontier-tile frontier-tile--gate" onClick={() => onInspect(tile)}>
      <div className="frontier-tile-head">
        <div className="frontier-tile-meta">
          <span className="frontier-mono">{tile.id}</span>
          <span>{tile.mode}</span>
          <span className="frontier-connector">{tile.connector}</span>
          <span>{tile.ts}</span>
        </div>
        <span className={evidenceStateClass(tile.state)}>{tile.state}</span>
      </div>
      <h3 className="frontier-tile-title">{tile.title}</h3>
      <p className="frontier-tile-body">{tile.body}</p>
      {tile.blastRadius && (
        <p className="frontier-blast-radius">Blast Radius: {tile.blastRadius}</p>
      )}
      {tile.state === 'STAGED_ONLY' && (
        <div className="frontier-gate-actions" onClick={(e) => e.stopPropagation()}>
          <span className="frontier-mono frontier-muted">
            Human gate required before spine dispatch
          </span>
          <div className="frontier-btn-row">
            <button
              type="button"
              className="frontier-btn frontier-btn--danger"
              onClick={() => onDecision(tile.id, 'ABORT')}
            >
              Abort
            </button>
            <button
              type="button"
              disabled={flipSwitch}
              className="frontier-btn frontier-btn--emerald"
              onClick={() => onDecision(tile.id, 'AUTHORIZE')}
            >
              Authorize Δ
            </button>
          </div>
        </div>
      )}
    </article>
  );
}

export function DavHypercube4D({
  n,
  serverDigest,
  onSelectN,
}: {
  n: 4 | 6 | 8;
  serverDigest: string | null;
  onSelectN: (nextN: 4 | 6 | 8) => void;
}) {
  const checksum = davChecksum(n);
  const cells = useMemo(() => {
    const out: Array<{ idx: number; val: number; norm: number }> = [];
    const maxVal = 4 * (n - 1);
    for (let i = 0; i < n; i += 1) {
      for (let j = 0; j < n; j += 1) {
        const val = i + j + (n - 1);
        out.push({ idx: i * n + j, val, norm: maxVal > 0 ? val / maxVal : 0 });
      }
    }
    return out;
  }, [n]);

  return (
    <section className="frontier-panel" aria-label="4D DAV Hypercube Inspector">
      <div className="frontier-panel-header">
        <div>
          <span className="frontier-kicker">MATHEMATICAL LAW // T[i,j,k,l] = i + j + k + l</span>
          <h2>DAV 4D Hypercube · N={n} · Checksum {checksum.toLocaleString()}</h2>
        </div>
        <div className="frontier-btn-row">
          {([4, 6, 8] as const).map((candidate) => (
            <button
              key={candidate}
              type="button"
              onClick={() => onSelectN(candidate)}
              className={`frontier-btn ${n === candidate ? 'frontier-btn--active' : ''}`}
            >
              N={candidate} ({davChecksum(candidate).toLocaleString()})
            </button>
          ))}
        </div>
      </div>
      <div className="frontier-dav-meta frontier-mono">
        <span>Origin T[0,0,0,0] = 0</span>
        <span>Formula: 2N⁴(N-1)</span>
        <span>
          {serverDigest ? `API /tensor/${n} SHA-256: ${serverDigest.slice(0, 16)}…` : 'LOCAL MATHEMATICAL PROJECTION'}
        </span>
      </div>
      <div
        className="frontier-dav-grid"
        style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}
      >
        {cells.map((cell) => (
          <div
            key={cell.idx}
            className="frontier-dav-cell frontier-mono"
            style={{ backgroundColor: `rgba(56, 189, 248, ${0.08 + cell.norm * 0.42})` }}
          >
            {cell.val}
          </div>
        ))}
      </div>
    </section>
  );
}

export function WorkerSwarmGraph({
  limbs,
  workers,
  bodyStatus,
  bodyDigest,
}: {
  limbs: FrontierLimbTelemetry[];
  workers: FrontierWorkerNode[];
  bodyStatus: FrontierEvidenceState;
  bodyDigest: string | null;
}) {
  return (
    <section className="frontier-panel" aria-label="Spatial House Body and Worker Swarm Map">
      <div className="frontier-panel-header">
        <div>
          <span className="frontier-kicker">SPATIAL HOUSE BODY // /v1/house/body</span>
          <h2>5-Layer SAOS Ports & Worker Pool</h2>
        </div>
        <span className={evidenceStateClass(bodyStatus)}>
          {bodyStatus}
          {bodyDigest ? ` · ${bodyDigest.slice(0, 10)}…` : ''}
        </span>
      </div>

      <div className="frontier-limb-grid">
        {limbs.map((limb) => (
          <div key={limb.id} className="frontier-limb-card">
            <div>
              <div className="frontier-mono frontier-muted">
                LAYER {limb.layer} // :{limb.port}
              </div>
              <div className="frontier-limb-name">{limb.name}</div>
              <div className="frontier-mono frontier-limb-detail">
                {limb.latencyMs ? `${limb.detail} (${limb.latencyMs}ms)` : `${limb.detail} · offline stays UNKNOWN`}
              </div>
            </div>
            <span className={evidenceStateClass(limb.state)}>{limb.state}</span>
          </div>
        ))}
      </div>

      <div className="frontier-subpanel">
        <div className="frontier-kicker">WORKERS // /v1/omega/workers</div>
        {workers.length === 0 ? (
          <div className="frontier-mono frontier-muted">No worker descriptors observed yet (UNKNOWN).</div>
        ) : (
          <div className="frontier-worker-chips">
            {workers.map((worker) => (
              <div key={worker.id} className="frontier-worker-chip">
                <span className="frontier-mono">{worker.id}</span>
                <span className="frontier-muted">{worker.role}</span>
                <span className="frontier-mono">
                  {worker.humanApprovalRequired ? 'HUMAN_GATE' : worker.risk}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function AttestationReceipt({
  receipt,
  onClose,
}: {
  receipt: FrontierGenUITile | null;
  onClose: () => void;
}) {
  if (!receipt) return null;
  return (
    <aside className="frontier-drawer" role="dialog" aria-label="Cryptographic Attestation Receipt">
      <div className="frontier-drawer-head">
        <span className="frontier-kicker">ATTESTATION RECEIPT // Σ</span>
        <button type="button" className="frontier-btn" onClick={onClose} aria-label="Close receipt drawer">
          [ESC]
        </button>
      </div>
      <div className="frontier-drawer-section">
        <div className="frontier-kicker">EVIDENCE STATE</div>
        <span className={evidenceStateClass(receipt.state)}>{receipt.state}</span>
      </div>
      <div className="frontier-drawer-section">
        <div className="frontier-kicker">SHA-256 / RECEIPT POINTER</div>
        <code className="frontier-code">{receipt.hash}</code>
      </div>
      <div className="frontier-drawer-section">
        <div className="frontier-kicker">TYPESCRIPT-BOUND PAYLOAD</div>
        <pre className="frontier-pre">{JSON.stringify(receipt.payload, null, 2)}</pre>
      </div>
      <div className="frontier-drawer-foot frontier-mono">
        Expected ≡ Observed · Mirror, not master
      </div>
    </aside>
  );
}

export function GenUIRenderer({
  tiles,
  flipSwitch,
  onDecision,
  onInspect,
}: {
  tiles: FrontierGenUITile[];
  flipSwitch: boolean;
  onDecision: (tileId: string, decision: 'AUTHORIZE' | 'ABORT') => void;
  onInspect: (tile: FrontierGenUITile) => void;
}) {
  return (
    <div className="frontier-stream" role="log" aria-label="Obsidian Generative UI Stream">
      <div className="frontier-stream-bar frontier-mono">
        <span>WATER LOOP: DROP → CURRENT → OCEAN → EVAPORATION</span>
        <span>ATTEST, DON&apos;T ASSERT</span>
      </div>
      {tiles.map((tile) =>
        tile.kind === 'CONSENT_GATE' ? (
          <ConsentGateCard
            key={tile.id}
            tile={tile}
            flipSwitch={flipSwitch}
            onDecision={onDecision}
            onInspect={onInspect}
          />
        ) : (
          <article key={tile.id} className="frontier-tile" onClick={() => onInspect(tile)}>
            <div className="frontier-tile-head">
              <div className="frontier-tile-meta">
                <span className="frontier-mono">{tile.id}</span>
                <span>{tile.mode}</span>
                <span className="frontier-connector">{tile.connector}</span>
                <span>{tile.ts}</span>
              </div>
              <span className={evidenceStateClass(tile.state)}>{tile.state}</span>
            </div>
            <h3 className="frontier-tile-title">{tile.title}</h3>
            <p className="frontier-tile-body">{tile.body}</p>
          </article>
        ),
      )}
    </div>
  );
}
