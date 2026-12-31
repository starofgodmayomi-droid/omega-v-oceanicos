import { useEffect, useState, type FormEvent } from 'react';
import { submitIntent } from './vibe-os-api';
import './DivineMirror.css';

type ReflectionResult = {
  text: string;
  verified: boolean;
  status: 'VERIFIED' | 'DIVERGENT' | 'UNKNOWN' | 'NOT_EXECUTED';
  hash?: string | null;
};

type Props = {
  onExitMirror: () => void;
};

type MirrorOrganId =
  | 'continuum'
  | 'meta-continuum'
  | 'mood'
  | 'single-body'
  | 'kai-memory'
  | 'saos'
  | 'notion'
  | 'release'
  | 'workers'
  | 'belville';

const ORGAN_SPECS: Record<
  MirrorOrganId,
  {
    path: string;
    format: (payload: any) => ReflectionResult | null;
  }
> = {
  continuum: {
    path: '/v1/continuum/activation',
    format: (payload) =>
      payload?.status
        ? {
          text: `5-Layer Continuum: ${payload.status} · Ledger ${payload.ledger?.count ?? 0} receipts · DAV ${payload.davInvariants?.n4 ?? '—'}/${payload.davInvariants?.n6 ?? '—'}/${payload.davInvariants?.n8 ?? '—'}`,
          verified: payload.status === 'VERIFIED',
          status:
            payload.status === 'VERIFIED' || payload.status === 'DIVERGENT' ? payload.status : 'UNKNOWN',
          hash: payload.activationDigest ?? null,
        }
        : null,
  },
  'single-body': {
    path: '/v1/ecosystem/body',
    format: (payload) => {
      if (!payload?.success || !payload?.compression) return null;
      const c = payload.compression;
      const filled = c.filled ?? 0;
      const capacity = c.space?.capacity ?? 256;
      const expStatus = c.expansion?.status ?? 'UNKNOWN';
      const lossless = c.expansion?.lossless === true;
      const fixStatus = payload.fixpoint?.status ?? 'UNKNOWN';
      const isVerified = payload.status === 'VERIFIED' && expStatus === 'VERIFIED' && lossless;
      return {
        text: `Single Body 4×4×4×4: ${filled}/${capacity} cells · Expansion ${expStatus} (lossless: ${lossless ? 'YES' : 'NO'}) · Fixpoint ${fixStatus}`,
        verified: isVerified,
        status: isVerified ? 'VERIFIED' : 'UNKNOWN',
        hash: typeof c.digest === 'string' ? c.digest : null,
      };
    },
  },
  'kai-memory': {
    path: '/kai/memory?limit=5',
    format: (payload) => {
      if (!payload?.success || typeof payload?.total !== 'number') return null;
      const records: any[] = Array.isArray(payload.records) ? payload.records : [];
      const latestIntent = records[0]?.intent ? `"${String(records[0].intent).slice(0, 36)}"` : 'none';
      return {
        text: `KAI Memory: ${payload.total} digest(s) stored · Latest: ${latestIntent} · MEMORY ≠ PROOF`,
        verified: false,
        status: 'UNKNOWN',
        hash: typeof records[0]?.evidence_hash === 'string' ? records[0].evidence_hash : null,
      };
    },
  },
  mood: {
    path: '/v1/mood',
    format: (payload) =>
      payload?.success
        ? {
          text: `Mood Codex: ${payload.status ?? 'OBSERVED'} · ${payload.evaluation?.description ?? 'Harmonic state observed.'}`,
          verified: false,
          status: 'UNKNOWN',
        }
        : null,
  },
  saos: {
    path: '/v1/saos/flow',
    format: (payload) => {
      if (!payload?.success || typeof payload?.saos !== 'object') return null;
      const s = payload.saos;
      const envCount = Array.isArray(s.topology?.environments) ? s.topology.environments.length : 0;
      const tierCount = Array.isArray(s.housePositioning) ? s.housePositioning.length : 0;
      const isVerified = payload.status === 'VERIFIED';
      return {
        text: `SAOS Entity [${s.symbol ?? '30013030'}]: ${s.growth?.phase ?? 'PLATEAU'} (Ease ${s.growth?.ease ?? 0.727}) · ${envCount} Star Nodes · ${tierCount} House Tiers`,
        verified: isVerified,
        status: isVerified ? 'VERIFIED' : 'UNKNOWN',
      };
    },
  },
  notion: {
    path: '/v1/notion/unification',
    format: (payload) => {
      if (!payload?.success || typeof payload?.unification !== 'object') return null;
      const u = payload.unification;
      const rolesCount = typeof u.rolesCount === 'number' ? u.rolesCount : Array.isArray(u.roles) ? u.roles.length : 0;
      const hashShort = typeof u.evidenceHash === 'string' && u.evidenceHash ? u.evidenceHash.slice(0, 8) : '—';
      const isVerified = payload.status === 'VERIFIED';
      return {
        text: `Notion ↔ Repo Meaning: ${rolesCount} canonical surfaces · ${hashShort}`,
        verified: isVerified,
        status: isVerified ? 'VERIFIED' : 'UNKNOWN',
        hash: typeof u.evidenceHash === 'string' ? u.evidenceHash : null,
      };
    },
  },
  release: {
    path: '/v1/ecosystem/release',
    format: (payload) => {
      if (!payload?.success || typeof payload?.attestation !== 'object') return null;
      const att = payload.attestation;
      const eq = att.equations ?? {};
      const conv = att.convergence ?? {};
      const seal = att.seal ?? {};
      const isVerified = payload.status === 'VERIFIED' && seal.verdict === 'VERIFIED';
      return {
        text: `Release Seal [${att.release ?? 'Ω∞v-1.0.0-CONTINUUM'}]: ${conv.tenLayers ?? '10/10 CONVERGED'} · ${seal.algorithm ?? 'HMAC-SHA256'} · DAV N=8 ${eq.davChecksumN8 ?? 57344}`,
        verified: isVerified,
        status: isVerified ? 'VERIFIED' : 'UNKNOWN',
        hash: typeof seal.evidenceHash === 'string' ? seal.evidenceHash : null,
      };
    },
  },
  workers: {
    path: '/v1/omega/workers',
    format: (payload) => {
      if (!payload?.success || !Array.isArray(payload?.workers)) return null;
      const readOnly = payload.workers.filter((w: any) => w?.risk === 'read-only').length;
      const gatedMutating = payload.workers.filter((w: any) => w?.risk === 'local-mutating').length;
      const activeCount = Array.isArray(payload.activeWorkers) ? payload.activeWorkers.length : 0;
      return {
        text: `Capability & Worker Catalogue: ${readOnly} read-only · ${gatedMutating} gated mutating · ${activeCount} active`,
        verified: false,
        status: 'UNKNOWN',
      };
    },
  },
  belville: {
    path: '/v1/belville/state',
    format: (payload) => {
      if (!payload?.success || !payload?.session) return null;
      const decoded = payload.session.frequency6Decoded === true;
      return {
        text: `Belville Garage · Seed 6: Stability ${payload.session.stabilityScore}% · Awakening ${payload.session.awakeningPct}% · Clues ${Array.isArray(payload.clues) ? payload.clues.length : 0} · J+L ${decoded ? 'DECODED' : 'ENCRYPTED'}`,
        verified: decoded,
        status: decoded ? 'VERIFIED' : 'UNKNOWN',
        hash: typeof payload.evidenceDigest === 'string' ? payload.evidenceDigest : null,
      };
    },
  },
  'meta-continuum': {
    path: '/v1/continuum/audit',
    format: (payload) => {
      const divergent = payload?.status === 'DIVERGENT';
      if ((!payload?.success && !divergent) || typeof payload?.continuum !== 'object') return null;
      const c = payload.continuum;
      const syn = payload.wholeConversationSynthesis ?? c.wholeConversationSynthesis ?? null;
      const um = syn?.unifiedMeaning ?? null;
      const active = c.activeLayers ?? 10;
      const total = c.totalLayers ?? 10;
      const receipts = syn?.ledgerSummary?.count ?? 0;
      const surfacesPresent = um?.observedSurfaces?.presentCount;
      const surfacesTotal = um?.observedSurfaces?.totalCount;
      const surfaceText =
        typeof surfacesPresent === 'number' && typeof surfacesTotal === 'number'
          ? ` · ${surfacesPresent}/${surfacesTotal} surfaces`
          : '';
      const isVerified = payload.status === 'VERIFIED' && c.convergence === 'CONVERGED';
      return {
        text: `Meta-OS Continuum & Human Root: ${active}/${total} layers · ${receipts} receipts${surfaceText} · FLIP_SWITCH=${String(Boolean(syn?.flipSwitchDefault ?? false))}`,
        verified: isVerified,
        status: divergent ? 'DIVERGENT' : isVerified ? 'VERIFIED' : 'UNKNOWN',
        hash: typeof syn?.synthesisDigest === 'string' ? syn.synthesisDigest : null,
      };
    },
  },
};

const API_BASE_URL = (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '');

/**
 * The Divine Mirror UI (VibeOS Progressive Disclosure Surface).
 * Begins as a silent ocean void with a single breathing input ("What shall we reflect?"),
 * emits Omi waves while verifying through KAI Shield, and reveals hidden organs only on demand.
 */
export function DivineMirror({ onExitMirror }: Props) {
  const [intent, setIntent] = useState('');
  const [reflecting, setReflecting] = useState(false);
  const [pendingMessage, setPendingMessage] = useState<string | null>(null);
  const [typingPulse, setTypingPulse] = useState(false);
  const [reflection, setReflection] = useState<ReflectionResult | null>(null);
  const [organsOpen, setOrgansOpen] = useState(false);
  const [showTensorOrbs, setShowTensorOrbs] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (organsOpen) {
        setOrgansOpen(false);
        return;
      }
      onExitMirror();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [organsOpen, onExitMirror]);

  const handleInputChange = (value: string) => {
    setIntent(value);
    setTypingPulse(true);
    window.setTimeout(() => setTypingPulse(false), 450);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = intent.trim();
    if (!trimmed || reflecting) return;

    setReflecting(true);
    setPendingMessage('Reflecting submitted intent…');
    try {
      const receipt = await submitIntent(trimmed);
      if (receipt.verified) {
        setReflection({
          text: receipt.output ?? '',
          verified: true,
          status: 'VERIFIED',
          hash: receipt.hash,
        });
      } else if (receipt.status === 'DIVERGENT') {
        setReflection({
          text: receipt.reason ?? 'KAI Shield halted this intent.',
          verified: false,
          status: 'DIVERGENT',
          hash: receipt.hash,
        });
      } else {
        setReflection({
          text: receipt.reason ?? 'Reflection unverified.',
          verified: false,
          status: receipt.status === 'NOT_EXECUTED' ? 'NOT_EXECUTED' : 'UNKNOWN',
          hash: receipt.hash,
        });
      }
    } catch (error) {
      setReflection({
        text: error instanceof Error ? error.message : 'Reflection unavailable.',
        verified: false,
        status: 'UNKNOWN',
      });
    } finally {
      setReflecting(false);
      setPendingMessage(null);
    }
  };

  const queryOrgan = async (organ: MirrorOrganId) => {
    setOrgansOpen(false);
    setReflecting(true);
    setPendingMessage('Reading selected organ…');
    const spec = ORGAN_SPECS[organ];
    try {
      const response = await fetch(`${API_BASE_URL}${spec.path}`, {
        headers: { accept: 'application/json' },
      });
      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        setReflection({
          text: `${organ} observation returned unreadable JSON (HTTP ${response.status}).`,
          verified: false,
          status: 'UNKNOWN',
        });
        return;
      }
      const record =
        payload && typeof payload === 'object' && !Array.isArray(payload)
          ? (payload as Record<string, unknown>)
          : null;
      if (!response.ok) {
        const error =
          (typeof record?.error === 'string' && record.error) ||
          (typeof record?.status === 'string' && record.status) ||
          `HTTP_${response.status}`;
        const detail =
          (typeof record?.detail === 'string' && record.detail) ||
          (typeof record?.reason === 'string' && record.reason) ||
          '';
        setReflection({
          text: `${organ} observation unavailable (${error} · HTTP ${response.status})${detail ? `: ${detail}` : '.'}`,
          verified: false,
          status: 'UNKNOWN',
        });
        return;
      }
      const formatted = spec.format(payload);
      setReflection(
        formatted ?? {
          text: `${organ} observation returned an unexpected response (HTTP ${response.status}).`,
          verified: false,
          status: 'UNKNOWN',
        }
      );
    } catch (error) {
      setReflection({
        text: `${organ} observation request failed: ${
          error instanceof Error ? error.message : 'Network request failed.'
        }`,
        verified: false,
        status: 'UNKNOWN',
      });
    } finally {
      setReflecting(false);
      setPendingMessage(null);
    }
  };

  return (
    <section
      className={`divine-mirror-void${reflection?.verified ? ' crystallized' : ''}`}
      aria-label="Divine Mirror Void"
    >
      <div className="mirror-ocean-layer" aria-hidden="true" />
      <div
        className={`mirror-omi-wave${reflecting ? ' active' : typingPulse ? ' typing' : ''}`}
        aria-hidden="true"
      />

      <div className="mirror-center-stage">
        <form className="mirror-input-shell" onSubmit={(e) => void handleSubmit(e)}>
          <input
            type="text"
            className="mirror-input"
            aria-label="Divine Mirror prompt"
            placeholder="What shall we reflect?"
            value={intent}
            onChange={(e) => handleInputChange(e.target.value)}
            disabled={reflecting}
          />
          <button
            type="submit"
            className="mirror-reflect-btn"
            disabled={reflecting || !intent.trim()}
          >
            {reflecting ? 'Flowing…' : 'Reflect'}
          </button>
        </form>

        {pendingMessage && (
          <p className="mirror-reflection-progress" role="status" aria-live="polite">
            {pendingMessage}
          </p>
        )}

        {showTensorOrbs && (
          <div className="mirror-dav-biolum" aria-label="Bioluminescent DAV Tensor nodes">
            {[0, 1, 2, 3].map((idx) => (
              <span
                key={idx}
                className="mirror-dav-orb"
                style={{ animationDelay: `${idx * 0.45}s` }}
              />
            ))}
          </div>
        )}

        {reflection && (
          <article className="mirror-reflection-card" aria-live="polite">
            <p className="mirror-reflection-text">{reflection.text}</p>
            <div className="mirror-reflection-meta">
              {reflection.verified ? (
                <span className="mirror-verified-watermark">🔒 Verified</span>
              ) : reflection.status === 'DIVERGENT' ? (
                <span className="mirror-divergent-mark">DIVERGENT · KAI Shield Halt</span>
              ) : (
                <span className="mirror-unverified-mark">{reflection.status}</span>
              )}
              {reflection.hash && (
                <span className="mirror-hash-caption">{reflection.hash.slice(0, 16)}…</span>
              )}
            </div>
          </article>
        )}
      </div>

      <div className="mirror-plus-dock">
        {organsOpen && (
          <div className="mirror-organs-tray" role="menu" aria-label="Hidden organs">
            <button
              type="button"
              role="menuitem"
              className="mirror-organ-btn"
              onClick={() => void queryOrgan('continuum')}
            >
              Ledger &amp; Continuum
            </button>
            <button
              type="button"
              role="menuitem"
              className="mirror-organ-btn"
              onClick={() => void queryOrgan('single-body')}
            >
              Single Body 4×4×4×4
            </button>
            <button
              type="button"
              role="menuitem"
              className="mirror-organ-btn"
              onClick={() => void queryOrgan('kai-memory')}
            >
              KAI Memory Digests
            </button>
            <button
              type="button"
              role="menuitem"
              className="mirror-organ-btn"
              onClick={() => void queryOrgan('saos')}
            >
              SAOS Entity · 30013030
            </button>
            <button
              type="button"
              role="menuitem"
              className="mirror-organ-btn"
              onClick={() => void queryOrgan('notion')}
            >
              Notion · 12-Surface Meaning
            </button>
            <button
              type="button"
              role="menuitem"
              className="mirror-organ-btn"
              onClick={() => void queryOrgan('release')}
            >
              Release Attestation Seal
            </button>
            <button
              type="button"
              role="menuitem"
              className="mirror-organ-btn"
              onClick={() => void queryOrgan('workers')}
            >
              Capability &amp; Worker Catalogue
            </button>
            <button
              type="button"
              role="menuitem"
              className="mirror-organ-btn"
              onClick={() => void queryOrgan('meta-continuum')}
            >
              Meta-OS Continuum &amp; Human Root
            </button>
            <button
              type="button"
              role="menuitem"
              className="mirror-organ-btn"
              onClick={() => {
                setShowTensorOrbs((prev) => !prev);
                setOrgansOpen(false);
              }}
            >
              {showTensorOrbs ? 'Hide DAV Bioluminescence' : 'DAV Tensors'}
            </button>
            <button
              type="button"
              role="menuitem"
              className="mirror-organ-btn"
              onClick={() => void queryOrgan('mood')}
            >
              Mood Codex
            </button>
            <button
              type="button"
              role="menuitem"
              className="mirror-organ-btn"
              onClick={() => void queryOrgan('belville')}
            >
              Belville Garage · Seed 6
            </button>
            <button
              type="button"
              role="menuitem"
              className="mirror-organ-btn"
              onClick={onExitMirror}
            >
              Exit Mirror
            </button>
          </div>
        )}
        <button
          type="button"
          className="mirror-plus-btn"
          aria-label="Toggle hidden organs"
          aria-expanded={organsOpen}
          onClick={() => setOrgansOpen((prev) => !prev)}
        >
          +
        </button>
      </div>
    </section>
  );
}
