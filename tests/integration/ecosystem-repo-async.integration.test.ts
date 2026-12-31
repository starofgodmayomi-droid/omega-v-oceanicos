import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import {
  REPO_OUTWARD_RING,
  compressRepoEquation,
  observeOutwardFiles,
} from '../../packages/mini/dist/index.js';
import { createApp } from '../../apps/api/dist/index.js';

const writeRing = (root: string): void => {
  for (const surface of REPO_OUTWARD_RING) {
    const target = join(root, surface.path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, `evidence:${surface.id}\n`);
  }
};

const withRepoRoot = async (run: (root: string) => Promise<void>): Promise<void> => {
  const root = mkdtempSync(join(tmpdir(), 'omega-repo-ring-'));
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

test('GET /v1/ecosystem/repo awaits a disk read of the outward ring and reconciles it', async () => {
  await withRepoRoot(async (root) => {
    const app = createApp(join(root, 'ledger.db'), false, { allowUnsignedCycle: true });
    try {
      const response = await app.inject({ method: 'GET', url: '/v1/ecosystem/repo' });
      const payload = response.json();
      assert.equal(response.statusCode, 200);
      assert.equal(payload.evidence, 'FILESYSTEM_ASYNC_READ');
      assert.equal(payload.status, 'COMPRESSED');
      assert.equal(payload.remembered, REPO_OUTWARD_RING.length);
      assert.equal(payload.ring, REPO_OUTWARD_RING.length);
      assert.equal(payload.reconciliation, 'VERIFIED');
      assert.equal(payload.upgrade.execution, 'NOT_EXECUTED');
      // The awaited read must agree with the synchronous observer of the same bytes.
      const sync = compressRepoEquation(observeOutwardFiles(root, REPO_OUTWARD_RING).surfaces);
      assert.equal(payload.digest, sync.body?.digest);
    } finally {
      await app.close();
    }
  });
});

test('a changed file reconciles DIVERGENT and a tampered digest is refused', async () => {
  await withRepoRoot(async (root) => {
    const body = compressRepoEquation(observeOutwardFiles(root, REPO_OUTWARD_RING).surfaces).body;
    assert.ok(body);
    writeFileSync(join(root, REPO_OUTWARD_RING[0].path), 'changed after compression\n');
    const app = createApp(join(root, 'ledger.db'), false, { allowUnsignedCycle: true });
    try {
      const changed = await app.inject({
        method: 'POST',
        url: '/v1/ecosystem/repo/expand',
        payload: { compression: body },
      });
      assert.equal(changed.statusCode, 200);
      assert.equal(changed.json().status, 'DIVERGENT');
      assert.equal(changed.json().reconciliation.status, 'DIVERGENT');

      const tampered = await app.inject({
        method: 'POST',
        url: '/v1/ecosystem/repo/expand',
        payload: { compression: { ...body, digest: 'f'.repeat(64) } },
      });
      assert.equal(tampered.statusCode, 400);
      assert.equal(tampered.json().status, 'INVALID');
    } finally {
      await app.close();
    }
  });
});
