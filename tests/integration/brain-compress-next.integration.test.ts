import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  MAX_OBSERVED_FILE_BYTES,
  askBrainForNextCompression,
  buildCompressNextQuestion,
  observeHouseCompressionState,
} from '../../scripts/lib/brain-compress-next.ts';

const fixture = (): { root: string; big: string } => {
  const root = mkdtempSync(join(tmpdir(), 'brain-compress-next-'));
  execFileSync('git', ['-C', root, 'init', '-q']);
  writeFileSync(join(root, 'small.txt'), 'folded surface\n');
  const big = 'big.jpg';
  writeFileSync(join(root, big), Buffer.alloc(MAX_OBSERVED_FILE_BYTES + 1024, 7));
  execFileSync('git', ['-C', root, 'add', '-A']);
  return { root, big };
};

const jsonResponse = (body: unknown): Response =>
  new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });

test('no brain listening fails closed: UNREACHABLE, no answer, nothing permitted', async () => {
  const { root, big } = fixture();
  try {
    const report = await askBrainForNextCompression({
      root,
      brainUrl: 'http://127.0.0.1:1',
      fetchImpl: (async () => {
        throw new Error('ECONNREFUSED');
      }) as unknown as typeof fetch,
    });
    assert.equal(report.brain.status, 'UNREACHABLE');
    assert.equal(report.brain.provenance, 'NONE');
    assert.equal(report.brain.answer, null);
    assert.equal(report.brain.verified, false);
    assert.equal(report.brain.permission, 'NOT_EXECUTED');
    assert.deepEqual(
      report.candidates.map((candidate) => candidate.path),
      [big],
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('an answering brain is recorded verbatim and stays an unverified opinion', async () => {
  const { root, big } = fixture();
  const seen: Array<{ url: string; body: string | null }> = [];
  const fetchImpl = (async (input: string | URL, init?: RequestInit) => {
    const url = String(input);
    seen.push({ url, body: typeof init?.body === 'string' ? init.body : null });
    if (url.endsWith('/api/tags')) {
      return jsonResponse({ models: [{ name: 'qwen2.5:0.5b', model: 'qwen2.5:0.5b' }] });
    }
    return jsonResponse({ response: `  Compress ${big} next, because it is the largest named surface.  ` });
  }) as unknown as typeof fetch;
  try {
    const report = await askBrainForNextCompression({
      root,
      brainUrl: 'http://brain.test:11434',
      fetchImpl,
    });
    assert.equal(report.brain.status, 'ANSWERED');
    assert.equal(report.brain.provenance, 'LOCAL_OLLAMA');
    assert.equal(report.brain.model, 'qwen2.5:0.5b');
    assert.equal(
      report.brain.answer,
      `Compress ${big} next, because it is the largest named surface.`,
    );
    assert.equal(report.brain.verified, false);
    assert.equal(report.brain.permission, 'NOT_EXECUTED');
    assert.match(report.question, new RegExp(big));
    assert.match(report.question, /Do not claim that anything was compressed/);
    const generate = seen.find((call) => call.url.endsWith('/api/generate'));
    assert.ok(generate?.body, 'the question was posted to the local brain');
    assert.match(generate.body, /"stream":false/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a brain with no model installed reports MODEL_MISSING instead of inventing an answer', async () => {
  const { root } = fixture();
  const fetchImpl = (async () => jsonResponse({ models: [] })) as unknown as typeof fetch;
  try {
    const report = await askBrainForNextCompression({ root, fetchImpl });
    assert.equal(report.brain.status, 'MODEL_MISSING');
    assert.equal(report.brain.answer, null);
    assert.equal(report.brain.error, 'NO_MODEL_INSTALLED');
    assert.equal(report.brain.permission, 'NOT_EXECUTED');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('the question states the observation ceiling and names only what was not folded', () => {
  const { root, big } = fixture();
  try {
    const state = observeHouseCompressionState(root);
    assert.equal(state.tracked, 2);
    assert.deepEqual(
      state.overCeiling.map((candidate) => candidate.path),
      [big],
    );
    assert.equal(state.overCeiling[0].bytes, MAX_OBSERVED_FILE_BYTES + 1024);
    assert.match(state.overCeiling[0].digest, /^[0-9a-f]{64}$/);
    const question = buildCompressNextQuestion(state);
    assert.match(question, /1 named but not folded/);
    assert.match(question, /256 KB observation ceiling/);
    assert.match(question, new RegExp(big));
    assert.doesNotMatch(question, /small\.txt/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
