import React, { useState } from 'react';

export interface SubjectTelemetryView {
  subject: 'SUBJECT_J' | 'SUBJECT_L';
  codename: string;
  suspectedIdentity: string;
  freeWillIndex: number;
  navMeshAdherencePct: number;
  trafficCompliancePct: number;
  lastCoords: string;
  district: string;
  status: string;
}

export interface AnomalyFeedItem {
  id: string;
  subject: string;
  eventType: string;
  district: string;
  coords: string;
  severity: string;
  payload: string;
  createdAt: string;
}

interface FreeWillTrackerProps {
  subjects: SubjectTelemetryView[];
  anomalies: AnomalyFeedItem[];
  cloneCount: number;
  frequency6Locked: boolean;
  decodedText: string | null;
  onDecodeSix: (frequency: string) => Promise<{ accepted: boolean; message: string }>;
}

export function FreeWillTracker({
  subjects,
  anomalies,
  cloneCount,
  frequency6Locked,
  decodedText,
  onDecodeSix,
}: FreeWillTrackerProps) {
  const [freqInput, setFreqInput] = useState('6');
  const [decoderStatus, setDecoderStatus] = useState<string>('');
  const [decoding, setDecoding] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDecoding(true);
    try {
      const res = await onDecodeSix(freqInput);
      setDecoderStatus(res.message);
    } finally {
      setDecoding(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="belville-panel">
        <h3>FREE-WILL ANOMALY TRACKER · "WHO IS L? WHO IS J?"</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10 }}>
          {subjects.map((sub) => (
            <div
              key={sub.subject}
              style={{
                border: '1px solid rgba(248, 113, 113, 0.45)',
                background: 'rgba(15, 23, 42, 0.72)',
                borderRadius: 6,
                padding: 10,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 700 }}>
                <span style={{ color: '#fca5a5' }}>{sub.codename}</span>
                <span style={{ color: '#5eead4' }}>{sub.status}</span>
              </div>
              <div style={{ fontSize: 11, color: '#fde68a', margin: '4px 0 6px' }}>
                Identity: {sub.suspectedIdentity}
              </div>
              <div style={{ fontSize: 11, color: '#cbd5e1', lineHeight: 1.5 }}>
                <div>Free Will Index: {sub.freeWillIndex}%</div>
                <div>NavMesh Adherence: {sub.navMeshAdherencePct}% (Script Broken)</div>
                <div>Traffic Law Compliance: {sub.trafficCompliancePct}%</div>
                <div>Sector: {sub.district}</div>
                <div style={{ color: '#94a3b8' }}>GPS: {sub.lastCoords}</div>
              </div>
            </div>
          ))}
        </div>
        <div style={{ marginTop: 10, fontSize: 11, color: '#fcd34d' }}>
          LEONIDA PEDESTRIAN POOL AUDIT: {cloneCount} IDENTICAL MODEL CLONES DETECTED (SEED #0x1536)
        </div>
      </div>

      <div className="belville-panel">
        <h3>ENCRYPTED "6" FREQUENCY DECODER · NUMBER 6 TRANSMISSION</h3>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <label htmlFor="belville-freq-input" style={{ fontSize: 11 }}>
            Harmonic Key (6 / 1536 / J+L):
          </label>
          <input
            id="belville-freq-input"
            type="text"
            value={freqInput}
            onChange={(e) => setFreqInput(e.target.value)}
            style={{
              background: '#020617',
              border: '1px solid rgba(45, 212, 191, 0.5)',
              color: '#5eead4',
              padding: '5px 8px',
              borderRadius: 4,
              fontFamily: 'inherit',
              fontSize: 12,
              width: 130,
            }}
          />
          <button type="submit" className="belville-btn" disabled={decoding}>
            {decoding ? 'Decoding...' : frequency6Locked ? 'Decode Frequency 6' : 'Re-Verify Signal 6'}
          </button>
          <span style={{ fontSize: 11, color: frequency6Locked ? '#fca5a5' : '#5eead4' }}>
            {frequency6Locked ? 'SIGNAL LOCKED' : 'SIGNAL DECODED'}
          </span>
        </form>
        {decoderStatus && (
          <div style={{ marginTop: 8, fontSize: 11, color: '#cbd5e1' }}>{decoderStatus}</div>
        )}
        {decodedText && (
          <div
            style={{
              marginTop: 8,
              padding: '8px 10px',
              background: 'rgba(13, 148, 136, 0.16)',
              border: '1px solid #2dd4bf',
              borderRadius: 5,
              fontSize: 11,
              color: '#99f6e4',
            }}
          >
            {decodedText}
          </div>
        )}
      </div>

      <div className="belville-panel">
        <h3>LIVE LEONIDA WORLD ENGINE TELEMETRY STREAM</h3>
        <div style={{ maxHeight: 210, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
          {anomalies.map((ev) => (
            <div
              key={ev.id}
              style={{
                padding: '6px 8px',
                borderLeft: `3px solid ${
                  ev.severity === 'CRITICAL' ? '#ef4444' : ev.severity === 'ELEVATED' ? '#f59e0b' : '#2dd4bf'
                }`,
                background: 'rgba(15, 23, 42, 0.65)',
                fontSize: 11,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#94a3b8', fontSize: 10 }}>
                <span>
                  [{ev.subject}] {ev.eventType} · {ev.district}
                </span>
                <span>{ev.coords}</span>
              </div>
              <div style={{ color: '#e2e8f0', marginTop: 2 }}>{ev.payload}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
