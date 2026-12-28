/**
 * Ω∞v — one chain law, two memories.
 *
 * Both KAI memories are the same machine: an append-only, hash-chained JSONL
 * record that degrades closed when a line is tampered with or unreadable. They
 * differ only in what an entry means and which fields it carries:
 *
 *   journal  — every verdict, including DIVERGENT / UNKNOWN / NOT_EXECUTED
 *   Σ        — only drops OMEGA already judged VERIFIED
 *
 * So the chain lives here once, and each memory supplies its own kind, genesis,
 * entry fields and field-level validation. The law is shared; the meaning is not.
 */
import { createHash, randomUUID } from 'node:crypto';
import { appendFileSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';

/** The fields every chained entry carries, whatever memory it belongs to. */
export interface KaiChainEntryFields<TKind extends string> {
  readonly kind: TKind;
  readonly id: string;
  readonly timestamp: string;
  readonly sequence: number;
  readonly previousHash: string;
  readonly hash: string;
}

export type KaiChainEntry<TDraft extends object, TKind extends string> = TDraft & KaiChainEntryFields<TKind>;

export interface KaiChainSpec<TDraft extends object, TKind extends string> {
  readonly kind: TKind;
  readonly genesis: string;
  readonly idPrefix: string;
  readonly maxEntries: number;
  readonly degradedMessage: string;
  readonly capacityMessage: string;
  /** Field-level check for one parsed line; chain position is checked by the store. */
  readonly validate: (entry: KaiChainEntry<TDraft, TKind>) => boolean;
}

const hashEntry = <TDraft extends object, TKind extends string>(
  entry: Omit<KaiChainEntry<TDraft, TKind>, 'hash'>,
): string => createHash('sha256').update(JSON.stringify(entry)).digest('hex');

export class FileKaiChainStore<TDraft extends object, TKind extends string> {
  private entries: KaiChainEntry<TDraft, TKind>[];
  private integrity = true;

  constructor(
    private readonly path: string,
    private readonly spec: KaiChainSpec<TDraft, TKind>,
  ) {
    this.entries = this.load();
  }

  append(draft: TDraft): KaiChainEntry<TDraft, TKind> {
    if (!this.integrity) throw new Error(this.spec.degradedMessage);
    if (this.entries.length >= this.spec.maxEntries) throw new Error(this.spec.capacityMessage);
    const previousHash = this.entries.at(-1)?.hash ?? this.spec.genesis;
    const unsigned = {
      ...draft,
      kind: this.spec.kind,
      id: `${this.spec.idPrefix}-${randomUUID()}`,
      timestamp: new Date().toISOString(),
      sequence: this.entries.length + 1,
      previousHash,
    } as Omit<KaiChainEntry<TDraft, TKind>, 'hash'>;
    const entry = { ...unsigned, hash: hashEntry(unsigned) } as KaiChainEntry<TDraft, TKind>;
    if (this.path !== ':memory:') {
      mkdirSync(dirname(this.path), { recursive: true, mode: 0o700 });
      appendFileSync(this.path, `${JSON.stringify(entry)}\n`, { encoding: 'utf8', flag: 'a', mode: 0o600 });
    }
    this.entries.push(entry);
    return entry;
  }

  all(): readonly KaiChainEntry<TDraft, TKind>[] {
    return [...this.entries];
  }

  /** Most recent entries first, bounded so a list surface stays finite. */
  recent(limit: number): readonly KaiChainEntry<TDraft, TKind>[] {
    const bounded = Number.isInteger(limit) && limit > 0 ? Math.min(limit, this.spec.maxEntries) : 20;
    return this.entries.slice(-bounded).reverse();
  }

  height(): number {
    return this.entries.length;
  }

  verifyIntegrity(): boolean {
    return this.integrity;
  }

  private load(): KaiChainEntry<TDraft, TKind>[] {
    if (this.path === ':memory:') return [];
    let raw: string;
    try {
      raw = readFileSync(this.path, 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
      this.integrity = false;
      return [];
    }
    const loaded: KaiChainEntry<TDraft, TKind>[] = [];
    let previousHash = this.spec.genesis;
    try {
      for (const line of raw.split('\n')) {
        if (!line.trim()) continue;
        const parsed = JSON.parse(line) as KaiChainEntry<TDraft, TKind>;
        const { hash, ...unsigned } = parsed;
        if (
          parsed.kind !== this.spec.kind ||
          parsed.sequence !== loaded.length + 1 ||
          parsed.previousHash !== previousHash ||
          !this.spec.validate(parsed) ||
          hashEntry(unsigned) !== hash
        ) {
          this.integrity = false;
          return [];
        }
        previousHash = hash;
        loaded.push(parsed);
      }
    } catch {
      this.integrity = false;
      return [];
    }
    return loaded;
  }
}
