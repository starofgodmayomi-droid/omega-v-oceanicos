import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import { createApp, operatorIdentityAllowed, parseCorsOrigins } from '../../apps/api/dist/index.js';

test('production readiness fails closed without attestation and encrypted persistence', async (t) => {
  const originalEnvironment = { ...process.env };
  const directory = mkdtempSync(join(tmpdir(), 'omega-production-readiness-'));
  let app: ReturnType<typeof createApp> | null = null;
  // Close SQLite handles before rmSync so Windows does not EPERM on open file descriptors.
  t.after(async () => {
    await app?.close();
    process.env = originalEnvironment;
    rmSync(directory, { recursive: true, force: true });
  });

  process.env.NODE_ENV = 'production';
  process.env.OMEGA_AUTH_MODE = 'required';
  process.env.OMEGA_READ_TOKEN = 'read-token';
  process.env.OMEGA_ADMIN_TOKEN = 'admin-token';
  process.env.OMEGA_PERSISTENCE = 'on';
  delete process.env.OMEGA_SIGNING_KEY;
  delete process.env.OMEGA_PERSISTENCE_KEY;

  app = createApp(join(directory, 'ledger.db'), false);

  const health = await app.inject({ method: 'GET', url: '/health' });
  assert.equal(health.statusCode, 503);
  assert.equal(health.json().readiness, 'degraded');
  assert.equal(health.json().checks.deployment, 'degraded');
  assert.equal(health.json().policy.persistenceEncryption, 'disabled');
});

test('production readiness is ready with required auth, attestation, and encryption', async (t) => {
  const originalEnvironment = { ...process.env };
  const directory = mkdtempSync(join(tmpdir(), 'omega-production-ready-'));
  let app: ReturnType<typeof createApp> | null = null;
  // Close SQLite handles before rmSync so Windows does not EPERM on open file descriptors.
  t.after(async () => {
    await app?.close();
    process.env = originalEnvironment;
    rmSync(directory, { recursive: true, force: true });
  });

  process.env.NODE_ENV = 'production';
  process.env.OMEGA_AUTH_MODE = 'required';
  process.env.OMEGA_READ_TOKEN = 'read-token';
  process.env.OMEGA_ADMIN_TOKEN = 'admin-token';
  process.env.OMEGA_SIGNING_KEY = 'signing-key-012345678901234567890123456789';
  process.env.OMEGA_PERSISTENCE = 'on';
  process.env.OMEGA_PERSISTENCE_KEY = 'persistence-key-012345678901234567890123456789';

  app = createApp(join(directory, 'ledger.db'), false);

  const health = await app.inject({ method: 'GET', url: '/health' });
  assert.equal(health.statusCode, 200);
  assert.equal(health.json().readiness, 'ready');
  assert.equal(health.json().checks.deployment, 'ready');
  assert.equal(health.json().policy.persistenceEncryption, 'aes-256-gcm');
});

test('required authentication CORS boundary', async (t) => {
  const originalEnvironment = { ...process.env };
  t.after(() => {
    process.env = originalEnvironment;
  });

  assert.equal(parseCorsOrigins(undefined, 'local'), '*');
  assert.equal(parseCorsOrigins(undefined, 'required'), false);
  assert.deepEqual(parseCorsOrigins('https://dashboard.example, https://ops.example', 'required'), [
    'https://dashboard.example',
    'https://ops.example',
  ]);
  assert.throws(
    () => parseCorsOrigins('*', 'required'),
    /OMEGA_CORS_ORIGINS must use explicit origins/
  );
  assert.throws(
    () => parseCorsOrigins('dashboard.example', 'required'),
    /OMEGA_CORS_ORIGINS contains an invalid origin/
  );

  process.env.NODE_ENV = 'production';
  process.env.OMEGA_AUTH_MODE = 'required';
  process.env.OMEGA_READ_TOKEN = 'read-token';
  process.env.OMEGA_ADMIN_TOKEN = 'admin-token';
  process.env.OMEGA_CORS_ORIGINS = 'https://dashboard.example';
  process.env.OMEGA_PERSISTENCE = 'off';

  const app = createApp(':memory:', false);
  t.after(async () => {
    await app.close();
  });

  const preflight = await app.inject({
    method: 'OPTIONS',
    url: '/v1/ecosystem/status',
    headers: {
      origin: 'https://dashboard.example',
      'access-control-request-method': 'GET',
    },
  });
  assert.notEqual(preflight.statusCode, 401);
  assert.equal(preflight.headers['access-control-allow-origin'], 'https://dashboard.example');

  const unauthenticatedRead = await app.inject({
    method: 'GET',
    url: '/v1/ecosystem/status',
    headers: { origin: 'https://dashboard.example' },
  });
  assert.equal(unauthenticatedRead.statusCode, 401);
  assert.deepEqual(unauthenticatedRead.json(), {
    success: false,
    error: 'READ_ACCESS_REQUIRED',
  });

  assert.equal(operatorIdentityAllowed(undefined, []), true);
  assert.equal(operatorIdentityAllowed('operator-a', [], true), false);
  assert.equal(operatorIdentityAllowed('operator-a', ['operator-a'], true), true);
  assert.equal(operatorIdentityAllowed('operator-b', ['operator-a'], true), false);

  process.env.OMEGA_ADMIN_OPERATOR_ALLOWLIST = 'trusted-operator';
  delete process.env.OMEGA_ADMIN_REQUIRE_ALLOWLIST;
  const adminHeaders = { authorization: 'Bearer admin-token' };
  const bodyOnlyRevocation = await app.inject({
    method: 'POST',
    url: '/attest/revoke',
    headers: adminHeaders,
    payload: {
      attestationId: 'att-allowlist-body-only',
      reason: 'body identity must not substitute',
      revokedBy: 'trusted-operator',
    },
  });
  assert.equal(bodyOnlyRevocation.statusCode, 403);
  assert.equal(bodyOnlyRevocation.json().error, 'ADMIN_OPERATOR_NOT_ALLOWED');

  const headerWinsRevocation = await app.inject({
    method: 'POST',
    url: '/attest/revoke',
    headers: { ...adminHeaders, 'x-omega-operator-id': 'trusted-operator' },
    payload: {
      attestationId: 'att-allowlist-header-wins',
      reason: 'the validated request identity is the audit actor',
      revokedBy: 'forged-body-operator',
    },
  });
  assert.equal(headerWinsRevocation.statusCode, 201);
  assert.equal(headerWinsRevocation.json().data.revokedBy, 'trusted-operator');

  for (const url of ['/persistence/acknowledge', '/persistence/reencrypt']) {
    const bodyOnlyOperator = await app.inject({
      method: 'POST',
      url,
      headers: adminHeaders,
      payload: { operatorId: 'trusted-operator', reason: 'body identity must not substitute' },
    });
    assert.equal(bodyOnlyOperator.statusCode, 403);
    assert.equal(bodyOnlyOperator.json().error, 'ADMIN_OPERATOR_NOT_ALLOWED');
  }

  delete process.env.OMEGA_ADMIN_OPERATOR_ALLOWLIST;
  process.env.OMEGA_ADMIN_REQUIRE_ALLOWLIST = 'on';
  const requiredWithoutList = await app.inject({
    method: 'POST',
    url: '/attest/revoke',
    headers: { ...adminHeaders, 'x-omega-operator-id': 'trusted-operator' },
    payload: { attestationId: 'att-strict-no-list', reason: 'missing configured allowlist' },
  });
  assert.equal(requiredWithoutList.statusCode, 403);
  assert.equal(requiredWithoutList.json().error, 'ADMIN_OPERATOR_NOT_ALLOWED');

  process.env.OMEGA_ADMIN_OPERATOR_ALLOWLIST = 'trusted-operator';
  const listedHeader = await app.inject({
    method: 'POST',
    url: '/persistence/reencrypt',
    headers: { ...adminHeaders, 'x-omega-operator-id': 'trusted-operator' },
    payload: { reason: 'authorized identity reaches readiness gate' },
  });
  assert.equal(listedHeader.statusCode, 409);
  assert.equal(listedHeader.json().error, 'PERSISTENCE_REENCRYPTION_NOT_READY');
});

test('required authentication enforces read vs admin boundaries on /v1/omega/* routes without mutating state on denial', async (t) => {
  const originalEnvironment = { ...process.env };
  t.after(() => {
    process.env = originalEnvironment;
  });

  process.env.NODE_ENV = 'production';
  process.env.OMEGA_AUTH_MODE = 'required';
  process.env.OMEGA_READ_TOKEN = 'read-token';
  process.env.OMEGA_ADMIN_TOKEN = 'admin-token';
  process.env.OMEGA_CORS_ORIGINS = 'https://dashboard.example';
  process.env.OMEGA_PERSISTENCE = 'off';

  const app = createApp(':memory:', false);
  t.after(async () => {
    await app.close();
  });
  await app.ready();

  const readHeaders = { authorization: 'Bearer read-token' };
  const adminHeaders = { authorization: 'Bearer admin-token' };

  for (const url of [
    '/v1/omega/workers',
    '/v1/omega/commands',
    '/v1/omega/events',
    '/v1/omega/connectors/observations',
  ]) {
    const anonGet = await app.inject({ method: 'GET', url });
    assert.equal(anonGet.statusCode, 401, `anonymous GET ${url} must be 401`);
    assert.equal(anonGet.json().error, 'READ_ACCESS_REQUIRED');

    const readGet = await app.inject({ method: 'GET', url, headers: readHeaders });
    assert.equal(readGet.statusCode, 200, `read GET ${url} must succeed`);
  }

  const blockedWorkerAttempts = [undefined, readHeaders];
  for (const headers of blockedWorkerAttempts) {
    const res = await app.inject({
      method: 'POST',
      url: '/v1/omega/workers/register',
      headers,
      payload: { workerId: 'unauthorized-worker', capabilities: ['PROBE'] },
    });
    assert.equal(res.statusCode, 401);
    assert.equal(res.json().error, 'ADMIN_ACCESS_REQUIRED');
  }

  const workersAfterDenied = await app.inject({
    method: 'GET',
    url: '/v1/omega/workers',
    headers: readHeaders,
  });
  assert.equal(workersAfterDenied.statusCode, 200);
  assert.deepEqual(workersAfterDenied.json().activeWorkers, []);

  for (const headers of blockedWorkerAttempts) {
    const res = await app.inject({
      method: 'POST',
      url: '/v1/omega/commands',
      headers,
      payload: {
        intent: 'unauthorized command attempt',
        requestedBy: 'attacker',
        workers: ['observer'],
        idempotencyKey: 'unauth-cmd-1',
      },
    });
    assert.equal(res.statusCode, 401);
    assert.equal(res.json().error, 'ADMIN_ACCESS_REQUIRED');
  }

  const commandsBeforeAdmin = await app.inject({
    method: 'GET',
    url: '/v1/omega/commands',
    headers: readHeaders,
  });
  assert.equal(commandsBeforeAdmin.statusCode, 200);
  assert.deepEqual(commandsBeforeAdmin.json().commands, []);

  const created = await app.inject({
    method: 'POST',
    url: '/v1/omega/commands',
    headers: adminHeaders,
    payload: {
      intent: 'admin auth boundary verification command',
      requestedBy: 'admin-operator',
      workers: ['observer'],
      idempotencyKey: 'admin-cmd-auth-1',
    },
  });
  assert.equal(created.statusCode, 201);
  const commandId = created.json().command.commandId;
  assert.equal(created.json().command.status, 'PROPOSED');

  for (const transition of ['admit', 'approve', 'execute', 'lease-execute']) {
    for (const headers of blockedWorkerAttempts) {
      const res = await app.inject({
        method: 'POST',
        url: `/v1/omega/commands/${commandId}/${transition}`,
        headers,
        payload: {},
      });
      assert.equal(res.statusCode, 401, `${transition} must reject non-admin requests`);
      assert.equal(res.json().error, 'ADMIN_ACCESS_REQUIRED');
    }
  }

  const inspectedAfterDenied = await app.inject({
    method: 'GET',
    url: `/v1/omega/commands/${commandId}`,
    headers: readHeaders,
  });
  assert.equal(inspectedAfterDenied.statusCode, 200);
  assert.equal(inspectedAfterDenied.json().command.status, 'PROPOSED');
});

test('SAOS flow route reflects live ledger count and marks offline runtimes UNKNOWN', async (t) => {
  const ledger = JSON.parse(readFileSync('kai_ledger.json', 'utf8')) as { entries: unknown[] };
  const offlineApp = createApp(':memory:', false, {
    saosOptions: {
      probeRuntime: async () => ({
        companionOnline: false,
        ollamaOnline: false,
        companionUrl: 'http://127.0.0.1:8088',
        llmBaseUrl: 'http://127.0.0.1:11434',
      }),
    },
  });
  t.after(async () => offlineApp.close());

  const offlineRes = await offlineApp.inject({ method: 'GET', url: '/v1/saos/flow' });
  assert.equal(offlineRes.statusCode, 200);
  const offlineBody = offlineRes.json();
  assert.equal(offlineBody.status, 'UNKNOWN');
  const offlineEnv = new Map<string, any>(offlineBody.saos.topology.environments.map((e: any) => [e.id, e]));
  assert.equal(offlineEnv.get('llm').status, 'UNKNOWN');
  assert.equal(offlineEnv.get('bridges').status, 'UNKNOWN');
  assert.equal(offlineEnv.get('ledger').status, 'VERIFIED');
  assert.ok(offlineEnv.get('ledger').target.includes(`${ledger.entries.length} receipts`));
  assert.equal(offlineBody.saos.housePositioning.find((h: any) => h.tier === 'Breath').status, 'UNKNOWN');

  const onlineApp = createApp(':memory:', false, {
    saosOptions: {
      probeRuntime: async () => ({
        companionOnline: true,
        ollamaOnline: true,
        companionUrl: 'http://127.0.0.1:8088',
        llmBaseUrl: 'http://127.0.0.1:11434',
      }),
    },
  });
  t.after(async () => onlineApp.close());

  const onlineRes = await onlineApp.inject({ method: 'GET', url: '/v1/saos/flow' });
  assert.equal(onlineRes.statusCode, 200);
  const onlineBody = onlineRes.json();
  assert.equal(onlineBody.status, 'VERIFIED');
  const onlineEnv = new Map<string, any>(onlineBody.saos.topology.environments.map((e: any) => [e.id, e]));
  assert.equal(onlineEnv.get('llm').status, 'VERIFIED');
  assert.equal(onlineEnv.get('bridges').status, 'VERIFIED');
  assert.equal(onlineBody.saos.housePositioning.find((h: any) => h.tier === 'Breath').status, 'VERIFIED');
});
