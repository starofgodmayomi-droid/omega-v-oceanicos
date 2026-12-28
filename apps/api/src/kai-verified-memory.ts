/**
 * Ω∞v Σ — verified-only memory.
 *
 *   M(t+1) = M(t) ∪ Δ  only when V(Δ) = ⊤,  V ≡ (Expected ≡ Observed)
 *
 * This store is the durable form of that rule. Only a drop OMEGA already judged
 * VERIFIED is ever appended; a DIVERGENT, UNKNOWN or NOT_EXECUTED drop leaves
 * this file byte-identical. That is the difference from the KAI journal, which
 * deliberately keeps every verdict because an audit trail that deletes its own
 * failures is not an audit trail.
 *
 * The chain (append-only, hash-chained, degrades closed) is shared with the
 * journal in `kai-chain-store.ts`; this module only declares what Σ admits.
 */
import { FileKaiChainStore, type KaiChainEntryFields } from './kai-chain-store.js';

export const KAI_VERIFIED_KIND = 'OMEGA_KAI_VERIFIED_MEMORY' as const;
const GENESIS = 'omega-kai-verified-memory-genesis-v1';
const MAX_VERIFIED_ENTRIES = 5000;

export interface KaiVerifiedDraft {
  readonly intent: string;
  readonly evidenceHash: string;
  /** Hash(x) of the verified drop — its identity in Σ. */
  readonly dropHash: string;
}

export type KaiVerifiedEntry = KaiVerifiedDraft & KaiChainEntryFields<typeof KAI_VERIFIED_KIND>;

export class FileKaiVerifiedStore extends FileKaiChainStore<KaiVerifiedDraft, typeof KAI_VERIFIED_KIND> {
  constructor(path: string) {
    super(path, {
      kind: KAI_VERIFIED_KIND,
      genesis: GENESIS,
      idPrefix: 'kai-verified',
      maxEntries: MAX_VERIFIED_ENTRIES,
      degradedMessage: 'verified memory integrity is degraded',
      capacityMessage: 'verified memory capacity exhausted',
      validate: (entry) =>
        typeof entry.intent === 'string' &&
        typeof entry.evidenceHash === 'string' &&
        typeof entry.dropHash === 'string',
    });
  }
}
