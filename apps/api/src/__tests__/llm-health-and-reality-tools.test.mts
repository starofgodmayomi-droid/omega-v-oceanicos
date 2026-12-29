import assert from 'node:assert/strict';
import test from 'node:test';
import Fastify from 'fastify';
import {
  extractOllamaModelNames,
  inspectLlmHealth,
  matchesOllamaModel,
  resolveConfiguredLlm,
} from '../../dist/llm-health.js';
import { registerRealityToolsRoutes } from '../../dist/reality-tools-route.js';

test('resolveConfiguredLlm and matchesOllamaModel normalize local Ollama URLs and tags accurately', () => {
  const prevBase = process.env.OMEGA_LLM_BASE_URL;
  const prevProvider = process.env.OMEGA_LLM_PROVIDER;
  const prevModel = process.env.OMEGA_LLM_MODEL;

  try {
    process.env.OMEGA_LLM_BASE_URL = 'http://127.0.0.1:11434/v1/';
    delete process.env.OMEGA_LLM_PROVIDER;
    process.env.OMEGA_LLM_MODEL = 'qwen2.5:0.5b';

    const resolved = resolveConfiguredLlm();
    assert.equal(resolved.isLocalOllama, true);
    assert.equal(resolved.baseUrl, 'http://127.0.0.1:11434/v1');
    assert.equal(resolved.ollamaOrigin, 'http://127.0.0.1:11434');
    assert.equal(resolved.model, 'qwen2.5:0.5b');

    assert.equal(matchesOllamaModel(['nomic-embed-text:latest', 'qwen2.5:0.5b'], 'qwen2.5:0.5b'), true);
    assert.equal(matchesOllamaModel(['nomic-embed-text:latest'], 'nomic-embed-text'), true);
    assert.equal(matchesOllamaModel(['nomic-embed-text:latest'], 'qwen2.5:0.5b'), false);
    assert.equal(matchesOllamaModel(['qwen2.5:0.5b'], '   '), false);
  } finally {
    if (prevBase !== undefined) process.env.OMEGA_LLM_BASE_URL = prevBase;
    else delete process.env.OMEGA_LLM_BASE_URL;
    if (prevProvider !== undefined) process.env.OMEGA_LLM_PROVIDER = prevProvider;
    else delete process.env.OMEGA_LLM_PROVIDER;
    if (prevModel !== undefined) process.env.OMEGA_LLM_MODEL = prevModel;
    else delete process.env.OMEGA_LLM_MODEL;
  }
});

test('inspectLlmHealth fails closed 503 UNKNOWN when /api/tags inventory is unavailable or malformed', async () => {
  const prevBase = process.env.OMEGA_LLM_BASE_URL;
  const prevProvider = process.env.OMEGA_LLM_PROVIDER;
  const prevModel = process.env.OMEGA_LLM_MODEL;
  const originalFetch = globalThis.fetch;

  process.env.OMEGA_LLM_BASE_URL = 'http://127.0.0.1:11434/v1';
  process.env.OMEGA_LLM_PROVIDER = 'ollama';
  process.env.OMEGA_LLM_MODEL = 'qwen2.5:0.5b';

  try {
    let tagsMode: 'http500' | 'badjson' = 'http500';
    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = String(input);
      if (url === 'http://127.0.0.1:11434') {
        return new Response('Ollama is running', { status: 200 });
      }
      if (url === 'http://127.0.0.1:11434/api/tags') {
        if (tagsMode === 'http500') return new Response('error', { status: 500 });
        return new Response('<html>not json</html>', { status: 200 });
      }
      if (url === 'http://127.0.0.1:11434/api/ps') {
        return new Response(JSON.stringify({ models: [{ name: 'qwen2.5:0.5b' }] }), { status: 200 });
      }
      throw new Error(`Unexpected fetch URL: ${url}`);
    }) as typeof fetch;

    assert.equal(await extractOllamaModelNames('http://127.0.0.1:11434/api/tags', 500), null);

    const on500 = await inspectLlmHealth();
    assert.equal(on500.httpStatus, 503);
    assert.equal(on500.payload.success, false);
    assert.equal(on500.payload.status, 'UNKNOWN');
    assert.equal(on500.payload.provider, 'ollama');
    assert.equal(on500.payload.model, 'qwen2.5:0.5b');
    assert.equal(on500.payload.modelPresent, null);
    assert.equal(on500.payload.error, 'MODEL_INVENTORY_UNAVAILABLE');

    tagsMode = 'badjson';
    const onBadJson = await inspectLlmHealth();
    assert.equal(onBadJson.httpStatus, 503);
    assert.equal(onBadJson.payload.status, 'UNKNOWN');
    assert.equal(onBadJson.payload.error, 'MODEL_INVENTORY_UNAVAILABLE');

    globalThis.fetch = (async () => new Response('down', { status: 502 })) as typeof fetch;
    const onRootDown = await inspectLlmHealth();
    assert.equal(onRootDown.httpStatus, 503);
    assert.equal(onRootDown.payload.provider, 'ollama');
    assert.equal(onRootDown.payload.model, 'qwen2.5:0.5b');
    assert.match(onRootDown.payload.error ?? '', /status 502/);
  } finally {
    if (prevBase !== undefined) process.env.OMEGA_LLM_BASE_URL = prevBase;
    else delete process.env.OMEGA_LLM_BASE_URL;
    if (prevProvider !== undefined) process.env.OMEGA_LLM_PROVIDER = prevProvider;
    else delete process.env.OMEGA_LLM_PROVIDER;
    if (prevModel !== undefined) process.env.OMEGA_LLM_MODEL = prevModel;
    else delete process.env.OMEGA_LLM_MODEL;
    globalThis.fetch = originalFetch;
  }
});

test('circuit-breaker and failsafe reject missing/unknown toolId and invalid actions instead of silently succeeding', async () => {
  const fastify = Fastify();
  registerRealityToolsRoutes(fastify, {
    probeRuntime: async () => ({
      companionOnline: false,
      ollamaOnline: false,
      companionUrl: 'http://127.0.0.1:8088',
      llmBaseUrl: 'http://127.0.0.1:11434/v1',
    }),
  });
  await fastify.ready();

  try {
    const missingBreakerTool = await fastify.inject({
      method: 'POST',
      url: '/v1/reality/tools/circuit-breaker',
      payload: { action: 'trip' },
    });
    assert.equal(missingBreakerTool.statusCode, 400);
    assert.equal(missingBreakerTool.json().status, 'NOT_EXECUTED');
    assert.equal(missingBreakerTool.json().error, 'INVALID_CIRCUIT_BREAKER_TOOL_ID');

    const unknownBreakerTool = await fastify.inject({
      method: 'POST',
      url: '/v1/reality/tools/circuit-breaker',
      payload: { action: 'trip', toolId: 'unregistered-tool' },
    });
    assert.equal(unknownBreakerTool.statusCode, 400);
    assert.equal(unknownBreakerTool.json().error, 'INVALID_CIRCUIT_BREAKER_TOOL_ID');

    const badBreakerAction = await fastify.inject({
      method: 'POST',
      url: '/v1/reality/tools/circuit-breaker',
      payload: { action: 'destroy' },
    });
    assert.equal(badBreakerAction.statusCode, 400);
    assert.equal(badBreakerAction.json().error, 'INVALID_CIRCUIT_BREAKER_ACTION');

    const missingFailsafeTool = await fastify.inject({
      method: 'POST',
      url: '/v1/reality/tools/failsafe',
      payload: { action: 'quarantine' },
    });
    assert.equal(missingFailsafeTool.statusCode, 400);
    assert.equal(missingFailsafeTool.json().status, 'NOT_EXECUTED');
    assert.equal(missingFailsafeTool.json().error, 'INVALID_FAILSAFE_TOOL_ID');

    const badFailsafeAction = await fastify.inject({
      method: 'POST',
      url: '/v1/reality/tools/failsafe',
      payload: { action: 'bypass' },
    });
    assert.equal(badFailsafeAction.statusCode, 400);
    assert.equal(badFailsafeAction.json().error, 'INVALID_FAILSAFE_ACTION');
  } finally {
    await fastify.close();
  }
});
