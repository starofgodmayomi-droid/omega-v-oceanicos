import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import Fastify from 'fastify';
import { registerPipelineRoute } from '../../dist/pipeline-route.js';

const validCompile = {
  intent: 'verify pipeline route bounds',
  subject: 'api:pipeline-bounds',
  stateBefore: 'S0',
  evidenceRefs: [{ id: 'ev-1', kind: 'test', source: 'node:test', digest: 'sha256:bounds' }],
  policyRefs: [{ id: 'policy:bounds', version: '1', requirement: 'fail-closed' }],
  workerPlan: [],
  transition: { requestedStateAfter: 'S1', consequence: 'bounded check', dryRun: false },
  observation: { observerId: 'obs-1', targets: ['api:pipeline-bounds'], evidenceRequired: ['state'] },
};

test('POST /v1/pipeline rejects array bodies, array compile, non-array workers, and malformed identifiers fail-closed', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'omega-pipeline-bounds-'));
  const app = Fastify();
  registerPipelineRoute(
    app,
    (reply, status, error, extra = {}) => reply.status(status).send({ success: false, error, ...extra }),
    () => ({ authorityVerified: false, policySatisfied: false }),
  );

  try {
    await app.ready();

    const arrayBody = await app.inject({
      method: 'POST',
      url: '/v1/pipeline',
      payload: ['bad-root'],
    });
    assert.equal(arrayBody.statusCode, 400);
    assert.equal(arrayBody.json().error, 'INVALID_PIPELINE_BODY');

    const arrayCompile = await app.inject({
      method: 'POST',
      url: '/v1/pipeline',
      payload: { compile: ['not-an-object'], admission: {}, authority: 'human:a', policy: 'policy:a' },
    });
    assert.equal(arrayCompile.statusCode, 400);
    assert.equal(arrayCompile.json().error, 'MISSING_COMPILE');

    const nonArrayWorkers = await app.inject({
      method: 'POST',
      url: '/v1/pipeline',
      payload: { compile: validCompile, admission: {}, authority: 'human:a', policy: 'policy:a', workers: { bad: true } },
    });
    assert.equal(nonArrayWorkers.statusCode, 400);
    assert.equal(nonArrayWorkers.json().error, 'INVALID_WORKER_REGISTRY');

    const badChangeId = await app.inject({
      method: 'POST',
      url: '/v1/pipeline',
      payload: { compile: validCompile, admission: {}, authority: 'human:a', policy: 'policy:a', changeId: '   ' },
    });
    assert.equal(badChangeId.statusCode, 400);
    assert.equal(badChangeId.json().error, 'INVALID_PIPELINE_IDENTIFIERS');
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
