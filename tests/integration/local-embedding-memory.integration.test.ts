import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import pkg from '../../packages/remember/dist/index.js';
const { LocalEmbeddingMemory } = pkg as typeof import('../../packages/remember/dist/index.js');

test('local embedding memory appends, hashes, replays, and ranks vectors', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'oceanicos-rag-'));
  const path = join(dir, 'embeddings.jsonl');
  try {
    const vectors: Record<string, number[]> = {
      water: [1, 0],
      river: [0.9, 0.1],
      night: [0, 1],
    };
    const mockFetch = (async (_url: string | URL | Request, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { input: string };
      const embedding = vectors[body.input] ?? [0.5, 0.5];
      return new Response(JSON.stringify({ embeddings: [embedding] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }) as typeof fetch;

    const memory = new LocalEmbeddingMemory(path, {
      origin: 'http://127.0.0.1:11434',
      model: 'nomic-embed-text',
      fetchImpl: mockFetch,
    });
    await memory.append('water');
    await memory.append('night');

    const results = await memory.search('river', 2);
    assert.equal(results.length, 2);
    assert.equal(results[0].text, 'water');
    assert.equal(memory.verifyIntegrity().valid, true);
    assert.equal(memory.verifyIntegrity().height, 2);
    assert.match(readFileSync(path, 'utf8'), /"sha256":"[0-9a-f]{64}"/);

    const replay = new LocalEmbeddingMemory(path, {
      origin: 'http://127.0.0.1:11434',
      model: 'nomic-embed-text',
      fetchImpl: mockFetch,
    });
    assert.equal(replay.verifyIntegrity().valid, true);
    assert.equal(replay.all().length, 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('local embedding memory rejects oversized embedding responses before persistence', async () => {
  const mockFetch = (async () => new Response('x'.repeat(256 * 1024 + 1), { status: 200 })) as typeof fetch;
  const memory = new LocalEmbeddingMemory(':memory:', { fetchImpl: mockFetch });
  await assert.rejects(memory.append('bounded input'), /OLLAMA_EMBED_RESPONSE_TOO_LARGE/);
  assert.equal(memory.all().length, 0);
});

test('local embedding memory rejects vectors above the configured dimension bound', async () => {
  const mockFetch = (async () => new Response(JSON.stringify({ embeddings: [new Array(8_193).fill(0.25)] }), { status: 200 })) as typeof fetch;
  const memory = new LocalEmbeddingMemory(':memory:', { fetchImpl: mockFetch });
  await assert.rejects(memory.append('bounded input'), /OLLAMA_EMBED_INVALID_VECTOR/);
  assert.equal(memory.all().length, 0);
});

test('local embedding memory rejects responses declaring an oversized content length', async () => {
  const mockFetch = (async () => new Response('{}', {
    status: 200,
    headers: { 'content-length': String(256 * 1024 + 1) },
  })) as typeof fetch;
  const memory = new LocalEmbeddingMemory(':memory:', { fetchImpl: mockFetch });
  await assert.rejects(memory.append('bounded input'), /OLLAMA_EMBED_RESPONSE_TOO_LARGE/);
  assert.equal(memory.all().length, 0);
});

test('local embedding memory rejects ambiguous multiple-vector provider responses', async () => {
  const mockFetch = (async () => new Response(JSON.stringify({
    embeddings: [[1, 0], [0, 1]],
  }), { status: 200 })) as typeof fetch;
  const memory = new LocalEmbeddingMemory(':memory:', { fetchImpl: mockFetch });
  await assert.rejects(memory.append('bounded input'), /OLLAMA_EMBED_INVALID_RESPONSE/);
  assert.equal(memory.all().length, 0);
});
