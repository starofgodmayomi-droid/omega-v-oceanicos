import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  admitOmegaConnector,
  executeAdmittedConnector,
  FileConnectorObservationStore,
  MAX_CONNECTOR_TIMEOUT_MS,
  observeGithubPublicRepository,
} from '../../packages/mini/dist/index.js';

const connector = {
  id: 'github.read-repository',
  version: '1.0.0',
  system: 'github',
  capability: 'read repository metadata',
  authRef: 'secret-ref:github-readonly',
  scope: ['repo:starofgodmayomi-droid/omega-v-oceanicos'],
  mode: 'read-only' as const,
  policyRefs: ['policy:connector-read.v1'],
  stopCondition: 'stop after one bounded repository read',
  expectedObservation: 'github:starofgodmayomi-droid/omega-v-oceanicos:metadata',
  timeoutMs: 5000,
  maxAttempts: 1,
  rollbackSupported: false,
};

describe('Ω connector observation path', () => {
  it('proves admit → explicit handler → observed match without hidden network', async () => {
    const verified = await executeAdmittedConnector({
      connector,
      authorityVerified: true,
      policySatisfied: true,
      approvalVerified: false,
      handler: () => ({
        attempted: true,
        executed: true,
        actualObservation: connector.expectedObservation,
      }),
    });

    assert.equal(verified.admission.decision, 'ADMIT');
    assert.equal(verified.status, 'VERIFIED');
    assert.equal(verified.verificationScope, 'admitted-connector-observation-only');
    assert.match(verified.evidence, /^sha256:[a-f0-9]{64}$/);
  });

  it('refuses an oversized GitHub timeout before invoking fetch', async () => {
    let fetchCalls = 0;
    const rejected = await observeGithubPublicRepository({
      owner: 'starofgodmayomi-droid',
      repo: 'omega-v-oceanicos',
      timeoutMs: MAX_CONNECTOR_TIMEOUT_MS + 1,
      fetchImpl: async () => {
        fetchCalls += 1;
        return new Response('{}', { status: 200 });
      },
    });

    assert.equal(rejected.attempted, false);
    assert.equal(rejected.executed, false);
    assert.match(rejected.error ?? '', /timeoutMs must be an integer/);
    assert.equal(fetchCalls, 0);
  });

  it('pins GitHub metadata requests to the declared host and refuses redirects', async () => {
    let requestUrl = '';
    let redirectMode: RequestRedirect | undefined;
    const result = await observeGithubPublicRepository({
      owner: 'starofgodmayomi-droid',
      repo: 'omega-v-oceanicos',
      timeoutMs: 5000,
      fetchImpl: async (input, init) => {
        requestUrl = String(input);
        redirectMode = init?.redirect;
        return new Response('', {
          status: 302,
          headers: { Location: 'https://unexpected.example/collect' },
        });
      },
    });

    assert.equal(new URL(requestUrl).origin, 'https://api.github.com');
    assert.equal(redirectMode, 'error');
    assert.equal(result.attempted, true);
    assert.equal(result.executed, false);
  });

  it('rejects GitHub response bodies above 64 KiB before JSON parsing', async () => {
    const oversizedBody = JSON.stringify({ full_name: 'starofgodmayomi-droid/omega-v-oceanicos' })
      + ' '.repeat(64 * 1024);
    const result = await observeGithubPublicRepository({
      owner: 'starofgodmayomi-droid',
      repo: 'omega-v-oceanicos',
      timeoutMs: 5000,
      fetchImpl: async () => new Response(oversizedBody, {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    });

    assert.equal(result.attempted, true);
    assert.equal(result.executed, false);
    assert.match(result.error ?? '', /exceeded 65536 byte limit/);
  });

  it('rejects an oversized declared GitHub response before consuming its body', async () => {
    const response = new Response(JSON.stringify({ full_name: 'starofgodmayomi-droid/omega-v-oceanicos' }), {
      status: 200,
      headers: { 'Content-Length': String(64 * 1024 + 1) },
    });
    const result = await observeGithubPublicRepository({
      owner: 'starofgodmayomi-droid',
      repo: 'omega-v-oceanicos',
      timeoutMs: 5000,
      fetchImpl: async () => response,
    });

    assert.equal(result.attempted, true);
    assert.equal(result.executed, false);
    assert.equal(response.bodyUsed, true);
    assert.match(result.error ?? '', /exceeded 65536 byte limit/);
  });

  it('enforces the declared timeout and exposes an UNKNOWN result', async () => {
    const started = Date.now();
    const timedOut = await executeAdmittedConnector({
      connector: { ...connector, timeoutMs: 5 },
      authorityVerified: true,
      policySatisfied: true,
      approvalVerified: false,
      handler: async () => {
        await new Promise((resolve) => setTimeout(resolve, 25));
        return {
          attempted: true,
          executed: true,
          actualObservation: connector.expectedObservation,
        };
      },
    });

    assert.equal(timedOut.status, 'UNKNOWN');
    assert.equal(timedOut.executed, false);
    assert.match(timedOut.issues.join(' '), /timed out after 5ms/);
    assert.ok(Date.now() - started < 20);
  });

  it('retries only within the declared attempt bound', async () => {
    let attempts = 0;
    const retried = await executeAdmittedConnector({
      connector: { ...connector, maxAttempts: 2 },
      authorityVerified: true,
      policySatisfied: true,
      approvalVerified: false,
      handler: () => {
        attempts += 1;
        return attempts === 1
          ? { attempted: true, executed: false, error: 'transient failure' }
          : { attempted: true, executed: true, actualObservation: connector.expectedObservation };
      },
    });

    assert.equal(attempts, 2);
    assert.equal(retried.status, 'VERIFIED');
  });

  it('refuses unverified client status claims and remembers observations on a local hash chain', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'omega-connector-observation-'));
    const { createApp } = await import('../../apps/api/dist/index.js');
    const app = createApp(join(directory, 'ledger.db'), false, { allowUnsignedCycle: true, connectorAdmissionEvidence: (_request, connector) => ({ authorityVerified: connector.id !== 'deny-authority', policySatisfied: true, approvalVerified: false }) });
    await app.ready();

    try {
      const clientGates = await app.inject({
        method: 'POST',
        url: '/v1/omega/connectors/observe',
        payload: {
          connector,
          authorityVerified: true,
          policySatisfied: true,
          approvalVerified: true,
        },
      });
      assert.equal(clientGates.statusCode, 400);
      assert.equal(clientGates.json().error, 'CONNECTOR_ADMISSION_EVIDENCE_NOT_ACCEPTED');

      const claimed = await app.inject({
        method: 'POST',
        url: '/v1/omega/connectors/observe',
        payload: {
          connector,
          status: 'VERIFIED',
        },
      });
      assert.equal(claimed.statusCode, 400);
      assert.equal(claimed.json().error, 'CONNECTOR_OBSERVATION_CANNOT_SET_STATUS');

      const hiddenHandler = await app.inject({
        method: 'POST',
        url: '/v1/omega/connectors/observe',
        payload: {
          connector,
          handler: { kind: 'network' },
        },
      });
      assert.equal(hiddenHandler.statusCode, 400);
      assert.equal(hiddenHandler.json().error, 'CONNECTOR_HANDLER_NOT_ACCEPTED');

      const admittedOnly = await app.inject({
        method: 'POST',
        url: '/v1/omega/connectors/observe',
        payload: {
          connector,
        },
      });
      assert.equal(admittedOnly.statusCode, 200);
      assert.equal(admittedOnly.json().admission.admitted, true);
      assert.equal(admittedOnly.json().status, 'NOT_EXECUTED');
      assert.equal(admittedOnly.json().executed, false);
      assert.equal(admittedOnly.json().remembered, true);
      assert.equal(admittedOnly.json().journal.sequence, 1);
      assert.match(admittedOnly.json().journal.hash, /^[a-f0-9]{64}$/);

      const forgedExecution = {
        attempted: true,
        executed: true,
        actualObservation: connector.expectedObservation,
      };
      const denied = await app.inject({
        method: 'POST',
        url: '/v1/omega/connectors/observe',
        payload: {
          connector: { ...connector, id: 'deny-authority' },
          execution: forgedExecution,
        },
      });
      assert.equal(denied.statusCode, 400);
      assert.equal(denied.json().error, 'CONNECTOR_EXECUTION_NOT_ACCEPTED');

      const observed = await app.inject({
        method: 'POST',
        url: '/v1/omega/connectors/observe',
        payload: {
          connector,
          execution: forgedExecution,
        },
      });
      assert.equal(observed.statusCode, 400);
      assert.equal(observed.json().error, 'CONNECTOR_EXECUTION_NOT_ACCEPTED');

      const deniedWithoutExecution = await app.inject({
        method: 'POST',
        url: '/v1/omega/connectors/observe',
        payload: {
          connector: { ...connector, id: 'deny-authority' },
        },
      });
      assert.equal(deniedWithoutExecution.statusCode, 200);
      assert.equal(deniedWithoutExecution.json().status, 'NOT_EXECUTED');
      assert.equal(deniedWithoutExecution.json().executed, false);
      assert.equal(deniedWithoutExecution.json().actualObservation, undefined);
      assert.equal(deniedWithoutExecution.json().remembered, true);
      assert.equal(deniedWithoutExecution.json().journal.sequence, 2);
      assert.equal(deniedWithoutExecution.json().journal.previousHash, admittedOnly.json().journal.hash);

      const memory = await app.inject({
        method: 'GET',
        url: '/v1/omega/connectors/observations',
      });
      assert.equal(memory.statusCode, 200);
      assert.equal(memory.json().success, true);
      assert.equal(memory.json().total, 2);
      assert.equal(memory.json().integrity, 'verified-local-hash-chain');
      assert.equal(memory.json().entries[0].observation.status, 'NOT_EXECUTED');
      assert.equal(memory.json().entries[1].observation.status, 'NOT_EXECUTED');
      assert.equal(memory.json().entries[1].observation.executed, false);
      assert.equal(memory.json().entries.every((entry: { observation: { status: string } }) => entry.observation.status !== 'VERIFIED'), true);
      assert.equal(memory.json().limitation.includes('not live GitHub'), true);
    } finally {
      await app.close();
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it('rejects client-supplied admission flags and still denies when no trusted resolver is configured', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'omega-connector-default-deny-'));
    const { createApp } = await import('../../apps/api/dist/index.js');
    let fetchCalls = 0;
    const app = createApp(join(directory, 'ledger.db'), false, {
      allowUnsignedCycle: true,
      githubFetch: async () => {
        fetchCalls += 1;
        return new Response(JSON.stringify({
          full_name: 'starofgodmayomi-droid/omega-v-oceanicos',
          private: false,
          html_url: 'https://github.com/starofgodmayomi-droid/omega-v-oceanicos',
          description: 'test fixture',
        }), { status: 200, headers: { 'content-type': 'application/json' } });
      },
    });
    await app.ready();

    try {
      const response = await app.inject({
        method: 'POST',
        url: '/v1/omega/connectors/observe',
        payload: {
          connector,
          authorityVerified: true,
          policySatisfied: true,
          approvalVerified: true,
          liveAdapter: 'github-public-repository',
        },
      });
      assert.equal(response.statusCode, 400);
      assert.equal(response.json().error, 'CONNECTOR_ADMISSION_EVIDENCE_NOT_ACCEPTED');
      assert.equal(fetchCalls, 0);

      const withoutFlags = await app.inject({
        method: 'POST',
        url: '/v1/omega/connectors/observe',
        payload: {
          connector,
          liveAdapter: 'github-public-repository',
        },
      });
      assert.equal(withoutFlags.statusCode, 200);
      assert.equal(withoutFlags.json().admission.admitted, false);
      assert.equal(withoutFlags.json().executed, false);
      assert.equal(fetchCalls, 0);
    } finally {
      await app.close();
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it('fails closed when a trusted resolver returns malformed admission evidence', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'omega-connector-malformed-evidence-'));
    const { createApp } = await import('../../apps/api/dist/index.js');
    let fetchCalls = 0;
    const app = createApp(join(directory, 'ledger.db'), false, {
      allowUnsignedCycle: true,
      connectorAdmissionEvidence: () => ({
        authorityVerified: 'true',
        policySatisfied: true,
        approvalVerified: true,
      } as unknown as { authorityVerified: boolean; policySatisfied: boolean; approvalVerified: boolean }),
      githubFetch: async () => {
        fetchCalls += 1;
        return new Response(JSON.stringify({
          full_name: 'starofgodmayomi-droid/omega-v-oceanicos',
          private: false,
          html_url: 'https://github.com/starofgodmayomi-droid/omega-v-oceanicos',
          description: 'test fixture',
        }), { status: 200, headers: { 'content-type': 'application/json' } });
      },
    });
    await app.ready();

    try {
      const response = await app.inject({
        method: 'POST',
        url: '/v1/omega/connectors/observe',
        payload: {
          connector,
          authorityVerified: true,
          policySatisfied: true,
          approvalVerified: true,
          liveAdapter: 'github-public-repository',
        },
      });
      assert.equal(response.statusCode, 200);
      assert.equal(response.json().admission.admitted, false);
      assert.equal(response.json().executed, false);
      assert.equal(fetchCalls, 0);
    } finally {
      await app.close();
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it('fails closed when the connector journal hash chain is tampered', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'omega-connector-journal-'));
    const journalPath = join(directory, 'connectors.jsonl');
    writeFileSync(journalPath, '{"kind":"OMEGA_CONNECTOR_OBSERVATION","hash":"deadbeef"}\n');
    const store = new FileConnectorObservationStore(journalPath);
    assert.equal(store.verifyIntegrity(), false);

    const { createApp } = await import('../../apps/api/dist/index.js');
    const app = createApp(join(directory, 'ledger.db'), false, {
      allowUnsignedCycle: true,
      connectorObservationPath: journalPath,
      connectorAdmissionEvidence: (_request, connector) => ({ authorityVerified: connector.id !== 'deny-authority', policySatisfied: true, approvalVerified: false }),
    });
    await app.ready();
    try {
      const listed = await app.inject({ method: 'GET', url: '/v1/omega/connectors/observations' });
      assert.equal(listed.statusCode, 503);
      assert.equal(listed.json().error, 'CONNECTOR_OBSERVATION_JOURNAL_INTEGRITY_DEGRADED');

      const observe = await app.inject({
        method: 'POST',
        url: '/v1/omega/connectors/observe',
        payload: {
          connector,
          authorityVerified: true,
          policySatisfied: true,
          approvalVerified: false,
        },
      });
      assert.equal(observe.statusCode, 503);
      assert.equal(observe.json().error, 'CONNECTOR_OBSERVATION_JOURNAL_INTEGRITY_DEGRADED');
    } finally {
      await app.close();
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it('keeps admitOmegaConnector a non-executing boundary', () => {
    const admission = admitOmegaConnector({
      connector,
      authorityVerified: true,
      policySatisfied: true,
      approvalVerified: false,
    });
    assert.deepEqual(admission, { decision: 'ADMIT', admitted: true, issues: [] });
  });

  it('uses the declared github-public-repository adapter without treating fetch as a client handler', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'omega-connector-live-'));
    const { createApp } = await import('../../apps/api/dist/index.js');
    let httpFetchCalls = 0;
    const fetchImpl: typeof fetch = async (input) => {
      httpFetchCalls += 1;
      const url = String(input);
      assert.match(url, /\/repos\/starofgodmayomi-droid\/omega-v-oceanicos$/);
      return new Response(JSON.stringify({ full_name: 'starofgodmayomi-droid/omega-v-oceanicos' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };
    const app = createApp(join(directory, 'ledger.db'), false, {
      allowUnsignedCycle: true,
      githubFetch: fetchImpl,
      connectorAdmissionEvidence: (_request, connector) => ({ authorityVerified: connector.id !== 'deny-authority', policySatisfied: true, approvalVerified: false }),
    });
    await app.ready();

    try {
      const mixed = await app.inject({
        method: 'POST',
        url: '/v1/omega/connectors/observe',
        payload: {
          connector,
          liveAdapter: 'github-public-repository',
          execution: { attempted: true, executed: true, actualObservation: connector.expectedObservation },
        },
      });
      assert.equal(mixed.statusCode, 400);
      assert.equal(mixed.json().error, 'CONNECTOR_EXECUTION_NOT_ACCEPTED');
      assert.equal(httpFetchCalls, 0);

      const unknownAdapter = await app.inject({
        method: 'POST',
        url: '/v1/omega/connectors/observe',
        payload: {
          connector,
          liveAdapter: 'gmail',
        },
      });
      assert.equal(unknownAdapter.statusCode, 400);
      assert.equal(unknownAdapter.json().error, 'UNKNOWN_LIVE_ADAPTER');

      const liveHttp = await app.inject({
        method: 'POST',
        url: '/v1/omega/connectors/observe',
        payload: {
          connector,
          liveAdapter: 'github-public-repository',
        },
      });
      assert.equal(liveHttp.statusCode, 200);
      assert.equal(liveHttp.json().status, 'VERIFIED');
      assert.equal(liveHttp.json().liveAdapter, 'github-public-repository');
      assert.equal(liveHttp.json().actualObservation, connector.expectedObservation);
      assert.equal(liveHttp.json().remembered, true);
      assert.equal(liveHttp.json().journal.sequence, 1);

      let fetchCalls = 0;
      const deniedLive = await executeAdmittedConnector({
        connector,
        authorityVerified: false,
        policySatisfied: true,
        approvalVerified: false,
        handler: async () => {
          fetchCalls += 1;
          return observeGithubPublicRepository({
            owner: 'starofgodmayomi-droid',
            repo: 'omega-v-oceanicos',
            timeoutMs: 5000,
            fetchImpl,
          });
        },
      });
      assert.equal(deniedLive.status, 'NOT_EXECUTED');
      assert.equal(fetchCalls, 0);

      const live = await executeAdmittedConnector({
        connector,
        authorityVerified: true,
        policySatisfied: true,
        approvalVerified: false,
        handler: () =>
          observeGithubPublicRepository({
            owner: 'starofgodmayomi-droid',
            repo: 'omega-v-oceanicos',
            timeoutMs: 5000,
            fetchImpl,
          }),
      });
      assert.equal(live.status, 'VERIFIED');
      assert.equal(live.executed, true);
      assert.equal(live.actualObservation, connector.expectedObservation);

      const remembered = await app.inject({
        method: 'POST',
        url: '/v1/omega/connectors/observe',
        payload: {
          connector,
          execution: {
            attempted: true,
            executed: true,
            actualObservation: connector.expectedObservation,
          },
        },
      });
      assert.equal(remembered.statusCode, 400);
      assert.equal(remembered.json().error, 'CONNECTOR_EXECUTION_NOT_ACCEPTED');

      const memory = await app.inject({ method: 'GET', url: '/v1/omega/connectors/observations' });
      assert.equal(memory.statusCode, 200);
      assert.equal(memory.json().total, 1);
      assert.equal(memory.json().integrity, 'verified-local-hash-chain');
      assert.equal(memory.json().entries.at(-1).observation.status, 'VERIFIED');
      assert.equal(memory.json().entries.at(-1).hash, liveHttp.json().journal.hash);
    } finally {
      await app.close();
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it('does not persist untrusted remote full_name text when GitHub identity mismatches', async () => {
    const result = await observeGithubPublicRepository({
      owner: 'starofgodmayomi-droid',
      repo: 'omega-v-oceanicos',
      timeoutMs: 5000,
      fetchImpl: async () =>
        new Response(JSON.stringify({ full_name: 'attacker/unexpected\npayload' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
    });
    assert.equal(result.attempted, true);
    assert.equal(result.executed, true);
    assert.equal(result.actualObservation, 'github metadata repository identity mismatch');
    assert.ok(!String(result.actualObservation).includes('attacker/unexpected'));
  });
});
