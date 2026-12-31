import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createApp } from '../../apps/api/dist/index.js';

const embedFetch = (async (input: string | URL | Request) => {
  const url = String(input);
  if (url.endsWith('/api/tags')) {
    return new Response(JSON.stringify({ models: [{ name: 'nomic-embed-text' }] }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }
  return new Response(JSON.stringify({ embeddings: [[1, 0]] }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}) as typeof fetch;

test('a local Brain RAG write and search stay UNKNOWN', async () => {
  const previous = globalThis.fetch;
  globalThis.fetch = embedFetch;
  const app = createApp(':memory:', false);
  try {
    const status = await app.inject({ method: 'GET', url: '/v1/brain/rag/status' });
    assert.equal(status.statusCode, 200);
    assert.equal(status.json().status, 'UNKNOWN');
    assert.equal(status.json().modelPresent, true);
    assert.equal(status.json().integrity.valid, true);

    const indexed = await app.inject({
      method: 'POST',
      url: '/v1/brain/rag/index',
      payload: { text: 'house water' },
    });
    const indexedBody = indexed.json();
    assert.equal(indexed.statusCode, 201);
    assert.equal(indexedBody.status, 'UNKNOWN');
    assert.equal(indexedBody.execution, 'EXECUTED');
    assert.equal(indexedBody.ledgerMutation, true);
    assert.match(indexedBody.record.sha256, /^[0-9a-f]{64}$/);
    assert.notEqual(indexedBody.status, 'VERIFIED');

    const found = await app.inject({
      method: 'POST',
      url: '/v1/brain/rag/search',
      payload: { query: 'house water' },
    });
    const foundBody = found.json();
    assert.equal(found.statusCode, 200);
    assert.equal(foundBody.status, 'UNKNOWN');
    assert.equal(foundBody.execution, 'NOT_EXECUTED');
    assert.equal(foundBody.ledgerMutation, false);
    assert.equal(foundBody.count, 1);
    assert.equal(foundBody.results[0].text, 'house water');
  } finally {
    globalThis.fetch = previous;
    await app.close();
  }
});

test('a broken Brain RAG chain is DIVERGENT and is not extended', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'oceanicos-rag-api-'));
  const path = join(dir, 'embeddings.jsonl');
  writeFileSync(path, `${JSON.stringify({
    id: 'broken',
    timestamp: '2026-01-01T00:00:00.000Z',
    text: 'tampered',
    model: 'nomic-embed-text',
    embedding: [1, 0],
    sha256: '0'.repeat(64),
    previousSha256: null,
  })}\n`);
  const previous = globalThis.fetch;
  globalThis.fetch = embedFetch;
  const app = createApp(':memory:', false, { embeddingMemoryPath: path });
  try {
    const status = await app.inject({ method: 'GET', url: '/v1/brain/rag/status' });
    assert.equal(status.json().status, 'DIVERGENT');
    assert.equal(status.json().integrity.valid, false);

    const indexed = await app.inject({
      method: 'POST',
      url: '/v1/brain/rag/index',
      payload: { text: 'do not append' },
    });
    assert.equal(indexed.statusCode, 409);
    assert.equal(indexed.json().status, 'DIVERGENT');
    assert.equal(indexed.json().execution, 'NOT_EXECUTED');
    assert.equal(indexed.json().ledgerMutation, false);

    const found = await app.inject({
      method: 'POST',
      url: '/v1/brain/rag/search',
      payload: { query: 'tampered' },
    });
    assert.equal(found.statusCode, 409);
    assert.equal(found.json().status, 'DIVERGENT');
    assert.equal(found.json().count, 0);
    assert.deepEqual(found.json().results, []);
  } finally {
    globalThis.fetch = previous;
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
