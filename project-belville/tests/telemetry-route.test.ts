import assert from 'node:assert/strict';
import test from 'node:test';
import { NextRequest } from 'next/server';
import { GET } from '../src/app/api/telemetry/route';
import { nextSimulatedTelemetryEvent } from '../src/lib/belvilleDb';

test('simulated telemetry SSE frames are labeled, structured, and abort-clean', async () => {
  const requestController = new AbortController();
  const request = new NextRequest('http://localhost/api/telemetry?mode=fast', {
    signal: requestController.signal,
  });
  const response = await GET(request);

  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type') ?? '', /text\/event-stream/);
  assert.equal(response.headers.get('cache-control'), 'no-cache, no-transform');

  const reader = response.body?.getReader();
  assert.ok(reader);
  try {
    const connected = await reader.read();
    assert.equal(connected.done, false);
    assert.match(new TextDecoder().decode(connected.value), /^: connected simulated=true cadenceMs=1500$/m);

    const event = await reader.read();
    assert.equal(event.done, false);
    const frame = new TextDecoder().decode(event.value);
    assert.match(frame, /^id: [^\n]+$/m);
    assert.match(frame, /^event: (pathfinding_anomaly|boundary_reset|frequency_tick)$/m);
    assert.match(frame, /^data: \{"id\":/m);
    assert.match(frame, /"simulated":true/);

    requestController.abort();
    const closed = await reader.read();
    assert.equal(closed.done, true);
  } finally {
    requestController.abort();
    await reader.cancel();
  }
});

test('telemetry route replays persisted events after Last-Event-ID before the next tick', async () => {
  const cursor = nextSimulatedTelemetryEvent();
  const replayed = nextSimulatedTelemetryEvent();
  const requestController = new AbortController();
  const request = new NextRequest('http://localhost/api/telemetry?mode=slow', {
    headers: { 'Last-Event-ID': cursor.id },
    signal: requestController.signal,
  });
  const response = await GET(request);
  const reader = response.body?.getReader();
  assert.ok(reader);

  try {
    const connected = await reader.read();
    assert.match(new TextDecoder().decode(connected.value), /^: connected simulated=true cadenceMs=7000$/m);

    const replay = await reader.read();
    const frame = new TextDecoder().decode(replay.value);
    assert.match(frame, new RegExp(`^id: ${replayed.id}$`, 'm'));
    assert.match(frame, /"simulated":true/);
  } finally {
    requestController.abort();
    await reader.cancel();
  }
});
