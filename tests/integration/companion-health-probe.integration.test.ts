import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import { createApp } from '../../apps/api/dist/index.js';

test('the house probes the tensor-only companion at /health, not the removed /voice route', async () => {
  const seen: string[] = [];
  const dir = mkdtempSync(join(tmpdir(), 'omega-companion-probe-'));
  const app = createApp(join(dir, 'ledger.db'), false, {
    allowUnsignedCycle: true,
    presenceOptions: {
      probeUrl: async (url: string) => {
        seen.push(url);
        return url.endsWith(':8088/health');
      },
    },
  });

  try {
    await app.ready();
    const response = await app.inject({ method: 'GET', url: '/v1/presence/state' });
    assert.equal(response.statusCode, 200);
    const voice = response.json().ports.find((port: { id: string }) => port.id === 'voice');
    assert.equal(seen.some((url) => url.endsWith('/health')), true);
    assert.equal(seen.some((url) => url.endsWith('/voice')), false);
    assert.equal(voice.online, true);
    assert.equal(voice.status, 'VERIFIED');
    assert.match(voice.detail, /\/health/);
    assert.doesNotMatch(voice.detail, /\/voice/);
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
