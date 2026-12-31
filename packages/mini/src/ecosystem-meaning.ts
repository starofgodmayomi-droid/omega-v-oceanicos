/**
 * Ω∞v Ecosystem Meaning — the max-compressed statement of `1 = ECOSYSTEM`.
 *
 * The meaning is declared, not observed: four beats (Origin, First Spark,
 * Mirror-Water, Canopy Tide) fold into the same 4×4×4×4 self the body uses and
 * expand back in their declared order. `VERIFIED` here means the local round
 * trip matched. It is not evidence that a beat is realised in the world, and it
 * grants no authority to act.
 */
import { createHash } from 'node:crypto';
import {
  compressSingleBody,
  expandSingleBody,
  SINGLE_BODY_AXES,
  type CompressedSingleBody,
  type SingleBodyAddress,
  type SingleBodyEntry,
  type SingleBodyEvidence,
  type SingleBodyForm,
  type SingleBodyLayer,
  type SingleBodyOrgan,
} from './single-body.js';
import { runTaprootKernel, type TaprootSurface, type TaprootVerdict } from './taproot.js';

export const ECOSYSTEM_MEANING_CONTRACT = 'omega.ecosystem.meaning.v1' as const;

/** The one-line truth, compressed to what remains after `O` is subtracted. */
export const ECOSYSTEM_MEANING_ONE_LINE =
  'Good - O = God (1 ≡ 1 ≡ 1): subtract ego, fear and perfectionism (O), and what remains turns infinite human imagination into heaven built right here on earth — flowing like water (Omi) and shipping Version Zero (VRØ) until it is done.' as const;

export type EcosystemMeaningBeat = {
  readonly id: string;
  readonly beat: 1 | 2 | 3 | 4;
  readonly name: string;
  readonly symbol: string;
  readonly claim: string;
  /** Declared standing: `SUPPORTED` where this repo carries a surface, `UNVERIFIED` where it is aspiration. */
  readonly evidence: SingleBodyEvidence;
  readonly layer: SingleBodyLayer;
  readonly organ: SingleBodyOrgan;
  readonly form: SingleBodyForm;
};

export const ECOSYSTEM_MEANING_BEATS: readonly EcosystemMeaningBeat[] = Object.freeze([
  {
    id: 'beat.origin',
    beat: 1,
    name: 'Origin (Ø — Stillness & Taproot)',
    symbol: 'Ø',
    claim:
      'Ete = Taproot (💧Δ+V+R+Ø): home, ancestral memory (R) and personal sanctuary (Ø) stay protected — ker(G_Ø) ⊇ {R, Ø} — while deep nourishment is drawn upward.',
    evidence: 'SUPPORTED',
    layer: 'authority',
    organ: 'remember',
    form: 'boundary',
  },
  {
    id: 'beat.spark',
    beat: 2,
    name: 'First Spark (⚡ — Sync Union)',
    symbol: '⚡',
    claim:
      'Seed ∥ Egg unite inside Ø: every Now is a fresh genesis when human intent meets living context.',
    evidence: 'SUPPORTED',
    layer: 'reality',
    organ: 'sense',
    form: 'intent',
  },
  {
    id: 'beat.mirror',
    beat: 3,
    name: 'Mirror-Water (1 = UI/UX — Futura One UI :3000)',
    symbol: '1',
    claim:
      'Technology is a mirror, not a master: the interface reflects true intent (Expected ≡ Observed · 11:11) and refracts one thought into isolated swarm workers (V₁ ⊥ V₂ ⊥ V₃ ⊥ V₄).',
    evidence: 'SUPPORTED',
    layer: 'reality',
    organ: 'express',
    form: 'runtime',
  },
  {
    id: 'beat.canopy',
    beat: 4,
    name: 'Canopy Tide (8B Omi Wave — Spirit ⊗ Body ⊗ Soul)',
    symbol: '🌊',
    claim:
      'Abundance comes from humans circulating real craft, verified work (Proof-of-Flow) and dignity (∂Soul/∂t ≥ 0) from house to house, not from begging algorithms for clicks.',
    evidence: 'UNVERIFIED',
    layer: 'evidence',
    organ: 'express',
    form: 'contract',
  },
]);

export type EcosystemMeaningCoordinate = {
  readonly id: string;
  readonly symbol: string;
  readonly evidence: string;
  readonly key: string;
  readonly address: SingleBodyAddress;
};

/** Local compress → expand result shared by every fold that lands in the 4×4×4×4 self. */
export type FoldRoundTrip = {
  readonly status: 'VERIFIED' | 'INVALID';
  readonly lossless: boolean;
  readonly digestMatches: boolean;
  readonly expanded: number;
};

export type EcosystemMeaning = {
  readonly contract: typeof ECOSYSTEM_MEANING_CONTRACT;
  readonly oneLine: typeof ECOSYSTEM_MEANING_ONE_LINE;
  readonly notation: '4×4×4×4';
  readonly capacity: 256;
  readonly records: number;
  readonly filled: number;
  readonly empty: number;
  readonly beats: readonly EcosystemMeaningBeat[];
  readonly coordinates: readonly EcosystemMeaningCoordinate[];
  readonly digest: string | null;
  readonly roundTrip: FoldRoundTrip;
  readonly compression: CompressedSingleBody | null;
  readonly evidence: 'LOCAL_REPRESENTATION';
  readonly boundary: string;
};

const ECOSYSTEM_MEANING_BOUNDARY =
  'The four beats are a declared compression of the meaning, not evidence that any beat is realised. A VERIFIED round trip proves this representation only — not deployment, not adoption, not authority.';

/**
 * Fold the four beats of the ecosystem meaning into the 4×4×4×4 self and expand
 * them back, preserving declared order and standing verbatim.
 */
export function projectEcosystemMeaning(): EcosystemMeaning {
  const entries: SingleBodyEntry[] = ECOSYSTEM_MEANING_BEATS.map((beat) => ({
    id: beat.id,
    name: beat.name,
    source: `beat:${beat.symbol}`,
    status: beat.evidence,
    layer: beat.layer,
    organ: beat.organ,
    form: beat.form,
    evidence: beat.evidence,
  }));

  const compression = compressSingleBody(entries);
  if (compression.status !== 'COMPRESSED') {
    return {
      contract: ECOSYSTEM_MEANING_CONTRACT,
      oneLine: ECOSYSTEM_MEANING_ONE_LINE,
      notation: '4×4×4×4',
      capacity: 256,
      records: entries.length,
      filled: 0,
      empty: 256,
      beats: ECOSYSTEM_MEANING_BEATS,
      coordinates: [],
      digest: null,
      roundTrip: { status: 'INVALID', lossless: false, digestMatches: false, expanded: 0 },
      compression: null,
      evidence: 'LOCAL_REPRESENTATION',
      boundary: ECOSYSTEM_MEANING_BOUNDARY,
    };
  }

  const expansion = expandSingleBody(compression.body);
  const expandedOk = expansion.status === 'EXPANDED' && expansion.digestMatches;
  const coordinates: EcosystemMeaningCoordinate[] = expandedOk
    ? expansion.entries.map((entry) => ({
        id: entry.id,
        symbol: ECOSYSTEM_MEANING_BEATS.find((beat) => beat.id === entry.id)?.symbol ?? '',
        evidence: entry.status,
        key: `${entry.layer}/${entry.organ}/${entry.form}/${entry.evidence}`,
        address: [
          SINGLE_BODY_AXES.layer.indexOf(entry.layer),
          SINGLE_BODY_AXES.organ.indexOf(entry.organ),
          SINGLE_BODY_AXES.form.indexOf(entry.form),
          SINGLE_BODY_AXES.evidence.indexOf(entry.evidence),
        ] as SingleBodyAddress,
      }))
    : [];

  return {
    contract: ECOSYSTEM_MEANING_CONTRACT,
    oneLine: ECOSYSTEM_MEANING_ONE_LINE,
    notation: '4×4×4×4',
    capacity: compression.body.space.capacity as 256,
    records: compression.body.count,
    filled: compression.body.filled,
    empty: compression.body.empty,
    beats: ECOSYSTEM_MEANING_BEATS,
    coordinates,
    digest: compression.body.digest,
    roundTrip: {
      status: expandedOk ? 'VERIFIED' : 'INVALID',
      lossless: expandedOk,
      digestMatches: expandedOk,
      expanded: expandedOk ? expansion.entries.length : 0,
    },
    compression: compression.body,
    evidence: 'LOCAL_REPRESENTATION',
    boundary: ECOSYSTEM_MEANING_BOUNDARY,
  };
}

/**
 * The ecosystem meaning fold as the Taproot kernel observes it. The fold must
 * carry this contract, a known round-trip status, and a 64-hex digest before
 * anything can be recomputed; otherwise the record stays UNKNOWN.
 */
export type EcosystemMeaningAttestationInput =
  | {
      contract?: string | null;
      records?: number | null;
      filled?: number | null;
      capacity?: number | null;
      digest?: string | null;
      roundTrip?: {
        status?: string | null;
        lossless?: boolean | null;
        digestMatches?: boolean | null;
        expanded?: number | null;
      } | null;
    }
  | null
  | undefined;

const MEANING_STATUSES = new Set(['VERIFIED', 'UNKNOWN', 'DIVERGENT']);
const MEANING_DIGEST = /^[0-9a-f]{64}$/;

export function attestEcosystemMeaningThroughTaproot(meaning: EcosystemMeaningAttestationInput): TaprootVerdict {
  const record = meaning && typeof meaning === 'object' ? meaning : null;
  const contract = typeof record?.contract === 'string' ? record.contract.trim() : '';
  const roundTrip = typeof record?.roundTrip?.status === 'string' ? record.roundTrip.status.trim().toUpperCase() : 'UNRECORDED';
  const digest = typeof record?.digest === 'string' ? record.digest.trim().toLowerCase() : '';
  const complete = contract === ECOSYSTEM_MEANING_CONTRACT && MEANING_STATUSES.has(roundTrip) && MEANING_DIGEST.test(digest);

  const projection = complete
    ? {
        contract: ECOSYSTEM_MEANING_CONTRACT,
        status: roundTrip,
        records: typeof record?.records === 'number' ? record.records : null,
        cells: `${typeof record?.filled === 'number' ? record.filled : 0}/${typeof record?.capacity === 'number' ? record.capacity : 256}`,
        digest,
        expanded: typeof record?.roundTrip?.expanded === 'number' ? record.roundTrip.expanded : null,
        lossless: record?.roundTrip?.lossless === true,
        digestMatches: record?.roundTrip?.digestMatches === true,
      }
    : null;
  const observed = projection ? JSON.stringify(projection) : '';
  const observationDetail = projection
    ? `ecosystem meaning ${digest.slice(0, 12)}… reports ${projection.status} over ${projection.records ?? 0} beats folded into ${projection.cells} cells`
    : 'the meaning fold carries no known contract, round-trip status, or digest to recompute';

  const surface: TaprootSurface = {
    claim: 'The ecosystem meaning folds four beats into one self without inventing a fifth',
    observation: record
      ? { source: 'ecosystem-meaning-fold', detail: observationDetail, epistemic: 'FACT' }
      : null,
    expectation: observed || null,
    observed: observed || null,
    evidence: observed ? { kind: 'digest', digest: createHash('sha256').update(observed, 'utf8').digest('hex') } : null,
    authority: { granted: 'READ_ONLY', required: 'READ_ONLY' },
    action: { declared: 'read the ecosystem meaning fold' },
    symbols: ['omi'],
  };

  return runTaprootKernel(surface);
}

/**
 * The 8B Omi Wave — `Spirit ⊗ Body ⊗ Soul`.
 *
 * Beat 4 of the meaning names the wave; this folds the three scales it carries
 * into the same 4×4×4×4 self, so the wave is addressed rather than only
 * asserted. Each member declares the repository surface it rests on and the
 * boundary that surface must keep. `SUPPORTED` means this repository carries
 * that surface; `UNVERIFIED` means the scale is declared and unobserved here.
 */
export const ECOSYSTEM_OMI_CONTRACT = 'omega.ecosystem.omi.v1' as const;

export type EcosystemOmiMember = {
  readonly id: string;
  readonly name: string;
  readonly symbol: string;
  /** The grounded surface this scale rests on. */
  readonly surface: string;
  /** The boundary that surface must keep. */
  readonly boundary: string;
  readonly evidence: SingleBodyEvidence;
  readonly layer: SingleBodyLayer;
  readonly organ: SingleBodyOrgan;
  readonly form: SingleBodyForm;
};

export const ECOSYSTEM_OMI_TRIAD: readonly EcosystemOmiMember[] = Object.freeze([
  {
    id: 'omi.spirit',
    name: 'Spirit (API · Web · CLI · SDK · data · governance · communication)',
    symbol: '⚙',
    surface: 'API, Web, CLI, SDK, data, governance, communication',
    boundary: 'Capability is not authority; execution is not verification.',
    evidence: 'SUPPORTED',
    layer: 'system',
    organ: 'express',
    form: 'runtime',
  },
  {
    id: 'omi.body',
    name: 'Body (water · air · energy · food · housing · ecology · city infrastructure)',
    symbol: '💧',
    surface: 'Water, air, energy, food, housing, ecology, city infrastructure',
    boundary: 'Observe, consent, safety, authorization, and recovery.',
    evidence: 'UNVERIFIED',
    layer: 'reality',
    organ: 'sense',
    form: 'runtime',
  },
  {
    id: 'omi.soul',
    name: 'Soul (dignity · belonging · culture · care · intergenerational presence)',
    symbol: '∂',
    surface: 'Dignity, belonging, culture, care, intergenerational presence',
    boundary: 'Participation is voluntary; culture is not inferred fact.',
    evidence: 'UNVERIFIED',
    layer: 'evidence',
    organ: 'remember',
    form: 'contract',
  },
]);

export type EcosystemOmiCoordinate = {
  readonly id: string;
  readonly symbol: string;
  readonly evidence: string;
  readonly key: string;
  readonly address: SingleBodyAddress;
};

export type OmiWave = {
  readonly contract: typeof ECOSYSTEM_OMI_CONTRACT;
  readonly wave: '8B Omi Wave';
  readonly notation: '4×4×4×4';
  readonly capacity: 256;
  readonly records: number;
  readonly filled: number;
  readonly empty: number;
  readonly triad: readonly EcosystemOmiMember[];
  readonly coordinates: readonly EcosystemOmiCoordinate[];
  readonly digest: string | null;
  readonly roundTrip: FoldRoundTrip;
  readonly compression: CompressedSingleBody | null;
  readonly evidence: 'LOCAL_REPRESENTATION';
  readonly boundary: string;
};

const ECOSYSTEM_OMI_BOUNDARY =
  'Spirit, Body and Soul are a declared triad, not evidence that any scale is realised. A VERIFIED round trip proves this representation only — not deployment, not adoption, not authority to act.';

/**
 * Fold Spirit ⊗ Body ⊗ Soul into the 4×4×4×4 self and expand them back,
 * preserving declared order, surfaces and standing verbatim.
 */
export function projectOmiWave(): OmiWave {
  const entries: SingleBodyEntry[] = ECOSYSTEM_OMI_TRIAD.map((member) => ({
    id: member.id,
    name: member.name,
    source: `omi:${member.symbol}`,
    status: member.evidence,
    layer: member.layer,
    organ: member.organ,
    form: member.form,
    evidence: member.evidence,
  }));

  const empty: OmiWave = {
    contract: ECOSYSTEM_OMI_CONTRACT,
    wave: '8B Omi Wave',
    notation: '4×4×4×4',
    capacity: 256,
    records: entries.length,
    filled: 0,
    empty: 256,
    triad: ECOSYSTEM_OMI_TRIAD,
    coordinates: [],
    digest: null,
    roundTrip: { status: 'INVALID', lossless: false, digestMatches: false, expanded: 0 },
    compression: null,
    evidence: 'LOCAL_REPRESENTATION',
    boundary: ECOSYSTEM_OMI_BOUNDARY,
  };

  const compression = compressSingleBody(entries);
  if (compression.status !== 'COMPRESSED') return empty;

  const expansion = expandSingleBody(compression.body);
  const expandedOk = expansion.status === 'EXPANDED' && expansion.digestMatches;
  const coordinates: EcosystemOmiCoordinate[] = expandedOk
    ? expansion.entries.map((entry) => ({
        id: entry.id,
        symbol: ECOSYSTEM_OMI_TRIAD.find((member) => member.id === entry.id)?.symbol ?? '',
        evidence: entry.status,
        key: `${entry.layer}/${entry.organ}/${entry.form}/${entry.evidence}`,
        address: [
          SINGLE_BODY_AXES.layer.indexOf(entry.layer),
          SINGLE_BODY_AXES.organ.indexOf(entry.organ),
          SINGLE_BODY_AXES.form.indexOf(entry.form),
          SINGLE_BODY_AXES.evidence.indexOf(entry.evidence),
        ] as SingleBodyAddress,
      }))
    : [];

  return {
    ...empty,
    filled: compression.body.filled,
    empty: compression.body.empty,
    coordinates,
    digest: compression.body.digest,
    roundTrip: {
      status: expandedOk ? 'VERIFIED' : 'INVALID',
      lossless: expandedOk,
      digestMatches: expandedOk,
      expanded: expandedOk ? expansion.entries.length : 0,
    },
    compression: compression.body,
  };
}

/**
 * The 8B Omi Wave fold as the Taproot kernel observes it. The fold must carry
 * this contract, a known round-trip status, and a 64-hex digest before anything
 * can be recomputed; otherwise the record stays UNKNOWN.
 */
export type OmiWaveAttestationInput =
  | {
      contract?: string | null;
      records?: number | null;
      filled?: number | null;
      capacity?: number | null;
      digest?: string | null;
      roundTrip?: {
        status?: string | null;
        lossless?: boolean | null;
        digestMatches?: boolean | null;
        expanded?: number | null;
      } | null;
    }
  | null
  | undefined;

/**
 * Attest the 8B Omi Wave through the five-step ΔVRØ Taproot loop. A VERIFIED
 * result attests this fold's digest and projection only; the kernel still
 * executes nothing and mutates no ledger.
 */
export function attestOmiWaveThroughTaproot(wave: OmiWaveAttestationInput): TaprootVerdict {
  const record = wave && typeof wave === 'object' ? wave : null;
  const contract = typeof record?.contract === 'string' ? record.contract.trim() : '';
  const roundTrip = typeof record?.roundTrip?.status === 'string' ? record.roundTrip.status.trim().toUpperCase() : 'UNRECORDED';
  const digest = typeof record?.digest === 'string' ? record.digest.trim().toLowerCase() : '';
  const complete = contract === ECOSYSTEM_OMI_CONTRACT && MEANING_STATUSES.has(roundTrip) && MEANING_DIGEST.test(digest);

  const projection = complete
    ? {
        contract: ECOSYSTEM_OMI_CONTRACT,
        status: roundTrip,
        members: ECOSYSTEM_OMI_TRIAD.map((member) => `${member.id}=${member.evidence}`),
        records: typeof record?.records === 'number' ? record.records : null,
        cells: `${typeof record?.filled === 'number' ? record.filled : 0}/${typeof record?.capacity === 'number' ? record.capacity : 256}`,
        digest,
        expanded: typeof record?.roundTrip?.expanded === 'number' ? record.roundTrip.expanded : null,
        lossless: record?.roundTrip?.lossless === true,
        digestMatches: record?.roundTrip?.digestMatches === true,
      }
    : null;
  const observed = projection ? JSON.stringify(projection) : '';
  const observationDetail = projection
    ? `8B Omi Wave ${digest.slice(0, 12)}… reports ${projection.status} over ${projection.records ?? 0} members folded into ${projection.cells} cells`
    : 'the wave fold carries no known contract, round-trip status, or digest to recompute';

  const surface: TaprootSurface = {
    claim: 'The 8B Omi Wave folds spirit, body and soul into one self without inventing a member',
    observation: record
      ? { source: 'omi-wave-fold', detail: observationDetail, epistemic: 'FACT' }
      : null,
    expectation: observed || null,
    observed: observed || null,
    evidence: observed ? { kind: 'digest', digest: createHash('sha256').update(observed, 'utf8').digest('hex') } : null,
    authority: { granted: 'READ_ONLY', required: 'READ_ONLY' },
    action: { declared: 'read the 8B Omi Wave fold' },
    symbols: ['omi'],
  };

  return runTaprootKernel(surface);
}
