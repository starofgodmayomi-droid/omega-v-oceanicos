import assert from 'node:assert/strict';
import test from 'node:test';
import Fastify from 'fastify';
import { registerStudioRoutes } from '../../dist/studio-route.js';

test('POST /v1/studio/synthesize fails closed on non-object bodies, empty/non-string prompts, and invalid organ', async () => {
  const app = Fastify();
  registerStudioRoutes(app, {
    probeRuntime: async () => ({
      companionOnline: false,
      ollamaOnline: false,
    }) as any,
  });

  try {
    await app.ready();

    const arrayBody = await app.inject({
      method: 'POST',
      url: '/v1/studio/synthesize',
      payload: ['not', 'an', 'object'],
    });
    assert.equal(arrayBody.statusCode, 400);
    assert.equal(arrayBody.json().error, 'INVALID_STUDIO_BODY');

    const emptyPrompt = await app.inject({
      method: 'POST',
      url: '/v1/studio/synthesize',
      payload: { prompt: '   ', frequencyHz: 432 },
    });
    assert.equal(emptyPrompt.statusCode, 400);
    assert.equal(emptyPrompt.json().error, 'INVALID_STUDIO_PROMPT');

    const nonStringPrompt = await app.inject({
      method: 'POST',
      url: '/v1/studio/synthesize',
      payload: { prompt: 12345 },
    });
    assert.equal(nonStringPrompt.statusCode, 400);
    assert.equal(nonStringPrompt.json().error, 'INVALID_STUDIO_PROMPT');

    const badOrgan = await app.inject({
      method: 'POST',
      url: '/v1/studio/synthesize',
      payload: { prompt: 'Water sanctuary', organ: ['invalid'] },
    });
    assert.equal(badOrgan.statusCode, 400);
    assert.equal(badOrgan.json().error, 'INVALID_STUDIO_ORGAN');

    const validDefaultOrgan = await app.inject({
      method: 'POST',
      url: '/v1/studio/synthesize',
      payload: { prompt: 'Water sanctuary', frequencyHz: 432 },
    });
    assert.equal(validDefaultOrgan.statusCode, 200);
    assert.equal(validDefaultOrgan.json().status, 'VERIFIED');
    assert.equal(validDefaultOrgan.json().synthesis.voice.organ, 'Soul AI');
  } finally {
    await app.close();
  }
});
