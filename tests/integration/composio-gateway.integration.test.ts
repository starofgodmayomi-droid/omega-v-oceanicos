import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../apps/api/dist/index.js';
import { redactComposioData } from '../../apps/api/dist/composio-gateway.js';

const config = {
  apiKey: 'composio-test-key-never-return-this',
  userId: 'oceanicos-test-user',
  connectedAccounts: { github: 'ca_github_test', notion: 'ca_notion_test' },
  toolkitVersions: { github: '20261115_00', notion: '20261115_00' },
};

const admitted = () => ({
  authorityVerified: true,
  policySatisfied: true,
  approvalVerified: false,
});

const jsonResponse = (payload: unknown, status = 200) =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json' },
  });

test('redactComposioData preserves provider-controlled __proto__ keys without mutating prototypes', () => {
  const providerData = JSON.parse(
    '{"safe":"value","__proto__":{"polluted":true},"nested":{"__proto__":{"polluted":true}}}'
  ) as Record<string, unknown>;
  const redacted = redactComposioData(providerData) as Record<string, unknown>;
  const nested = redacted.nested as Record<string, unknown>;

  assert.equal(Object.getPrototypeOf(redacted), null);
  assert.equal(Object.getPrototypeOf(nested), null);
  assert.equal(Object.prototype.hasOwnProperty.call(redacted, '__proto__'), true);
  assert.equal(Object.getPrototypeOf(redacted['__proto__']), null);
  assert.equal(Object.getPrototypeOf(nested['__proto__']), null);
  assert.deepEqual(redacted['__proto__'], Object.assign(Object.create(null), { polluted: true }));
  assert.deepEqual(nested['__proto__'], Object.assign(Object.create(null), { polluted: true }));
  assert.equal(({} as { polluted?: boolean }).polluted, undefined);
});

test('Composio read gateway enforces per-tool argument contracts before calling upstream provider', async () => {
  let calls = 0;
  const fetchMock: typeof fetch = async () => {
    calls += 1;
    return jsonResponse({ successful: true, data: {} });
  };
  const app = createApp(':memory:', false, {
    composioGatewayConfig: config,
    composioFetch: fetchMock,
    connectorAdmissionEvidence: admitted,
  });

  try {
    const invalidPayloads = [
      { toolSlug: 'GITHUB_GET_A_REPOSITORY', arguments: { owner: 'owner', repo: 'repo', extra: true } },
      { toolSlug: 'GITHUB_GET_A_REPOSITORY', arguments: { owner: 'owner' } },
      { toolSlug: 'GITHUB_LIST_BRANCHES', arguments: { owner: 'owner', repo: 'repo', per_page: '100' } },
      { toolSlug: 'NOTION_FETCH_ALL_BLOCK_CONTENTS', arguments: { recursive: true } },
      { toolSlug: 'NOTION_FETCH_ALL_BLOCK_CONTENTS', arguments: { block_id: 'page-id', page_url: 'https://example.com' } },
      { toolSlug: 'GITHUB_CREATE_AN_ISSUE', arguments: { title: 'unsafe' } },
    ];

    for (const payload of invalidPayloads) {
      const result = await app.inject({
        method: 'POST',
        url: '/v1/omega/composio/read',
        payload,
      });
      assert.equal(result.statusCode, 400);
      assert.ok(
        ['INVALID_COMPOSIO_ARGUMENTS', 'COMPOSIO_TOOL_NOT_ALLOWLISTED'].includes(result.json().error)
      );
    }

    assert.equal(calls, 0);
  } finally {
    await app.close();
  }
});

test('Composio read gateway keeps valid provider responses UNKNOWN and redacts nested secrets', async () => {
  let calls = 0;
  const fetchMock: typeof fetch = async () => {
    calls += 1;
    return jsonResponse({
      successful: true,
      data: {
        repository: { full_name: 'owner/repo', private: true },
        access_token: 'must-not-escape',
        nested: { api_key: 'also-secret', title: 'safe' },
      },
    });
  };
  const app = createApp(':memory:', false, {
    composioGatewayConfig: config,
    composioFetch: fetchMock,
    connectorAdmissionEvidence: admitted,
  });

  try {
    const result = await app.inject({
      method: 'POST',
      url: '/v1/omega/composio/read',
      payload: {
        toolSlug: 'GITHUB_GET_A_REPOSITORY',
        arguments: { owner: 'owner', repo: 'repo' },
      },
    });
    assert.equal(result.statusCode, 200);
    const body = result.json();
    assert.equal(body.status, 'UNKNOWN');
    assert.equal(body.result.access_token, '[REDACTED]');
    assert.equal(body.result.nested.api_key, '[REDACTED]');
    assert.equal(body.result.repository.full_name, 'owner/repo');
    assert.match(body.evidenceHash, /^[0-9a-f]{64}$/);
    assert.equal(calls, 1);
  } finally {
    await app.close();
  }
});

test('Composio read gateway cancels an oversized streaming response before exceeding 64 KiB', async () => {
  let cancelled = false;
  const fetchMock: typeof fetch = async () =>
    new Response(
      new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new Uint8Array(64 * 1024 + 1));
        },
        cancel() {
          cancelled = true;
        },
      }),
      { headers: { 'content-type': 'application/json' } },
    );
  const app = createApp(':memory:', false, {
    composioGatewayConfig: config,
    composioFetch: fetchMock,
    connectorAdmissionEvidence: admitted,
  });

  try {
    const result = await app.inject({
      method: 'POST',
      url: '/v1/omega/composio/read',
      payload: { toolSlug: 'GITHUB_GET_A_REPOSITORY', arguments: { owner: 'owner', repo: 'repo' } },
    });
    assert.equal(result.statusCode, 200);
    assert.equal(result.json().status, 'UNKNOWN');
    assert.ok(result.json().observation.issues.includes('COMPOSIO_RESPONSE_TOO_LARGE'));
    assert.equal(cancelled, true);
  } finally {
    await app.close();
  }
});
