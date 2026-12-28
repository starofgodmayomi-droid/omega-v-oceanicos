import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import { createApp } from '../../apps/api/dist/index.js';
import {
  API_ROUTE_INVENTORY,
  parseApiRouteContract,
  validateApiRouteInventory,
} from '../../apps/api/src/route-contract.ts';

test('compiled API registers every inventoried method/path pair', async () => {
  validateApiRouteInventory();
  const directory = mkdtempSync(join(tmpdir(), 'omega-api-route-contract-'));
  const app = createApp(join(directory, 'ledger.db'), false, { allowUnsignedCycle: true });

  try {
    await app.ready();
    const missing = API_ROUTE_INVENTORY.filter((contract) => {
      const { method, path } = parseApiRouteContract(contract);
      return !app.hasRoute({ method, url: path });
    });

    assert.deepEqual(missing, [], `missing compiled routes: ${missing.join(', ')}`);
    assert.ok(API_ROUTE_INVENTORY.length > 0);
  } finally {
    await app.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('local action surface answers fail-closed instead of 404', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'omega-local-actions-'));
  const app = createApp(join(directory, 'ledger.db'), false, { allowUnsignedCycle: true });

  try {
    await app.ready();
    const list = await app.inject({ method: 'GET', url: '/v1/local-actions' });
    assert.equal(list.statusCode, 200);
    const listBody = list.json();
    assert.equal(listBody.enabled, false);
    assert.deepEqual(listBody.actions, []);
    assert.equal(listBody.execution, 'NOT_EXECUTED');

    const runs = await app.inject({ method: 'GET', url: '/v1/local-actions/runs' });
    assert.equal(runs.statusCode, 200);
    assert.deepEqual(runs.json().runs, []);

    // No run endpoint exists: a caller cannot execute a local action.
    assert.equal(app.hasRoute({ method: 'POST', url: '/v1/local-actions/:actionId/run' }), false);
  } finally {
    await app.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('oceanicos delta gate answers fail-closed and never executes', async () => {
  const { computeKaiHash } = await import('../../packages/types/src/oceanic-os.ts');
  const directory = mkdtempSync(join(tmpdir(), 'omega-oceanicos-delta-'));
  const app = createApp(join(directory, 'ledger.db'), false, { allowUnsignedCycle: true });
  const envelope = (overrides: Record<string, unknown> = {}) => {
    const content: Record<string, unknown> = {
      intent: 'Observe the water flow',
      observation: 'pressure steady',
      consent: true,
      dignitySafe: true,
      authority: 'HUMAN',
      ...overrides,
    };
    return { ...content, kaiHash: computeKaiHash(content) };
  };

  try {
    await app.ready();

    const verified = await app.inject({ method: 'POST', url: '/v1/oceanicos/delta', payload: envelope() });
    assert.equal(verified.statusCode, 200);
    assert.equal(verified.json().status, 'VERIFIED');
    assert.equal(verified.json().execution, 'NOT_EXECUTED');
    assert.equal(verified.json().remembered, false);
    assert.equal(verified.json().ledgerMutation, false);

    const tampered = await app.inject({
      method: 'POST',
      url: '/v1/oceanicos/delta',
      payload: { ...envelope(), observation: 'pressure spiked' },
    });
    assert.equal(tampered.statusCode, 422);
    assert.equal(tampered.json().error, 'DIVERGENT');

    const noHash = await app.inject({
      method: 'POST',
      url: '/v1/oceanicos/delta',
      payload: { intent: 'Observe', observation: 'steady', consent: true, dignitySafe: true },
    });
    assert.equal(noHash.statusCode, 503);
    assert.equal(noHash.json().error, 'UNKNOWN');

    const noConsent = await app.inject({
      method: 'POST',
      url: '/v1/oceanicos/delta',
      payload: envelope({ consent: false }),
    });
    assert.equal(noConsent.statusCode, 403);
    assert.equal(noConsent.json().error, 'NOT_EXECUTED');

    const undignified = await app.inject({
      method: 'POST',
      url: '/v1/oceanicos/delta',
      payload: envelope({ dignitySafe: false }),
    });
    assert.equal(undignified.statusCode, 422);
    assert.equal(undignified.json().error, 'DIVERGENT');
  } finally {
    await app.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('route inventory rejects malformed and duplicate method/path contracts', () => {
  assert.throws(() => parseApiRouteContract('PATCH /v1/unsupported'), /invalid API route contract/);
  assert.throws(() => parseApiRouteContract('GET v1/missing-leading-slash'), /invalid API route contract/);
  assert.throws(
    () => validateApiRouteInventory(['GET /health', 'GET /health']),
    /duplicate API route contract: GET \/health/,
  );
});
