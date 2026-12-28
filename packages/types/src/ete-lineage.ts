export type EteteLineageRecordState =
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
  readonly state: EteteLineageRecordState;
  readonly evidenceDigest: string | null;
  readonly observedAt: string | null;
  readonly verifiedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
};

export type EteteLineageProposal = {
  readonly houseId: string;
  readonly consentId: string;
  readonly kind: EteteLineageRecord['kind'];
  readonly ciphertext: string;
};

export type PresenceSessionState =
  | 'OBSERVED'
  | 'VERIFIED'
  | 'UNKNOWN'
  | 'DIVERGENT';

export type PresenceSession = {
  readonly id: string;
  readonly houseId: string;
  readonly consentId: string;
  readonly presenceState: PresenceSessionState;
  readonly attentionFocus: string;
  readonly evidenceDigest: string | null;
  readonly startedAt: string;
  readonly endedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
};
