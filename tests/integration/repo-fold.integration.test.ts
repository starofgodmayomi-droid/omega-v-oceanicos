import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import { createApp } from '../../apps/api/dist/index.js';

/**
 * The repo/ecosystem fold: the declared outward ring compressed into one
 * attested 4×4×4×4 body, expandable back without loss, fail-closed on tamper,
 * and UNKNOWN (never invented) when the ring cannot be read.
 */
test('Repo fold compresses the outward ring into one attested, expandable body', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'omega-repo-fold-'));
  const previousRoot = process.env.OMEGA_REPO_ROOT;
  delete process.env.OMEGA_REPO_ROOT;
  const app = createApp(join(dir, 'ledger.db'), false, { allowUnsignedCycle: true });

  try {
    await app.ready();

    const fold = (await app.inject({ method: 'GET', url: '/v1/repo/fold' })).json();
    assert.equal(fold.mode, 'REPO_ECOSYSTEM_FOLD');
    assert.equal(fold.status, 'VERIFIED');
    assert.equal(fold.entityCount, 1);
    assert.equal(fold.ledgerMutation, false);
    assert.equal(fold.execution, 'NOT_EXECUTED');
    assert.equal(fold.ring.declared, fold.surfaces.length);
    assert.equal(fold.ring.observed, fold.ring.declared);
    assert.match(fold.repoDigest, /^[0-9a-f]{64}$/);

    // The three souls partition the ring and are VERIFIED only because every
    // surface in each group was actually read.
    assert.deepEqual(fold.souls.map((soul: { id: string }) => soul.id), ['brain', 'mind', 'soul']);
    assert.ok(fold.souls.every((soul: { status: string }) => soul.status === 'VERIFIED'));
    const anchored = fold.souls.flatMap((soul: { anchors: string[] }) => soul.anchors);
    assert.equal(new Set(anchored).size, anchored.length);
    assert.equal(anchored.length, fold.ring.declared);

    // The equation remembers a hash per surface and reconciles it against disk.
    assert.equal(fold.compression.status, 'COMPRESSED');
    assert.equal(fold.compression.memory, fold.ring.declared);
    assert.match(fold.compression.digest, /^[0-9a-f]{64}$/);
    assert.equal(fold.reconciliation.status, 'VERIFIED');
    assert.equal(fold.reconciliation.compared, fold.ring.declared);

    // The 4×4×4×4 projection round-trips locally.
    assert.equal(fold.projection360.projection, 'body.souls.v1');
    assert.equal(fold.projection360.records, fold.ring.declared);
    assert.equal(fold.projection360.roundTrip.status, 'VERIFIED');
    assert.equal(fold.projection360.roundTrip.lossless, true);

    // The taproot record attests the fold, executes nothing, mutates nothing.
    assert.equal(fold.taproot.status, 'VERIFIED');
    assert.equal(fold.taproot.halt, null);
    assert.equal(fold.taproot.execution, 'NOT_EXECUTED');
    assert.equal(fold.taproot.ledgerMutation, false);
    assert.equal(fold.taproot.steps.length, 5);
    assert.equal(fold.taproot.steps.find((step: { step: string }) => step.step === 'EXECUTE').status, 'NOT_EXECUTED');
    assert.match(fold.taproot.anchorDigest, /^[0-9a-f]{64}$/);

    // Lossless expansion, then a tampered payload is refused before any record.
    const expand = await app.inject({
      method: 'POST',
      url: '/v1/repo/fold/expand',
      payload: { compression: fold.projection360.compression },
    });
    assert.equal(expand.statusCode, 200);
    const expanded = expand.json();
    assert.equal(expanded.status, 'EXPANDED');
    assert.equal(expanded.digestMatches, true);
    assert.equal(expanded.entries.length, fold.ring.declared);
    assert.equal(expanded.entries[0].id, fold.surfaces[0].id);
    assert.equal(expanded.ledgerMutation, false);
    assert.equal(expanded.execution, 'NOT_EXECUTED');

    const tampered = structuredClone(fold.projection360.compression);
    tampered.cells[0].entries[0].status = 'TAMPERED';
    const refused = await app.inject({
      method: 'POST',
      url: '/api/v1/repo/fold/expand',
      payload: { compression: tampered },
    });
    assert.equal(refused.statusCode, 400);
    assert.equal(refused.json().status, 'INVALID');
    assert.ok(refused.json().issues.some((issue: { code: string }) => issue.code === 'DIGEST_MISMATCH'));

    const alias = await app.inject({ method: 'GET', url: '/api/v1/repo/fold' });
    assert.equal(alias.statusCode, 200);
    assert.equal(alias.json().mode, 'REPO_ECOSYSTEM_FOLD');
  } finally {
    if (previousRoot === undefined) delete process.env.OMEGA_REPO_ROOT;
    else process.env.OMEGA_REPO_ROOT = previousRoot;
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('A repo fold over an unreadable ring stays UNKNOWN instead of inventing souls', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'omega-repo-fold-empty-'));
  const previousRoot = process.env.OMEGA_REPO_ROOT;
  process.env.OMEGA_REPO_ROOT = dir;
  const app = createApp(join(dir, 'ledger.db'), false, { allowUnsignedCycle: true });

  try {
    await app.ready();
    const fold = (await app.inject({ method: 'GET', url: '/v1/repo/fold' })).json();
    assert.equal(fold.mode, 'REPO_ECOSYSTEM_FOLD');
    assert.equal(fold.status, 'UNKNOWN');
    assert.equal(fold.success, true);
    assert.equal(fold.ring.declared, fold.surfaces.length);
    assert.equal(fold.ring.observed, 0);
    assert.ok(fold.surfaces.every((surface: { status: string }) => surface.status === 'UNKNOWN'));
    assert.ok(fold.souls.every((soul: { status: string }) => soul.status === 'UNKNOWN'));
    assert.equal(fold.compression.status, 'HALTED');
    assert.equal(fold.compression.memory, 0);
    assert.notEqual(fold.compression.halt, null);
    assert.equal(fold.reconciliation.status, 'UNKNOWN');
    assert.equal(fold.execution, 'NOT_EXECUTED');
    assert.equal(fold.ledgerMutation, false);
    assert.match(fold.repoDigest, /^[0-9a-f]{64}$/);
    assert.equal(fold.taproot.status, 'VERIFIED');
    assert.equal(fold.taproot.execution, 'NOT_EXECUTED');
  } finally {
    if (previousRoot === undefined) delete process.env.OMEGA_REPO_ROOT;
    else process.env.OMEGA_REPO_ROOT = previousRoot;
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
