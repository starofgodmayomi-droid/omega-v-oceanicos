/**
 * Ω∞v KAI memory — the append-only, hash-chained record of what the body observed.
 *
 * A KAI entry is evidence that a bounded loop ran and what it concluded. It is
 * not proof of external reality, not authority to act, and not durable across a
 * destroyed volume. `status` is the OMEGA verdict for that loop, preserved
 * exactly — a DIVERGENT or UNKNOWN drop is remembered as such, never upgraded.
 *
 * The chain itself is shared with Σ (`kai-chain-store.ts`); this module only
 * declares what a journal entry means.
 */
import { FileKaiChainStore, type KaiChainEntryFields } from './kai-chain-store.js';

export const KAI_MEMORY_KIND = 'OMEGA_KAI_MEMORY' as const;
export const KAI_MEMORY_STATUSES = ['VERIFIED', 'DIVERGENT', 'UNKNOWN', 'NOT_EXECUTED'] as const;
export type KaiMemoryStatus = (typeof KAI_MEMORY_STATUSES)[number];
export const KAI_AUTHORITY_LEVELS = ['READ_ONLY', 'BOUNDED', 'AUTONOMOUS'] as const;
export type KaiAuthorityLevel = (typeof KAI_AUTHORITY_LEVELS)[number];

export interface KaiMemoryDraft {
  readonly intent: string;
  readonly evidenceHash: string;
  readonly status: KaiMemoryStatus;
  readonly authorityLevel: KaiAuthorityLevel;
  readonly expectedOutcome?: string;
  readonly reason?: string;
}

export type KaiMemoryEntry = KaiMemoryDraft & KaiChainEntryFields<typeof KAI_MEMORY_KIND>;

const GENESIS = 'omega-kai-memory-genesis-v1';
const MAX_JOURNAL_ENTRIES = 5000;

export class FileKaiMemoryStore extends FileKaiChainStore<KaiMemoryDraft, typeof KAI_MEMORY_KIND> {
  constructor(path: string) {
    super(path, {
      kind: KAI_MEMORY_KIND,
      genesis: GENESIS,
      idPrefix: 'kai-memory',
      maxEntries: MAX_JOURNAL_ENTRIES,
      degradedMessage: 'kai memory journal integrity is degraded',
      capacityMessage: 'kai memory journal capacity exhausted',
      validate: (entry) =>
        KAI_MEMORY_STATUSES.includes(entry.status) &&
        KAI_AUTHORITY_LEVELS.includes(entry.authorityLevel) &&
        typeof entry.intent === 'string' &&
        typeof entry.evidenceHash === 'string',
    });
  }
}
