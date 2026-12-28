import { createHash, randomUUID } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';

export type LocalEmbeddingRecord = {
  id: string;
  timestamp: string;
  text: string;
  model: string;
  embedding: number[];
  sha256: string;
  previousSha256: string | null;
};

export type LocalEmbeddingSearchResult = LocalEmbeddingRecord & {
  score: number;
};

export type LocalEmbeddingOptions = {
  origin?: string;
  model?: string;
  fetchImpl?: typeof fetch;
};

const MAX_EMBEDDING_RESPONSE_BYTES = 256 * 1024;
const MAX_EMBEDDING_VECTOR_DIMENSIONS = 8_192;

const canonicalJson = (value: unknown): string =>
  JSON.stringify(value);

async function readBoundedResponseText(response: Response): Promise<string> {
  const declaredLength = Number(response.headers.get('content-length'));
  if (Number.isFinite(declaredLength) && declaredLength > MAX_EMBEDDING_RESPONSE_BYTES) {
    throw new Error('OLLAMA_EMBED_RESPONSE_TOO_LARGE');
  }
  if (!response.body) throw new Error('OLLAMA_EMBED_INVALID_RESPONSE');
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_EMBEDDING_RESPONSE_BYTES) {
        await reader.cancel();
        throw new Error('OLLAMA_EMBED_RESPONSE_TOO_LARGE');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export class LocalEmbeddingMemory {
  private readonly origin: string;
  private readonly model: string;
  private readonly fetchImpl: typeof fetch;
  private readonly records: LocalEmbeddingRecord[] = [];

  constructor(private readonly path: string = ':memory:', options: LocalEmbeddingOptions = {}) {
    this.origin = (options.origin || 'http://127.0.0.1:11434').replace(/\/$/, '');
    this.model = options.model || 'nomic-embed-text';
    this.fetchImpl = options.fetchImpl || fetch;
    if (this.path !== ':memory:' && existsSync(this.path)) this.load();
  }

  private load(): void {
    if (this.path === ':memory:') return;
    const raw = readFileSync(this.path, 'utf8');
    for (const line of raw.split('\n')) {
      if (!line.trim()) continue;
      try {
        const record = JSON.parse(line) as LocalEmbeddingRecord;
        if (
          typeof record.id === 'string' &&
          typeof record.timestamp === 'string' &&
          typeof record.text === 'string' &&
          typeof record.model === 'string' &&
          Array.isArray(record.embedding) &&
          typeof record.sha256 === 'string'
        ) {
          this.records.push(record);
        }
      } catch {
        // Preserve the append-only file while skipping a malformed record.
      }
    }
  }

  private tip(): LocalEmbeddingRecord | null {
    return this.records.length > 0 ? this.records[this.records.length - 1] : null;
  }

  private async embed(text: string): Promise<number[]> {
    const res = await this.fetchImpl(`${this.origin}/api/embed`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model: this.model, input: text }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`OLLAMA_EMBED_HTTP_${res.status}`);
    let data: { embeddings?: unknown };
    try {
      data = JSON.parse(await readBoundedResponseText(res)) as { embeddings?: unknown };
    } catch (error) {
      if (error instanceof Error && error.message === 'OLLAMA_EMBED_RESPONSE_TOO_LARGE') throw error;
      throw new Error('OLLAMA_EMBED_INVALID_RESPONSE');
    }
    if (!Array.isArray(data.embeddings) || data.embeddings.length !== 1) {
      throw new Error('OLLAMA_EMBED_INVALID_RESPONSE');
    }
    const first = data.embeddings[0];
    if (!Array.isArray(first) || first.length === 0 || first.length > MAX_EMBEDDING_VECTOR_DIMENSIONS) {
      throw new Error('OLLAMA_EMBED_INVALID_VECTOR');
    }
    if (!first.every((value) => typeof value === 'number' && Number.isFinite(value))) {
      throw new Error('OLLAMA_EMBED_INVALID_VECTOR');
    }
    return first as number[];
  }

  async append(text: string): Promise<LocalEmbeddingRecord> {
    const clean = text.trim();
    if (!clean) throw new Error('EMBEDDING_TEXT_REQUIRED');
    if (clean.length > 20_000) throw new Error('EMBEDDING_TEXT_TOO_LONG');
    const embedding = await this.embed(clean);
    const previousSha256 = this.tip()?.sha256 ?? null;
    const timestamp = new Date().toISOString();
    const unsigned: {
      id: string;
      timestamp: string;
      text: string;
      model: string;
      embedding: number[];
      previousSha256: string | null;
    } = {
      id: randomUUID(),
      timestamp,
      text: clean,
      model: this.model,
      embedding,
      previousSha256,
    };
    const sha256 = createHash('sha256').update(canonicalJson(unsigned)).digest('hex');
    const record: LocalEmbeddingRecord = { ...unsigned, sha256 };
    this.records.push(record);
    if (this.path !== ':memory:') {
      mkdirSync(dirname(this.path), { recursive: true });
      appendFileSync(this.path, `${JSON.stringify(record)}\n`, 'utf8');
    }
    return record;
  }

  async search(text: string, limit = 5): Promise<LocalEmbeddingSearchResult[]> {
    const clean = text.trim();
    if (!clean) throw new Error('EMBEDDING_QUERY_REQUIRED');
    const embedding = await this.embed(clean);
    const bounded = Math.min(Math.max(Math.trunc(limit) || 5, 1), 50);
    return this.records
      .map((record) => ({ ...record, score: cosineSimilarity(embedding, record.embedding) }))
      .sort((a, b) => b.score - a.score || b.timestamp.localeCompare(a.timestamp))
      .slice(0, bounded);
  }

  all(): LocalEmbeddingRecord[] {
    return [...this.records];
  }

  verifyIntegrity(): { valid: boolean; height: number; brokenAt: number | null } {
    let previousSha256: string | null = null;
    for (let i = 0; i < this.records.length; i += 1) {
      const record = this.records[i];
      if (record.previousSha256 !== previousSha256) {
        return { valid: false, height: this.records.length, brokenAt: i };
      }
      const unsigned: {
        id: string;
        timestamp: string;
        text: string;
        model: string;
        embedding: number[];
        previousSha256: string | null;
      } = {
        id: record.id,
        timestamp: record.timestamp,
        text: record.text,
        model: record.model,
        embedding: record.embedding,
        previousSha256: record.previousSha256,
      };
      const expected = createHash('sha256').update(canonicalJson(unsigned)).digest('hex');
      if (record.sha256 !== expected) {
        return { valid: false, height: this.records.length, brokenAt: i };
      }
      previousSha256 = record.sha256;
    }
    return { valid: true, height: this.records.length, brokenAt: null };
  }
}
