export type CivicOutboxStatus =
  | 'NOT_EXECUTED'
  | 'QUEUED'
  | 'BLOCKED_UNKNOWN'
  | 'BLOCKED_DIVERGENT';

export type ConsentGateOutboxRecord = {
  id: string;
  dimension: 'D6_FLOW';
  payloadCiphertext: string;
  consentVerified: boolean;
  soulEvidenceVerified: boolean;
  status: CivicOutboxStatus;
  transport: 'NONE';
};

export class ConsentGateOutbox {
  private readonly records = new Map<string, ConsentGateOutboxRecord>();

  enqueue(input: {
    id: string;
    payloadCiphertext: string;
    consentVerified: boolean;
    soulEvidenceVerified: boolean;
  }): ConsentGateOutboxRecord {
    if (!input.id.trim()) throw new Error('OUTBOX_ID_REQUIRED');
    if (!input.payloadCiphertext.trim()) throw new Error('OUTBOX_CIPHERTEXT_REQUIRED');

    const status: CivicOutboxStatus =
      input.consentVerified === false || input.soulEvidenceVerified === false
        ? 'BLOCKED_DIVERGENT'
        : input.consentVerified !== true || input.soulEvidenceVerified !== true
          ? 'BLOCKED_UNKNOWN'
          : 'QUEUED';

    const record: ConsentGateOutboxRecord = {
      id: input.id,
      dimension: 'D6_FLOW',
      payloadCiphertext: input.payloadCiphertext,
      consentVerified: input.consentVerified,
      soulEvidenceVerified: input.soulEvidenceVerified,
      status,
      transport: 'NONE',
    };
    this.records.set(input.id, record);
    return record;
  }

  send(id: string): ConsentGateOutboxRecord | undefined {
    const record = this.records.get(id);
    if (!record) return undefined;
    return {
      ...record,
      status: 'NOT_EXECUTED',
    };
  }

  list(): readonly ConsentGateOutboxRecord[] {
    return Array.from(this.records.values());
  }
}
