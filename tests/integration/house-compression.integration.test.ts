import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import { createApp } from '../../apps/api/dist/index.js';
import { computeOutboxKaiHash } from '../../packages/worker/src/async-outbox.ts';

const withApp = async (fn: (app: ReturnType<typeof createApp>) => Promise<void>) => {
  const directory = mkdtempSync(join(tmpdir(), 'omega-house-compression-'));
  const app = createApp(join(directory, 'ledger.db'), false, { allowUnsignedCycle: true });
  try {
    await app.ready();
    await fn(app);
  } finally {
    await app.close();
    rmSync(directory, { recursive: true, force: true });
  }
};

test('house compression observes the ring from disk and names one unexecuted upgrade', async () => {
  await withApp(async (app) => {
    const response = await app.inject({ method: 'GET', url: '/v1/ecosystem/equation/house' });
    assert.equal(response.statusCode, 200);
    const body = response.json();
    assert.equal(body.status, 'COMPRESSED');
    assert.equal(body.remembered, 7);
    assert.equal(body.reconciliation, 'VERIFIED');
    assert.equal(body.halt, null);
    assert.match(body.digest, /^[a-f0-9]{64}$/);
    assert.equal(body.upgrade.execution, 'NOT_EXECUTED');
    assert.equal(body.upgrade.selected.kind, 'review-verified-repo');
    assert.equal(body.upgrade.selected.evidenceHash, body.digest);
    assert.equal(body.compression.digest, body.digest);
    assert.equal(body.compression.memory.length, 7);
  });
});

test('house compression expands losslessly and refuses a tampered digest', async () => {
  await withApp(async (app) => {
    const house = (await app.inject({ method: 'GET', url: '/v1/ecosystem/equation/house' })).json();
    const expanded = await app.inject({
      method: 'POST',
      url: '/v1/ecosystem/equation/expand',
      payload: { compression: house.compression },
    });
    assert.equal(expanded.statusCode, 200);
    const expansion = expanded.json();
    assert.equal(expansion.status, 'EXPANDED');
    assert.equal(expansion.digestMatches, true);
    assert.equal(expansion.entries.length, 7);
    assert.deepEqual(
      expansion.entries.map((entry: { path: string }) => entry.path),
      house.surfaces.map((surface: { path: string }) => surface.path),
    );

    const tampered = await app.inject({
      method: 'POST',
      url: '/v1/ecosystem/equation/expand',
      payload: { compression: { ...house.compression, digest: '0'.repeat(64) } },
    });
    assert.equal(tampered.statusCode, 400);
    assert.equal(tampered.json().issues[0].code, 'DIGEST_MISMATCH');
  });
});

test('async outbox guard answers fail-closed and never sends an item', async () => {
  await withApp(async (app) => {
    const content = { id: 'outbox-1', origin: 'D11_CIVIC', intent: 'Route a surplus signal', consent: true };
    const valid = { ...content, kaiHash: computeOutboxKaiHash(content) };
    const response = await app.inject({
      method: 'POST',
      url: '/v1/oceanicos/outbox/guard',
      payload: {
        items: [
          valid,
          { id: 'no-consent', origin: 'D12_SPIRIT', intent: 'x', consent: false },
          { ...valid, id: 'tampered', intent: 'changed after hashing' },
        ],
      },
    });
    assert.equal(response.statusCode, 200);
    const body = response.json();
    assert.equal(body.status, 'GUARDED');
    assert.equal(body.execution, 'NOT_EXECUTED');
    assert.equal(body.accepted, 1);
    assert.deepEqual(
      body.rejected.map((entry: { id: string; reason: string }) => [entry.id, entry.reason]),
      [['no-consent', 'CONSENT_MISSING'], ['tampered', 'KAI_HASH_MISMATCH']],
    );

    const invalid = await app.inject({ method: 'POST', url: '/v1/oceanicos/outbox/guard', payload: { items: 'not-an-array' } });
    assert.equal(invalid.statusCode, 400);
    assert.equal(invalid.json().issues[0].code, 'INVALID_INPUT');
  });
});
