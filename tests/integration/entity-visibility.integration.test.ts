import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../apps/api/dist/index.js';
import {
  ENTITY_BODY,
  ENTITY_VISIBILITY_CONTRACT,
  summarizeEntityVisibility,
} from '../../apps/api/dist/entity-visibility.js';

const INTEGRATIONS = ['INTEGRATED', 'LOCAL', 'OPTIONAL', 'NOT_INTEGRATED'];
const VISIBILITIES = ['FRONT', 'BACKGROUND', 'HIDDEN'];

test('entity body declares the six environments and the seven runtime layers once', () => {
  const environments = ENTITY_BODY.filter((entry) => entry.family === 'environment');
  const layers = ENTITY_BODY.filter((entry) => entry.family === 'runtime-layer');

  assert.deepEqual(
    environments.map((entry) => entry.name),
    ['Web', 'LLM', 'Plan (KAI Shield)', 'Deploy', 'DB (KAI ledger)', 'API (external bridges)'],
  );
  assert.deepEqual(
    layers.map((entry) => entry.name),
    [
      'Sensory runtime',
      'Verification receipt',
      'Append-only ledger',
      'Multi-region convergence',
      'Platform capability boundary',
      'Human authorization gate',
      'Public interface',
    ],
  );
  assert.equal(new Set(ENTITY_BODY.map((entry) => entry.id)).size, ENTITY_BODY.length);
});

test('every entry states its integration, visibility and the reason for it', () => {
  for (const entry of ENTITY_BODY) {
    assert.ok(INTEGRATIONS.includes(entry.integration), entry.id);
    assert.ok(VISIBILITIES.includes(entry.visibility), entry.id);
    assert.ok(entry.integrationDetail.trim().length > 0, entry.id);
    assert.ok(entry.visibilityReason.trim().length > 0, entry.id);
    assert.ok(entry.source.trim().length > 0, entry.id);
  }

  const hidden = ENTITY_BODY.filter((entry) => entry.visibility === 'HIDDEN');
  assert.deepEqual(
    hidden.map((entry) => entry.name),
    ['Deploy', 'API (external bridges)'],
  );
  assert.ok(hidden.every((entry) => entry.integration === 'NOT_INTEGRATED'));
});

test('the summary counts what is seen, what is background, and what is withheld', () => {
  assert.deepEqual(summarizeEntityVisibility(), {
    total: 13,
    frontVisible: 7,
    backgroundOnly: 4,
    withheld: 2,
    needsIntegration: 3,
  });
});

test('a visibility toggle is stored, read back, and reset to the declaration', async () => {
  const app = createApp(':memory:', false);
  try {
    await app.ready();

    const toggled = await app.inject({
      method: 'PUT',
      url: '/v1/ecosystem/entities/environment.llm/visibility',
      payload: { visibility: 'FRONT' },
    });
    assert.equal(toggled.statusCode, 200);
    const afterToggle = toggled.json();
    assert.equal(afterToggle.overrides, 1);
    assert.equal(afterToggle.summary.frontVisible, 8);
    const llm = afterToggle.entities.find((entry: { id: string }) => entry.id === 'environment.llm');
    assert.equal(llm.visibility, 'FRONT');
    assert.equal(llm.declaredVisibility, 'BACKGROUND');

    const readBack = await app.inject({ method: 'GET', url: '/v1/ecosystem/entities' });
    const reread = readBack.json();
    assert.equal(reread.overrides, 1);
    assert.equal(
      reread.entities.find((entry: { id: string }) => entry.id === 'environment.llm').visibility,
      'FRONT',
    );

    const reset = await app.inject({ method: 'DELETE', url: '/v1/ecosystem/entities/visibility' });
    assert.equal(reset.statusCode, 200);
    const afterReset = reset.json();
    assert.equal(afterReset.overrides, 0);
    assert.deepEqual(afterReset.summary, afterReset.declared);
    assert.equal(
      afterReset.entities.find((entry: { id: string }) => entry.id === 'environment.llm').visibility,
      'BACKGROUND',
    );
  } finally {
    await app.close();
  }
});

test('a visibility toggle refuses an unknown entity and an unknown state', async () => {
  const app = createApp(':memory:', false);
  try {
    await app.ready();

    const unknownId = await app.inject({
      method: 'PUT',
      url: '/v1/ecosystem/entities/environment.nope/visibility',
      payload: { visibility: 'FRONT' },
    });
    assert.equal(unknownId.statusCode, 400);
    assert.equal(unknownId.json().error, 'UNKNOWN_ENTITY_ID');

    const unknownState = await app.inject({
      method: 'PUT',
      url: '/v1/ecosystem/entities/environment.web/visibility',
      payload: { visibility: 'EVERYWHERE' },
    });
    assert.equal(unknownState.statusCode, 400);
    assert.equal(unknownState.json().error, 'INVALID_VISIBILITY');

    const unchanged = await app.inject({ method: 'GET', url: '/v1/ecosystem/entities' });
    assert.equal(unchanged.json().overrides, 0);
  } finally {
    await app.close();
  }
});

test('GET /v1/ecosystem/entities returns the read-only visibility contract', async () => {
  const app = createApp(':memory:', false);
  try {
    await app.ready();
    const response = await app.inject({ method: 'GET', url: '/v1/ecosystem/entities' });
    assert.equal(response.statusCode, 200);
    const body = response.json();

    assert.equal(body.success, true);
    assert.equal(body.contract, ENTITY_VISIBILITY_CONTRACT);
    assert.equal(body.entities.length, 13);
    assert.deepEqual(body.summary, summarizeEntityVisibility());

    const front = body.entities.filter((entry: { visibility: string }) => entry.visibility === 'FRONT');
    assert.equal(front.length, body.summary.frontVisible);
    assert.ok(
      body.entities
        .filter((entry: { visibility: string }) => entry.visibility === 'HIDDEN')
        .every((entry: { name: string }) => ['Deploy', 'API (external bridges)'].includes(entry.name)),
    );
  } finally {
    await app.close();
  }
});
