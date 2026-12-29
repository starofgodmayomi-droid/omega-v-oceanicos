import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import Fastify from 'fastify';
import { OlokunMemoryStore, registerOkunRoutes } from '../../dist/okun-os-route.js';

function createOkunTestServer(initialToken?: string) {
  const dir = mkdtempSync(join(tmpdir(), 'omega-okun-gate-'));
  const store = new OlokunMemoryStore(join(dir, 'okun.db'));
  let activeToken = initialToken;
  const app = Fastify();

  registerOkunRoutes(
    app,
    store,
    (reply, status, error, extra = {}) => reply.status(status).send({ error, ...extra }),
    { approvalTokenResolver: () => activeToken },
  );

  return {
    app,
    store,
    setToken(next?: string) {
      activeToken = next;
    },
    async cleanup() {
      await app.close();
      store.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

test('POST /v1/okun/execute binds idempotency keys to exact approval token digest and enforces token freshness on replay', async () => {
  const ctx = createOkunTestServer('alpha-live-secret-token');
  const payload = {
    intent: 'Settle balanced supplier treasury payout',
    basin: 'money',
    domain: 'commerce',
    mode: 'live_gated',
    impact: 'high_impact',
    artifactKind: 'audit_log',
    ledgerEntries: [
      { account: 'treasury_ngn', debit_minor: 50000, credit_minor: 0, currency: 'NGN' },
      { account: 'supplier_payable', debit_minor: 0, credit_minor: 50000, currency: 'NGN' },
    ],
  };

  try {
    await ctx.app.ready();

    // 1. Authorized execution creates the idempotency record
    const firstRes = await ctx.app.inject({
      method: 'POST',
      url: '/v1/okun/execute',
      headers: {
        'idempotency-key': 'okun-live-key-1',
        'x-approval-token': 'alpha-live-secret-token',
      },
      payload,
    });
    assert.equal(firstRes.statusCode, 200);
    const firstBody = firstRes.json();
    assert.equal(firstBody.status, 'VERIFIED');
    assert.equal(firstBody.replayed, false);

    // 2. Wrong non-empty approval token reusing the same Idempotency-Key MUST fail closed (409), never replay VERIFIED
    const wrongTokenReplay = await ctx.app.inject({
      method: 'POST',
      url: '/v1/okun/execute',
      headers: {
        'idempotency-key': 'okun-live-key-1',
        'x-approval-token': 'forged-or-wrong-token',
      },
      payload,
    });
    assert.equal(wrongTokenReplay.statusCode, 409);
    assert.equal(wrongTokenReplay.json().error, 'IDEMPOTENCY_CONFLICT');
    assert.equal(wrongTokenReplay.json().status, 'DIVERGENT');

    // 3. Missing approval token reusing the same Idempotency-Key MUST also fail closed (409)
    const missingTokenReplay = await ctx.app.inject({
      method: 'POST',
      url: '/v1/okun/execute',
      headers: { 'idempotency-key': 'okun-live-key-1' },
      payload,
    });
    assert.equal(missingTokenReplay.statusCode, 409);
    assert.equal(missingTokenReplay.json().error, 'IDEMPOTENCY_CONFLICT');

    // 4. Legitimate caller with unchanged matching token still replays cleanly
    const validReplay = await ctx.app.inject({
      method: 'POST',
      url: '/v1/okun/execute',
      headers: {
        'idempotency-key': 'okun-live-key-1',
        'x-approval-token': '  alpha-live-secret-token  ',
      },
      payload,
    });
    assert.equal(validReplay.statusCode, 200);
    const validBody = validReplay.json();
    assert.equal(validBody.status, 'VERIFIED');
    assert.equal(validBody.replayed, true);
    assert.equal(validBody.cycleId, firstBody.cycleId);

    // 5. After server approval token rotates or is cleared, replay fails closed (403 APPROVAL_TOKEN_STALE)
    ctx.setToken('rotated-newer-token');
    const rotatedReplay = await ctx.app.inject({
      method: 'POST',
      url: '/v1/okun/execute',
      headers: {
        'idempotency-key': 'okun-live-key-1',
        'x-approval-token': 'alpha-live-secret-token',
      },
      payload,
    });
    assert.equal(rotatedReplay.statusCode, 403);
    assert.equal(rotatedReplay.json().error, 'APPROVAL_TOKEN_STALE');
    assert.equal(rotatedReplay.json().status, 'NOT_EXECUTED');
  } finally {
    await ctx.cleanup();
  }
});

test('POST /v1/okun/execute and GET /v1/okun/compress fail closed on non-boolean externalMutation, duplicate headers, and array queries', async () => {
  const ctx = createOkunTestServer('alpha-live-secret-token');

  try {
    await ctx.app.ready();

    const badExtMutation = await ctx.app.inject({
      method: 'POST',
      url: '/v1/okun/execute',
      payload: {
        intent: 'Inspect external mutation validation',
        externalMutation: 'true',
      },
    });
    assert.equal(badExtMutation.statusCode, 400);
    assert.equal(badExtMutation.json().error, 'INVALID_EXTERNAL_MUTATION');
    assert.equal(badExtMutation.json().status, 'DIVERGENT');

    const dupApproval = await ctx.app.inject({
      method: 'POST',
      url: '/v1/okun/execute',
      headers: {
        'x-approval-token': ['first-token', 'second-token'],
      },
      payload: {
        intent: 'Reject ambiguous approval header arrays',
        mode: 'live_gated',
      },
    });
    assert.equal(dupApproval.statusCode, 400);
    assert.equal(dupApproval.json().error, 'INVALID_APPROVAL_TOKEN');

    const dupIdem = await ctx.app.inject({
      method: 'POST',
      url: '/v1/okun/execute',
      headers: {
        'idempotency-key': ['key-a', 'key-b'],
      },
      payload: {
        intent: 'Reject ambiguous idempotency header arrays',
      },
    });
    assert.equal(dupIdem.statusCode, 400);
    assert.equal(dupIdem.json().error, 'INVALID_IDEMPOTENCY_KEY');

    const badCompressQuery = await ctx.app.inject({
      method: 'GET',
      url: '/v1/okun/compress?intent=a&intent=b',
    });
    assert.equal(badCompressQuery.statusCode, 400);
    assert.equal(badCompressQuery.json().error, 'INVALID_OKUN_QUERY');
    assert.equal(badCompressQuery.json().status, 'DIVERGENT');
  } finally {
    await ctx.cleanup();
  }
});
