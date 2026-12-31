import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import {
  REPO_OUTWARD_RING,
  compressSpiritBodySoulWave,
  observeOutwardFiles,
} from '../../packages/mini/dist/index.js';
import { createApp } from '../../apps/api/dist/index.js';

const WAVE_LAW = 'omega.spirit-body-soul-wave.v1';

const fold = (digests: Record<string, string>): string =>
  createHash('sha256')
    .update(
      JSON.stringify({
        law: WAVE_LAW,
        axes: { spirit: digests.spirit, body: digests.body, soul: digests.soul },
      }),
    )
    .digest('hex');

const writeRing = (root: string): void => {
  for (const surface of REPO_OUTWARD_RING) {
    const target = join(root, surface.path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, `evidence:${surface.id}\n`);
  }
};

const withRepoRoot = async (run: (root: string) => Promise<void>): Promise<void> => {
  const root = mkdtempSync(join(tmpdir(), 'omega-wave-'));
  const previous = process.env.OMEGA_REPO_ROOT;
  process.env.OMEGA_REPO_ROOT = root;
  try {
    writeRing(root);
    await run(root);
  } finally {
    if (previous === undefined) delete process.env.OMEGA_REPO_ROOT;
    else process.env.OMEGA_REPO_ROOT = previous;
    rmSync(root, { recursive: true, force: true });
  }
};

test('GET /v1/ecosystem/wave folds the ring onto three axes and reconciles the round trip', async () => {
  await withRepoRoot(async (root) => {
    const app = createApp(join(root, 'ledger.db'), false, { allowUnsignedCycle: true });
    try {
      const response = await app.inject({ method: 'GET', url: '/v1/ecosystem/wave' });
      const payload = response.json();
      assert.equal(response.statusCode, 200);
      assert.equal(payload.status, 'COMPRESSED');
      assert.equal(payload.evidence, 'FILESYSTEM_ASYNC_READ');
      assert.equal(payload.ring, REPO_OUTWARD_RING.length);
      assert.equal(payload.remembered, REPO_OUTWARD_RING.length);
      assert.equal(payload.execution, 'NOT_EXECUTED');
      assert.deepEqual(
        payload.axes.map((axis: { axis: string }) => axis.axis),
        ['spirit', 'body', 'soul'],
      );
      const digests = Object.fromEntries(
        payload.axes.map((axis: { axis: string; digest: string }) => [axis.axis, axis.digest]),
      );
      assert.equal(payload.digest, fold(digests));
      assert.ok(payload.wave);

      const expanded = await app.inject({
        method: 'POST',
        url: '/v1/ecosystem/wave/expand',
        payload: { wave: payload.wave },
      });
      assert.equal(expanded.statusCode, 200);
      assert.equal(expanded.json().status, 'VERIFIED');
      assert.equal(expanded.json().entries, REPO_OUTWARD_RING.length);
      assert.equal(expanded.json().reconciliation.compared, REPO_OUTWARD_RING.length);

      const tampered = await app.inject({
        method: 'POST',
        url: '/v1/ecosystem/wave/expand',
        payload: { wave: { ...payload.wave, digest: 'f'.repeat(64) } },
      });
      assert.equal(tampered.statusCode, 400);
      assert.equal(tampered.json().status, 'INVALID');
    } finally {
      await app.close();
    }
  });
});

test('a changed file makes its axis DIVERGENT and the wave stops being VERIFIED', async () => {
  await withRepoRoot(async (root) => {
    const wave = compressSpiritBodySoulWave(
      observeOutwardFiles(root, REPO_OUTWARD_RING).surfaces,
    ).body;
    assert.ok(wave);
    // README.md sits on the soul axis; one changed byte must not stay VERIFIED.
    writeFileSync(join(root, 'README.md'), 'changed after the wave was folded\n');

    const app = createApp(join(root, 'ledger.db'), false, { allowUnsignedCycle: true });
    try {
      const changed = await app.inject({
        method: 'POST',
        url: '/v1/ecosystem/wave/expand',
        payload: { wave },
      });
      assert.equal(changed.statusCode, 200);
      assert.equal(changed.json().status, 'DIVERGENT');
      assert.equal(changed.json().axes.soul, 'DIVERGENT');
      assert.equal(changed.json().axes.spirit, 'VERIFIED');
    } finally {
      await app.close();
    }
  });
});
