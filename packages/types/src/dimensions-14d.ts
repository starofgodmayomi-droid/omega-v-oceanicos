export type DimensionAxis =
  | 'D0_ORIGIN'
  | 'D1_INTENT'
  | 'D2_TAPROOT'
  | 'D3_PRESENCE'
  | 'D4_THRESHOLD'
  | 'D5_VITALITY'
  | 'D6_FLOW'
  | 'D7_SHIELD'
  | 'D8_SPINE'
  | 'D9_COMPUTE'
  | 'D10_SKIN'
  | 'D11_BODY'
  | 'D12_SPIRIT'
  | 'D13_SOUL';

export type DimensionEvidenceState =
  | 'PROPOSED'
  | 'OBSERVED'
  | 'VERIFIED'
  | 'UNKNOWN'
  | 'DIVERGENT';

export type EteteLineageRecord = {
  readonly id: string;
  readonly houseId: string;
  readonly consentId: string;
  readonly kind: 'oral-history' | 'proverb' | 'voice-note' | 'dream-thread' | 'family-memory';
  readonly ciphertext: string;
  readonly state: DimensionEvidenceState;
  readonly evidenceDigest: string | null;
  readonly observedAt: string | null;
  readonly verifiedAt: string | null;
};

export type PresenceSession = {
  readonly id: string;
  readonly houseId: string;
  readonly consentId: string;
  readonly presenceState: 'OBSERVED' | 'VERIFIED' | 'UNKNOWN' | 'DIVERGENT';
  readonly attentionFocus: string;
  readonly evidenceDigest: string | null;
  readonly startedAt: string;
  readonly endedAt: string | null;
};

export type SovereignGeneralIntelligenceDimension = {
  readonly dimension: `D${number}`;
  readonly axis: DimensionAxis;
  readonly plane: 'SYNC_MICRO' | 'SGI_KERNEL' | 'ASYNC_MACRO';
  readonly state: DimensionEvidenceState;
  readonly evidenceDigest: string | null;
};

export const DIMENSIONS_14D: readonly SovereignGeneralIntelligenceDimension[] = Object.freeze([
  { dimension: 'D0', axis: 'D0_ORIGIN', plane: 'SYNC_MICRO', state: 'PROPOSED', evidenceDigest: null },
  { dimension: 'D1', axis: 'D1_INTENT', plane: 'SYNC_MICRO', state: 'PROPOSED', evidenceDigest: null },
  { dimension: 'D2', axis: 'D2_TAPROOT', plane: 'SYNC_MICRO', state: 'PROPOSED', evidenceDigest: null },
  { dimension: 'D3', axis: 'D3_PRESENCE', plane: 'SYNC_MICRO', state: 'PROPOSED', evidenceDigest: null },
  { dimension: 'D4', axis: 'D4_THRESHOLD', plane: 'SYNC_MICRO', state: 'PROPOSED', evidenceDigest: null },
  { dimension: 'D5', axis: 'D5_VITALITY', plane: 'SYNC_MICRO', state: 'PROPOSED', evidenceDigest: null },
  { dimension: 'D6', axis: 'D6_FLOW', plane: 'SYNC_MICRO', state: 'PROPOSED', evidenceDigest: null },
  { dimension: 'D7', axis: 'D7_SHIELD', plane: 'SGI_KERNEL', state: 'PROPOSED', evidenceDigest: null },
  { dimension: 'D8', axis: 'D8_SPINE', plane: 'SGI_KERNEL', state: 'PROPOSED', evidenceDigest: null },
  { dimension: 'D9', axis: 'D9_COMPUTE', plane: 'SGI_KERNEL', state: 'PROPOSED', evidenceDigest: null },
  { dimension: 'D10', axis: 'D10_SKIN', plane: 'SGI_KERNEL', state: 'PROPOSED', evidenceDigest: null },
  { dimension: 'D11', axis: 'D11_BODY', plane: 'ASYNC_MACRO', state: 'PROPOSED', evidenceDigest: null },
  { dimension: 'D12', axis: 'D12_SPIRIT', plane: 'ASYNC_MACRO', state: 'PROPOSED', evidenceDigest: null },
  { dimension: 'D13', axis: 'D13_SOUL', plane: 'ASYNC_MACRO', state: 'PROPOSED', evidenceDigest: null },
]);
