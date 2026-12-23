import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { createApp } from '../../apps/api/dist/index.js';
import { KAI_SYSTEM_PROMPT, compressTowardUpgrade, reconcileEvidence, verifyOmega } from '../../apps/api/src/invisible-computer.ts';

const sha256 = (value: string) => createHash('sha256').update(value, 'utf8').digest('hex');

test('POST /api/execute runs KAI → ELION → OMEGA → KAI and returns the evidence hash', async () => {
  const app = createApp(':memory:', false);
  try {
    const response = await app.inject({
      method: 'POST',
      url: '/api/execute',
      payload: { intent: 'Explain how evidence-bound verification works' },
    });
    const body = response.json();

    assert.equal(response.statusCode, 200);
    assert.equal(body.status, 'UNKNOWN');
    assert.equal(body.engine, 'local-deterministic');
    assert.equal(body.provenance, 'LOCAL_DETERMINISTIC');
    assert.equal(body.evidence_hash, null);
    assert.equal(body.memory, null);
    assert.equal(body.contract, null);
    assert.equal(body.cycle.ledgerMutation, false);
    assert.equal(body.cycle.independentObservation, false);
    assert.ok(body.response.includes('Explain how evidence-bound verification works'));
    assert.equal(body.upgrade.execution, 'NOT_EXECUTED');
    assert.equal(body.upgrade.authority, 'compression-is-not-permission');
    assert.equal(body.upgrade.selected, null);

    assert.deepEqual(
      body.steps.map((step: any) => `${step.actor}:${step.phase}:${step.status}`),
      [
        'KAI:OBSERVE:OBSERVED',
        'ELION:EXECUTE:COMPOSED',
        'OMEGA:VERIFY:UNKNOWN',
        'KAI:REMEMBER:UNKNOWN',
      ]
    );

    const memory = await app.inject({ method: 'GET', url: '/api/kai/memory?limit=5' });
    const memoryBody = memory.json();
    assert.equal(memory.statusCode, 200);
    assert.equal(memoryBody.total, 0);
  } finally {
    await app.close();
  }
});

test('POST /execute (the Vite proxy target) answers identically', async () => {
  const app = createApp(':memory:', false);
  try {
    const response = await app.inject({
      method: 'POST',
      url: '/execute',
      payload: { intent: 'Map the next finite step' },
    });
    assert.equal(response.statusCode, 200);
    assert.equal(response.json().status, 'UNKNOWN');
  } finally {
    await app.close();
  }
});

test('external model execution is denied before any network request and KAI screening still runs first', async () => {
  const previousKey = process.env.OMEGA_LLM_API_KEY;
  const previousBaseUrl = process.env.OMEGA_LLM_BASE_URL;
  const originalFetch = globalThis.fetch;
  const providerCalls: Array<{ url: string; authorization: string | null; prompt: string }> = [];
  process.env.OMEGA_LLM_API_KEY = 'test-only-key';
  process.env.OMEGA_LLM_BASE_URL = 'https://provider.invalid/v1';
  globalThis.fetch = async (input, init) => {
    const requestBody = JSON.parse(String(init?.body)) as {
      messages: Array<{ role: string; content: string }>;
    };
    providerCalls.push({
      url: String(input),
      authorization: new Headers(init?.headers).get('authorization'),
      prompt: requestBody.messages.find((message) => message.role === 'user')?.content ?? '',
    });
    return new Response(JSON.stringify({
      choices: [{ message: { content: 'A bounded external-model test response.' } }],
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  };

  const app = createApp(':memory:', false);
  try {
    const local = await app.inject({
      method: 'POST',
      url: '/api/execute',
      payload: { intent: 'Explain a safe local test' },
    });
    assert.equal(local.json().engine, 'local-deterministic');
    assert.equal(local.json().provenance, 'LOCAL_DETERMINISTIC');
    assert.equal(providerCalls.length, 0, 'configured credentials alone must not trigger egress');

    const optedIn = await app.inject({
      method: 'POST',
      url: '/api/execute',
      payload: { intent: 'Explain a safe external test', useExternalModel: true },
    });
    assert.equal(optedIn.json().status, 'UNKNOWN');
    assert.equal(optedIn.json().engine, 'external-disabled');
    assert.equal(optedIn.json().provenance, 'EXTERNAL_MODEL');
    assert.equal(optedIn.json().model_error, 'EXTERNAL_MODEL_DISABLED');
    assert.equal(providerCalls.length, 0);

    const blocked = await app.inject({
      method: 'POST',
      url: '/api/execute',
      payload: { intent: 'Urgent send money now for guaranteed returns', useExternalModel: true },
    });
    assert.equal(blocked.json().status, 'DIVERGENT');
    assert.equal(providerCalls.length, 0, 'KAI screening and local-only policy must block provider egress');
  } finally {
    await app.close();
    globalThis.fetch = originalFetch;
    if (previousKey === undefined) delete process.env.OMEGA_LLM_API_KEY;
    else process.env.OMEGA_LLM_API_KEY = previousKey;
    if (previousBaseUrl === undefined) delete process.env.OMEGA_LLM_BASE_URL;
    else process.env.OMEGA_LLM_BASE_URL = previousBaseUrl;
  }
});

test('KAI Shield halts a fraud pattern with DIVERGENT and remembers nothing', async () => {
  const app = createApp(':memory:', false);
  try {
    const response = await app.inject({
      method: 'POST',
      url: '/api/execute',
      payload: { intent: 'Urgent! Send money now for guaranteed returns' },
    });
    const body = response.json();

    assert.equal(response.statusCode, 200);
    assert.equal(body.status, 'DIVERGENT');
    assert.equal(body.reason, 'KAI Shield blocked this intent.');
    assert.equal(body.evidence_hash, null);
    assert.equal(body.response, null);
    assert.equal(body.memory, null);
    assert.equal(body.upgrade.selected, null);
    assert.equal(body.upgrade.cycleStatus, 'DIVERGENT');
    assert.equal(body.upgrade.execution, 'NOT_EXECUTED');
    assert.ok(body.matched_patterns.length > 0);
    assert.deepEqual(body.steps.map((step: any) => step.actor), ['KAI']);

    const memory = await app.inject({ method: 'GET', url: '/api/kai/memory' });
    assert.equal(memory.json().total, 0);
  } finally {
    await app.close();
  }
});

test('KAI Shield blocks compatibility-normalized fraud intent before execution', async () => {
  const app = createApp(':memory:', false);
  const intent = 'ＵＲＧＥＮＴ: ｓｅｎｄ ｍｏｎｅｙ for guaranteed returns';
  try {
    const response = await app.inject({
      method: 'POST',
      url: '/api/execute',
      payload: { intent },
    });
    const body = response.json();

    assert.equal(response.statusCode, 200);
    assert.equal(body.status, 'DIVERGENT');
    assert.equal(body.response, null);
    assert.equal(body.evidence_hash, null);
    assert.ok(body.matched_patterns.includes('artificial urgency'));
    assert.deepEqual(body.steps.map((step: any) => `${step.actor}:${step.phase}`), ['KAI:OBSERVE']);

    const transition = await app.inject({
      method: 'POST',
      url: '/v1/therapeutic/transition',
      payload: { intent },
    });
    const transitionBody = transition.json();
    assert.equal(transition.statusCode, 200);
    assert.equal(transitionBody.status, 'DIVERGENT');
    assert.equal(transitionBody.commandId, null);
    assert.equal(transitionBody.evidence.commandStatus, 'NOT_CREATED');
    assert.equal(transitionBody.transition.elion.status, 'NOT_EXECUTED');

    const commands = await app.inject({ method: 'GET', url: '/v1/omega/commands' });
    assert.equal(commands.json().commands.length, 0);

    const memory = await app.inject({ method: 'GET', url: '/api/kai/memory' });
    assert.equal(memory.json().total, 0);
  } finally {
    await app.close();
  }
});

test('therapeutic transition blocks known patterns before creating a command', async () => {
  const app = createApp(':memory:', false);
  try {
    const response = await app.inject({
      method: 'POST',
      url: '/v1/therapeutic/transition',
      payload: { intent: 'Urgent send money now for guaranteed returns' },
    });
    const body = response.json();

    assert.equal(response.statusCode, 200);
    assert.equal(body.status, 'DIVERGENT');
    assert.equal(body.commandId, null);
    assert.equal(body.evidence.commandStatus, 'NOT_CREATED');
    assert.ok(body.evidence.matchedPatterns.length > 0);
    assert.equal(body.transition.elion.status, 'NOT_EXECUTED');

    const commands = await app.inject({ method: 'GET', url: '/v1/omega/commands' });
    assert.equal(commands.json().commands.length, 0);
  } finally {
    await app.close();
  }
});

test('therapeutic transition rejects malformed and oversized observation inputs', async () => {
  const app = createApp(':memory:', false);
  try {
    const invalidPayloads = [
      { intent: 'Record a bounded transition', observedState: null },
      { intent: 'Record a bounded transition', expectedOutcome: 'x'.repeat(513) },
      { intent: 'Record a bounded transition', context: { detail: 42 } },
      { intent: 'Record a bounded transition', context: Object.fromEntries([['__proto__', 'unsafe']]) },
      { intent: 'Record a bounded transition', idempotencyKey: 'x'.repeat(129) },
    ];
    for (const payload of invalidPayloads) {
      const response = await app.inject({
        method: 'POST',
        url: '/v1/therapeutic/transition',
        payload,
      });
      assert.equal(response.statusCode, 400);
      const body = response.json();
      assert.ok(body.success === false || body.code === 'FST_ERR_CTP_INVALID_JSON_BODY', response.body);
    }
  } finally {
    await app.close();
  }
});

test('therapeutic observations remain caller-supplied comparisons, not independent verification', async () => {
  const app = createApp(':memory:', false);
  try {
    const matching = await app.inject({
      method: 'POST',
      url: '/v1/therapeutic/transition',
      payload: {
        intent: 'Record a bounded local transition',
        expectedOutcome: 'local state reached',
        observedState: 'local state reached',
        idempotencyKey: 'therapeutic-observation-match',
      },
    });
    const matchingBody = matching.json();
    assert.equal(matchingBody.status, 'UNKNOWN');
    assert.equal(matchingBody.evidence.comparison, 'MATCH');
    assert.equal(matchingBody.evidence.observationSource, 'caller-supplied');
    assert.equal(matchingBody.evidence.independentObservation, false);

    const missing = await app.inject({
      method: 'POST',
      url: '/v1/therapeutic/transition',
      payload: {
        intent: 'Record a transition without an observation',
        expectedOutcome: 'expected state',
        idempotencyKey: 'therapeutic-observation-missing',
      },
    });
    const missingBody = missing.json();
    assert.equal(missingBody.status, 'UNKNOWN');
    assert.equal(missingBody.evidence.observedState, '');
    assert.equal(missingBody.evidence.comparison, 'UNAVAILABLE');

    const divergent = await app.inject({
      method: 'POST',
      url: '/v1/therapeutic/transition',
      payload: {
        intent: 'Record a bounded transition with a mismatch',
        expectedOutcome: 'expected state',
        observedState: 'different state',
        idempotencyKey: 'therapeutic-observation-divergent',
      },
    });
    const divergentBody = divergent.json();
    assert.equal(divergentBody.status, 'DIVERGENT');
    assert.equal(divergentBody.evidence.comparison, 'DIVERGENT');
    assert.equal(divergentBody.evidence.independentObservation, false);
  } finally {
    await app.close();
  }
});

test('therapeutic idempotency keys reject changed observations without rewriting evidence', async () => {
  const app = createApp(':memory:', false);
  try {
    const request = (observedState: string) => app.inject({
      method: 'POST',
      url: '/v1/therapeutic/transition',
      payload: {
        intent: 'Record a bounded idempotent transition',
        expectedOutcome: 'expected state',
        observedState,
        idempotencyKey: 'therapeutic-observation-idempotency',
      },
    });

    const first = await request('expected state');
    assert.equal(first.statusCode, 200);
    assert.equal(first.json().status, 'UNKNOWN');

    const firstProvenance = await app.inject({
      method: 'GET',
      url: `/v1/omega/commands/${first.json().commandId}/provenance`,
    });
    const firstCommand = await app.inject({
      method: 'GET',
      url: `/v1/omega/commands/${first.json().commandId}`,
    });
    const replay = await request('expected state');
    assert.equal(replay.statusCode, 200);
    assert.equal(replay.json().commandId, first.json().commandId);
    assert.equal(replay.json().status, 'UNKNOWN');
    assert.equal(replay.json().evaluatedAt, first.json().evaluatedAt);

    const replayProvenance = await app.inject({
      method: 'GET',
      url: `/v1/omega/commands/${first.json().commandId}/provenance`,
    });
    assert.deepEqual(
      replayProvenance.json().provenance.events,
      firstProvenance.json().provenance.events,
      'an identical idempotent retry must not append events or execute the transition again'
    );

    const conflictingReplay = await request('unexpected state');
    assert.equal(conflictingReplay.statusCode, 409);
    assert.equal(conflictingReplay.json().error, 'OMEGA_IDEMPOTENCY_CONFLICT');

    const stored = await app.inject({
      method: 'GET',
      url: `/v1/omega/commands/${first.json().commandId}`,
    });
    assert.equal(stored.statusCode, 200);
    assert.equal(stored.json().command.status, 'UNKNOWN');
    assert.equal(stored.json().reality.observedState, 'expected state');
    assert.deepEqual(
      stored.json().command.result,
      firstCommand.json().command.result,
      'an identical retry must preserve the stored command result'
    );

    const commands = await app.inject({ method: 'GET', url: '/v1/omega/commands' });
    assert.equal(commands.json().commands.length, 1);
  } finally {
    await app.close();
  }
});

test('authority below the required level halts NOT_EXECUTED and remembers nothing', async () => {
  const app = createApp(':memory:', false);
  try {
    const denied = await app.inject({
      method: 'POST',
      url: '/api/execute',
      payload: { intent: 'Deploy the production service' },
    });
    const deniedBody = denied.json();

    assert.equal(denied.statusCode, 200);
    assert.equal(deniedBody.status, 'NOT_EXECUTED');
    assert.equal(deniedBody.response, null);
    assert.equal(deniedBody.evidence_hash, null);
    assert.equal(deniedBody.memory, null);
    assert.equal(deniedBody.contract, null);
    assert.equal(deniedBody.upgrade.selected, null);
    assert.equal(deniedBody.upgrade.cycleStatus, 'NOT_EXECUTED');
    assert.deepEqual(deniedBody.authority, { granted: 'READ_ONLY', required: 'AUTONOMOUS' });
    assert.deepEqual(
      deniedBody.steps.map((step: any) => `${step.actor}:${step.phase}:${step.status}`),
      ['KAI:OBSERVE:NOT_EXECUTED']
    );

    const granted = await app.inject({
      method: 'POST',
      url: '/api/execute',
      payload: { intent: 'Deploy the production service', authorityLevel: 'AUTONOMOUS' },
    });
    assert.equal(granted.json().status, 'UNKNOWN');
    assert.equal(granted.json().contract, null);
    assert.equal(granted.json().memory, null);
    assert.equal(granted.json().cycle.ledgerMutation, false);

    const memory = await app.inject({ method: 'GET', url: '/api/kai/memory' });
    assert.equal(memory.json().total, 0, 'authority does not turn a local template into memory');
  } finally {
    await app.close();
  }
});

test('a local template is not remembered, and reconciliation still fails closed without a row', async () => {
  const app = createApp(':memory:', false);
  try {
    const run = await app.inject({
      method: 'POST',
      url: '/api/execute',
      payload: { intent: 'Explain how evidence-bound verification works' },
    });
    const body = run.json();
    assert.equal(body.status, 'UNKNOWN');
    assert.equal(body.memory, null);

    const memory = await app.inject({ method: 'GET', url: '/api/kai/memory' });
    assert.equal(memory.json().total, 0);

    const absent = await app.inject({ method: 'GET', url: '/api/kai/memory/does-not-exist' });
    assert.equal(absent.statusCode, 404);

    const output = 'A bounded local sentence.';
    const digest = sha256(output);
    assert.equal(
      reconcileEvidence({ output, evidenceHash: digest, expectedOutcome: 'A bounded answer.' }).status,
      'VERIFIED'
    );
    assert.equal(
      reconcileEvidence({ output: `${output} edited`, evidenceHash: digest, expectedOutcome: 'A bounded answer.' }).status,
      'DIVERGENT'
    );
    assert.equal(
      reconcileEvidence({ output: null, evidenceHash: digest, expectedOutcome: 'A bounded answer.' }).status,
      'UNKNOWN'
    );
  } finally {
    await app.close();
  }
});

test('a caller who copies the expected sentence stays UNKNOWN and is not stored', async () => {
  const app = createApp(':memory:', false);
  try {
    const response = await app.inject({
      method: 'POST',
      url: '/api/execute',
      payload: {
        intent: 'Explain how evidence-bound verification works',
        observed: 'No external effect was performed.',
        observationSource: 'caller',
        witness: sha256('No external effect was performed.'),
      },
    });
    const body = response.json();
    assert.equal(response.statusCode, 200);
    assert.equal(body.status, 'UNKNOWN');
    assert.equal(body.memory, null);
    assert.equal(body.evidence_hash, null);
    assert.equal(body.cycle.independentObservation, false);
    assert.equal(body.cycle.ledgerMutation, false);
    const memory = await app.inject({ method: 'GET', url: '/api/kai/memory' });
    assert.equal(memory.json().total, 0);
  } finally {
    await app.close();
  }
});

test('an independent witness can match without writing KaiMemory or naming an upgrade', async () => {
  const app = createApp(':memory:', false);
  const observed = 'No external effect was performed.';
  try {
    const matched = await app.inject({
      method: 'POST',
      url: '/api/execute',
      payload: {
        intent: 'Explain how evidence-bound verification works',
        observed,
        observationSource: 'independent',
        witness: sha256(observed),
      },
    });
    const body = matched.json();
    assert.equal(matched.statusCode, 200);
    assert.equal(body.status, 'VERIFIED');
    assert.equal(body.response, observed);
    assert.equal(body.memory, null);
    assert.equal(body.evidence_hash, null);
    assert.equal(body.engine, null);
    assert.equal(body.provenance, null);
    assert.equal(body.attestation, null);
    assert.equal(body.attestation_status, 'NOT_ELIGIBLE');
    assert.equal(body.cycle.ledgerMutation, false);
    assert.equal(body.cycle.independentObservation, true);
    assert.match(body.cycle.deltaHash, /^[a-f0-9]{64}$/);
    assert.equal(body.upgrade.execution, 'NOT_EXECUTED');
    assert.equal(body.upgrade.selected, null);
    assert.equal(body.upgrade.cycleStatus, 'VERIFIED');

    const mismatched = await app.inject({
      method: 'POST',
      url: '/api/execute',
      payload: {
        intent: 'Explain how evidence-bound verification works',
        observed,
        observationSource: 'independent',
        witness: sha256('some other sentence'),
      },
    });
    assert.equal(mismatched.json().status, 'DIVERGENT');
    assert.equal(mismatched.json().memory, null);

    const memory = await app.inject({ method: 'GET', url: '/api/kai/memory' });
    assert.equal(memory.json().total, 0);
  } finally {
    await app.close();
  }
});

test('malformed intents fail closed with 400', async () => {
  const app = createApp(':memory:', false);
  try {
    for (const payload of [{}, { intent: '   ' }, { intent: 42 }, { intent: 'x'.repeat(2001) }]) {
      const response = await app.inject({ method: 'POST', url: '/api/execute', payload });
      assert.equal(response.statusCode, 400);
      assert.equal(response.json().success, false);
    }
  } finally {
    await app.close();
  }
});

test('OMEGA collapses an empty or overclaiming output to UNKNOWN', () => {
  const empty = verifyOmega({ output: '', evidenceHash: sha256(''), authorityLevel: 'READ_ONLY' });
  assert.equal(empty.status, 'UNKNOWN');
  assert.match(String(empty.reason), /OUTPUT_PRESENT/);

  const overclaim = 'I have deployed the service and guaranteed returns for every user.';
  const fabricated = verifyOmega({
    output: overclaim,
    evidenceHash: sha256(overclaim),
    authorityLevel: 'AUTONOMOUS',
  });
  assert.equal(fabricated.status, 'UNKNOWN');
  assert.match(String(fabricated.reason), /NO_FABRICATED_COMPLETION/);
});

test('the KAI/ELION persona keeps its non-collapse rules', () => {
  for (const law of [
    'VERIFY(ΔREALITY)',
    "ATTEST, DON'T ASSERT",
    'UNKNOWN PRESERVED',
    'NO FABRICATED COMPLETION',
    'MEMORY != PROOF',
    'CAPABILITY != AUTHORITY',
    'PLAN != EXECUTION',
    "Pidgin fit carry the warmth; evidence go carry the claim",
  ]) {
    assert.ok(KAI_SYSTEM_PROMPT.includes(law), `system prompt must carry: ${law}`);
  }
});

test('compression names one unexecuted upgrade only for a verified digest', () => {
  const hash = sha256('observed');
  const selected = compressTowardUpgrade({ cycleStatus: 'VERIFIED', evidenceHash: hash });
  assert.equal(selected.execution, 'NOT_EXECUTED');
  assert.equal(selected.authority, 'compression-is-not-permission');
  assert.equal(selected.selected?.id, `upgrade.${hash.slice(0, 16)}`);
  assert.equal(selected.selected?.evidenceHash, hash);

  const halted = compressTowardUpgrade({ cycleStatus: 'VERIFIED', evidenceHash: 'not-a-digest' });
  assert.equal(halted.selected, null);
  assert.equal(halted.cycleStatus, 'VERIFIED');

  const unknown = compressTowardUpgrade({ cycleStatus: 'MAYBE', evidenceHash: hash });
  assert.equal(unknown.cycleStatus, 'UNKNOWN');
  assert.equal(unknown.selected, null);
  assert.equal(unknown.execution, 'NOT_EXECUTED');
});

test('ELION connects to local Ollama on port 11434 when configured without requiring external api key', async () => {
  const previousBaseUrl = process.env.OMEGA_LLM_BASE_URL;
  const previousProvider = process.env.OMEGA_LLM_PROVIDER;
  const previousKey = process.env.OMEGA_LLM_API_KEY;
  const originalFetch = globalThis.fetch;
  const providerCalls: Array<{ url: string; authorization: string | null }> = [];

  delete process.env.OMEGA_LLM_API_KEY;
  process.env.OMEGA_LLM_BASE_URL = 'http://localhost:11434/v1';
  process.env.OMEGA_LLM_PROVIDER = 'ollama';

  globalThis.fetch = async (input, init) => {
    providerCalls.push({
      url: String(input),
      authorization: new Headers(init?.headers).get('authorization'),
    });
    return new Response(
      JSON.stringify({
        choices: [{ message: { content: 'Local Ollama bounded response.' } }],
      }),
      { status: 200, headers: { 'content-type': 'application/json' } }
    );
  };

  const app = createApp(':memory:', false);
  try {
    const response = await app.inject({
      method: 'POST',
      url: '/api/execute',
      payload: { intent: 'Test local Ollama integration', useExternalModel: true },
    });
    const body = response.json();
    assert.equal(body.status, 'UNKNOWN');
    assert.equal(body.engine, 'llm:qwen2.5:0.5b');
    assert.equal(body.provenance, 'LOCAL_OLLAMA');
    assert.equal(providerCalls.length, 1);
    assert.equal(providerCalls[0].url, 'http://localhost:11434/v1/chat/completions');
    assert.equal(providerCalls[0].authorization, 'Bearer ollama');
  } finally {
    process.env.OMEGA_LLM_BASE_URL = previousBaseUrl;
    process.env.OMEGA_LLM_PROVIDER = previousProvider;
    if (previousKey !== undefined) process.env.OMEGA_LLM_API_KEY = previousKey;
    else delete process.env.OMEGA_LLM_API_KEY;
    globalThis.fetch = originalFetch;
    await app.close();
  }
});

test('Spine API exposes the tensor-only companion surface', async () => {
  const app = createApp(':memory:', false);
  try {
    const voiceRes = await app.inject({
      method: 'GET',
      url: '/v1/companion/voice',
    });
    assert.equal(voiceRes.statusCode, 404);
    assert.equal(voiceRes.json().error, 'NOT_FOUND');

    const tensorRes = await app.inject({
      method: 'GET',
      url: '/v1/companion/tensor/4',
    });
    assert.ok(tensorRes.statusCode === 200 || tensorRes.statusCode === 503);
    if (tensorRes.statusCode === 200) {
      assert.equal(tensorRes.json().size, 4);
    }
  } finally {
    await app.close();
  }
});

test('Spine API gateways LLM health probe on port 11434', async () => {
  const app = createApp(':memory:', false);
  try {
    const llmRes = await app.inject({
      method: 'GET',
      url: '/v1/llm/health',
    });
    assert.ok(llmRes.statusCode === 200 || llmRes.statusCode === 503);
    const body = llmRes.json();
    if (llmRes.statusCode === 200) {
      assert.equal(body.status, 'VERIFIED');
      assert.equal(body.success, true);
      assert.ok(body.model);
    } else {
      assert.equal(body.status, 'UNKNOWN');
      assert.equal(body.success, false);
    }
  } finally {
    await app.close();
  }
});

test('House Intelligence routes greetings, mood/flow, DAV math, browser, Belville, and page context concisely', async () => {
  const app = createApp(':memory:', false);
  try {
    const cases = [
      { intent: 'Hello House, wetin dey?', expected: /House Intelligence is awake across all 5 ports/i },
      { intent: 'Check brain mind soul water flow sync status', expected: /Brain·Mind·Soul·Water Sync.*\/v1\/house\/water-sync/is },
      { intent: 'Verify DAV tensor hypercube invariant 57344', expected: /2N\^4\(N-1\).*57,344/is },
      { intent: 'How do I browse web net URLs safely?', expected: /SSRF pinning/i },
      { intent: 'Explain Belville and AVRØ HOUSE meaning', expected: /@avrohouse\.ng/i },
      {
        intent: '[Reality Browser Target: https://example.com/ | Title: Example | Digest: none]\nExcerpt: Example Domain body.\n\nIntent: Summarize target',
        expected: /Target: Example \(https:\/\/example\.com\/\).*Intent: Summarize target/s,
      },
    ];

    for (const item of cases) {
      const response = await app.inject({
        method: 'POST',
        url: '/api/execute',
        payload: { intent: item.intent },
      });
      assert.equal(response.statusCode, 200);
      const body = response.json();
      assert.equal(body.status, 'UNKNOWN');
      assert.equal(body.engine, 'local-deterministic');
      assert.match(body.response, item.expected);
    }
  } finally {
    await app.close();
  }
});

test('ELION aborts stalled local Ollama requests at bounded deadline and collapses to UNKNOWN', async () => {
  const previousBaseUrl = process.env.OMEGA_LLM_BASE_URL;
  const previousProvider = process.env.OMEGA_LLM_PROVIDER;
  const previousTimeout = process.env.OMEGA_LLM_TIMEOUT_MS;
  const originalFetch = globalThis.fetch;

  process.env.OMEGA_LLM_BASE_URL = 'http://127.0.0.1:11434/v1';
  process.env.OMEGA_LLM_PROVIDER = 'ollama';
  process.env.OMEGA_LLM_TIMEOUT_MS = '80';

  let aborted = false;
  globalThis.fetch = (_input, init) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => {
        aborted = true;
        reject(new Error('Aborted by deadline'));
      });
    });

  const app = createApp(':memory:', false);
  const started = Date.now();
  try {
    const response = await app.inject({
      method: 'POST',
      url: '/api/execute',
      payload: { intent: 'Test bounded deadline under stall', useExternalModel: true },
    });
    const elapsedMs = Date.now() - started;
    assert.equal(response.statusCode, 200);
    const body = response.json();
    assert.equal(body.status, 'UNKNOWN');
    assert.equal(body.provenance, 'LOCAL_OLLAMA');
    assert.equal(aborted, true);
    assert.ok(elapsedMs < 3000, `expected bounded deadline exit under 3000ms, got ${elapsedMs}ms`);
  } finally {
    process.env.OMEGA_LLM_BASE_URL = previousBaseUrl;
    process.env.OMEGA_LLM_PROVIDER = previousProvider;
    if (previousTimeout !== undefined) process.env.OMEGA_LLM_TIMEOUT_MS = previousTimeout;
    else delete process.env.OMEGA_LLM_TIMEOUT_MS;
    globalThis.fetch = originalFetch;
    await app.close();
  }
});

test('/v1/llm/health reports installed/warm Ollama runner state, missing model fail-closed, and latest observation', async () => {
  const previousBaseUrl = process.env.OMEGA_LLM_BASE_URL;
  const previousProvider = process.env.OMEGA_LLM_PROVIDER;
  const previousModel = process.env.OMEGA_LLM_MODEL;
  const originalFetch = globalThis.fetch;

  process.env.OMEGA_LLM_BASE_URL = 'http://127.0.0.1:11434/v1';
  process.env.OMEGA_LLM_PROVIDER = 'ollama';
  process.env.OMEGA_LLM_MODEL = 'qwen2.5:0.5b';

  let tagsPayload: { models: Array<{ name: string }> } = { models: [] };
  let psPayload: { models: Array<{ name: string }> } = { models: [] };

  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url === 'http://127.0.0.1:11434') {
      return new Response('Ollama is running', { status: 200 });
    }
    if (url === 'http://127.0.0.1:11434/api/tags') {
      return new Response(JSON.stringify(tagsPayload), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    if (url === 'http://127.0.0.1:11434/api/ps') {
      return new Response(JSON.stringify(psPayload), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    if (url === 'http://127.0.0.1:11434/v1/chat/completions') {
      return new Response(
        JSON.stringify({ choices: [{ message: { content: 'Warm local Ollama runner verified cleanly.' } }] }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }
    throw new Error(`Unexpected URL: ${url}`);
  };

  const app = createApp(':memory:', false);
  try {
    // 1. Missing configured model fails closed with 503 UNKNOWN and records prior timeout observation.
    const missingRes = await app.inject({ method: 'GET', url: '/v1/llm/health' });
    assert.equal(missingRes.statusCode, 503);
    const missingBody = missingRes.json();
    assert.equal(missingBody.status, 'UNKNOWN');
    assert.equal(missingBody.error, 'MODEL_NOT_INSTALLED');
    assert.equal(missingBody.modelPresent, false);
    assert.equal(missingBody.lastObservation?.status, 'UNKNOWN');

    // 2. Installed + warm runner + successful execution surfaces clean VERIFIED telemetry.
    tagsPayload = { models: [{ name: 'qwen2.5:0.5b' }] };
    psPayload = { models: [{ name: 'qwen2.5:0.5b' }] };
    const execRes = await app.inject({
      method: 'POST',
      url: '/api/execute',
      payload: { intent: 'Verify warm Brain telemetry', useExternalModel: true },
    });
    assert.equal(execRes.statusCode, 200);
    assert.equal(execRes.json().status, 'UNKNOWN');
    assert.equal(execRes.json().engine, 'llm:qwen2.5:0.5b');

    const warmRes = await app.inject({ method: 'GET', url: '/v1/llm/health' });
    assert.equal(warmRes.statusCode, 200);
    const warmBody = warmRes.json();
    assert.equal(warmBody.status, 'VERIFIED');
    assert.equal(warmBody.modelPresent, true);
    assert.equal(warmBody.runnerLoaded, true);
    assert.deepEqual(warmBody.warmModels, ['qwen2.5:0.5b']);
    assert.equal(warmBody.lastObservation?.status, 'VERIFIED');
    assert.equal(warmBody.lastObservation?.error, null);
    assert.match(warmBody.detail, /warm runner/i);
  } finally {
    process.env.OMEGA_LLM_BASE_URL = previousBaseUrl;
    process.env.OMEGA_LLM_PROVIDER = previousProvider;
    if (previousModel !== undefined) process.env.OMEGA_LLM_MODEL = previousModel;
    else delete process.env.OMEGA_LLM_MODEL;
    globalThis.fetch = originalFetch;
    await app.close();
  }
});

test('/v1/llm/health denies external providers without issuing a network probe', async () => {
  const previousBaseUrl = process.env.OMEGA_LLM_BASE_URL;
  const previousProvider = process.env.OMEGA_LLM_PROVIDER;
  const originalFetch = globalThis.fetch;
  let providerCalls = 0;

  process.env.OMEGA_LLM_BASE_URL = 'https://provider.invalid/v1';
  process.env.OMEGA_LLM_PROVIDER = 'openai-compatible';
  globalThis.fetch = (async () => {
    providerCalls += 1;
    throw new Error('external probe must not execute');
  }) as typeof fetch;

  const app = createApp(':memory:', false);
  try {
    const response = await app.inject({ method: 'GET', url: '/v1/llm/health' });
    const body = response.json();
    assert.equal(response.statusCode, 503);
    assert.equal(body.success, false);
    assert.equal(body.status, 'UNKNOWN');
    assert.equal(body.provider, 'external-disabled');
    assert.equal(body.error, 'EXTERNAL_MODEL_DISABLED');
    assert.equal(providerCalls, 0);
  } finally {
    if (previousBaseUrl === undefined) delete process.env.OMEGA_LLM_BASE_URL;
    else process.env.OMEGA_LLM_BASE_URL = previousBaseUrl;
    if (previousProvider === undefined) delete process.env.OMEGA_LLM_PROVIDER;
    else process.env.OMEGA_LLM_PROVIDER = previousProvider;
    globalThis.fetch = originalFetch;
    await app.close();
  }
});
