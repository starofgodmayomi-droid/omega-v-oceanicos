import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../../apps/api/dist/index.js';

test('Project Belville Simulant Terminal API persists corkboard, artifacts, frequency 6 decoding, and SSE stream', async () => {
  const app = createApp(':memory:', false, { allowUnsignedCycle: true });
  await app.ready();

  try {
    const initialRes = await app.inject({ method: 'GET', url: '/v1/belville/state' });
    assert.equal(initialRes.statusCode, 200);
    const initial = initialRes.json();
    assert.equal(initial.success, true);
    assert.equal(initial.simulation, true);
    assert.deepEqual(initial.provenance, {
      mode: 'FICTIONAL_SIMULATION',
      source: 'LOCAL_SQLITE_STORE',
      verifiedRealWorld: false,
      generatedAt: initial.provenance.generatedAt,
    });
    assert.equal(initial.station, 'PROJECT_BELVILLE_SIMULANT_TERMINAL');
    assert.equal(initial.clues.length, 6);
    assert.equal(initial.edges.length, 5);
    assert.equal(initial.artifacts.length, 3);
    assert.equal(initial.session.stabilityScore, 88);
    assert.equal(initial.frequency6Transmission.locked, true);

    // Move a pinned corkboard note and verify SQLite persists new coordinates
    const moveRes = await app.inject({
      method: 'POST',
      url: '/v1/belville/clues/its-a-simulation/position',
      payload: { posX: 222, posY: 144, pinned: true },
    });
    assert.equal(moveRes.statusCode, 200);
    const movedClue = moveRes.json().clues.find((c: any) => c.slug === 'its-a-simulation');
    assert.equal(movedClue.posX, 222);
    assert.equal(movedClue.posY, 144);

    // Decrypt a locked clue
    const decryptRes = await app.inject({
      method: 'POST',
      url: '/v1/belville/clues/same-person/decrypt',
    });
    assert.equal(decryptRes.statusCode, 200);
    const decryptedBody = decryptRes.json();
    assert.equal(decryptedBody.newlyDecrypted, true);
    assert.equal(decryptedBody.session.stabilityScore, 82);
    assert.ok(decryptedBody.session.awakeningPct > initial.session.awakeningPct);

    // Create a custom red-yarn edge
    const edgeRes = await app.inject({
      method: 'POST',
      url: '/v1/belville/edges',
      payload: { fromClueId: 'clue-ocean-boundary', toClueId: 'clue-no-children', label: 'CONFINEMENT' },
    });
    assert.equal(edgeRes.statusCode, 200);
    assert.equal(edgeRes.json().created, true);
    assert.equal(edgeRes.json().edges.length, 6);

    // Inspect and decrypt the Desk Collectible Card artifact
    const cardRes = await app.inject({
      method: 'POST',
      url: '/v1/belville/artifacts/desk-collectible-card/inspect',
      payload: { action: 'decrypt' },
    });
    assert.equal(cardRes.statusCode, 200);
    assert.equal(cardRes.json().artifact.inspected, true);
    assert.equal(cardRes.json().artifact.decrypted, true);

    // Reject wrong frequency, then decode Frequency 6
    const badSixRes = await app.inject({
      method: 'POST',
      url: '/v1/belville/decode-six',
      payload: { frequency: '99' },
    });
    assert.equal(badSixRes.statusCode, 200);
    assert.equal(badSixRes.json().accepted, false);

    const sixRes = await app.inject({
      method: 'POST',
      url: '/v1/belville/decode-six',
      payload: { frequency: '1536' },
    });
    assert.equal(sixRes.statusCode, 200);
    assert.equal(sixRes.json().accepted, true);
    assert.equal(sixRes.json().frequency6Transmission.locked, false);
    assert.match(sixRes.json().frequency6Transmission.decodedText, /J = JASON, L = LUCIA/);

    // Verify Ocean Boundary Reset restores stability to 88 while keeping awakened forensic records
    const resetRes = await app.inject({ method: 'POST', url: '/v1/belville/reset' });
    assert.equal(resetRes.statusCode, 200);
    assert.equal(resetRes.json().session.stabilityScore, 88);
    assert.equal(resetRes.json().session.frequency6Decoded, true);
  } finally {
    await app.close();
  }
});

test('Project Belville SSE stream emits initial state and preserves CORS headers', async () => {
  const app = createApp(':memory:', false, { allowUnsignedCycle: true });
  const baseUrl = await app.listen({ port: 0, host: '127.0.0.1' });
  const controller = new AbortController();

  try {
    const res = await fetch(`${baseUrl}/v1/belville/stream`, {
      headers: { Origin: 'http://127.0.0.1:3000' },
      signal: controller.signal,
    });
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') ?? '', /text\/event-stream/);
    assert.ok(res.headers.get('access-control-allow-origin'));
    const reader = res.body?.getReader();
    assert.ok(reader);
    const { value } = await reader.read();
    const text = new TextDecoder().decode(value);
    assert.match(text, /"event":"BELVILLE_STATE"/);
    assert.match(text, /PROJECT_BELVILLE_SIMULANT_TERMINAL/);
  } finally {
    controller.abort();
    await app.close();
  }
});

test('Project Belville SSE stream assigns IDs and replays events after Last-Event-ID', async () => {
  const app = createApp(':memory:', false, { allowUnsignedCycle: true });
  const baseUrl = await app.listen({ port: 0, host: '127.0.0.1' });
  const firstController = new AbortController();

  const readFrame = async (reader: ReadableStreamDefaultReader<Uint8Array>): Promise<string> => {
    const { value } = await reader.read();
    assert.ok(value);
    return new TextDecoder().decode(value);
  };

  try {
    const firstRes = await fetch(`${baseUrl}/v1/belville/stream`, {
      headers: { Origin: 'http://127.0.0.1:3000' },
      signal: firstController.signal,
    });
    const firstReader = firstRes.body?.getReader();
    assert.ok(firstReader);
    const initialFrame = await readFrame(firstReader);
    const initialId = Number(initialFrame.match(/^id: (\d+)$/m)?.[1]);
    assert.ok(Number.isSafeInteger(initialId));
    assert.match(initialFrame, /^retry: 3000$/m);
    assert.match(initialFrame, /"event":"BELVILLE_STATE"/);
    assert.match(initialFrame, /"simulation":true/);

    const resetRes = await app.inject({ method: 'POST', url: '/v1/belville/reset' });
    assert.equal(resetRes.statusCode, 200);
    const resetFrame = await readFrame(firstReader);
    const resetId = Number(resetFrame.match(/^id: (\d+)$/m)?.[1]);
    assert.equal(resetId, initialId + 1);
    assert.match(resetFrame, /"event":"BELVILLE_STATE"/);

    firstController.abort();
    const replayController = new AbortController();
    const replayRes = await fetch(`${baseUrl}/v1/belville/stream`, {
      headers: {
        Origin: 'http://127.0.0.1:3000',
        'Last-Event-ID': String(initialId),
      },
      signal: replayController.signal,
    });
    const replayReader = replayRes.body?.getReader();
    assert.ok(replayReader);
    const replayFrame = await readFrame(replayReader);
    assert.match(replayFrame, new RegExp(`^id: ${resetId}$`, 'm'));
    assert.match(replayFrame, /"event":"BELVILLE_STATE"/);
    replayController.abort();
  } finally {
    firstController.abort();
    await app.close();
  }
});
