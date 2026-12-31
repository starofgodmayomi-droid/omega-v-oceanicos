import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import {
  MAX_EQUATION_SURFACES,
  compressHouse,
  expandHouseReceipt,
  foldLanes,
  foldLanesAsync,
  observeSurfaces,
  observeSurfacesAsync,
  planLanes,
  type LaneFold,
  type WholeHouseReceipt,
} from '../../scripts/lib/whole-house.ts';

const FILE_COUNT = 70;

const fixture = (): string => {
  const dir = mkdtempSync(join(tmpdir(), 'whole-house-lanes-'));
  execFileSync('git', ['-C', dir, 'init', '-q']);
  const buckets = ['docs', 'packages/mini/src', 'apps/web/src'];
  for (let index = 0; index < FILE_COUNT; index += 1) {
    const bucket = buckets[index % buckets.length];
    const path = join(dir, bucket, `fixture-${String(index).padStart(2, '0')}.ts`);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, `export const fixture${index} = ${index};\n`);
  }
  execFileSync('git', ['-C', dir, 'add', '-A']);
  return dir;
};

const receiptFor = (folds: readonly LaneFold[], mode: 'sync' | 'async'): WholeHouseReceipt => {
  const house = compressHouse(folds.map((fold) => fold.report));
  assert.equal(house.status, 'COMPRESSED');
  assert.ok(house.body);
  return { mode, body: house.body, laneBodies: folds.map((fold) => fold.body) };
};

test('sync and async fold the same lanes to the same digests', async () => {
  const root = fixture();
  try {
    const syncObservation = observeSurfaces(root);
    const asyncObservation = await observeSurfacesAsync(root, 4);
    assert.equal(syncObservation.tracked, FILE_COUNT);
    assert.equal(syncObservation.surfaces.length, FILE_COUNT);
    assert.deepEqual(
      asyncObservation.surfaces.map((surface) => [surface.id, surface.path, surface.observed]),
      syncObservation.surfaces.map((surface) => [surface.id, surface.path, surface.observed]),
    );

    const lanes = planLanes(syncObservation.surfaces);
    assert.equal(lanes.length, 2);
    assert.equal(lanes[0].length, MAX_EQUATION_SURFACES);

    const syncFolds = foldLanes(lanes, root);
    const asyncFolds = await foldLanesAsync(lanes, { root, concurrency: 2 });
    assert.deepEqual(
      asyncFolds.map((fold) => fold.report),
      syncFolds.map((fold) => fold.report),
    );
    assert.ok(syncFolds.every((fold) => fold.report.reconciliation === 'VERIFIED'));

    const syncHouse = compressHouse(syncFolds.map((fold) => fold.report));
    const asyncHouse = compressHouse(asyncFolds.map((fold) => fold.report));
    assert.equal(asyncHouse.body?.digest, syncHouse.body?.digest);
    assert.equal(syncHouse.upgrade.execution, 'NOT_EXECUTED');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('expansion reverses the receipt lane by lane and reconciles every folded file', async () => {
  const root = fixture();
  try {
    const folds = foldLanes(planLanes(observeSurfaces(root).surfaces), root);
    const receipt = receiptFor(folds, 'sync');

    const syncExpansion = await expandHouseReceipt(receipt, { root, mode: 'sync' });
    assert.equal(syncExpansion.status, 'EXPANDED');
    assert.equal(syncExpansion.reconciled, true);
    assert.equal(syncExpansion.lanes.length, 2);
    assert.equal(syncExpansion.reconciledFiles, FILE_COUNT);
    assert.deepEqual(syncExpansion.issues, []);

    const asyncExpansion = await expandHouseReceipt(receipt, { root, mode: 'async', concurrency: 2 });
    assert.equal(asyncExpansion.reconciled, true);
    assert.equal(asyncExpansion.reconciledFiles, FILE_COUNT);
    assert.equal(asyncExpansion.digest, syncExpansion.digest);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('expansion refuses a tampered lane digest or lane body instead of reconciling it', async () => {
  const root = fixture();
  try {
    const folds = foldLanes(planLanes(observeSurfaces(root).surfaces), root);
    const receipt = receiptFor(folds, 'sync');

    const tamperedDigest = JSON.parse(JSON.stringify(receipt)) as WholeHouseReceipt & {
      laneBodies: Array<{ digest: string; memory: Array<{ observed: string }> } | null>;
    };
    assert.ok(tamperedDigest.laneBodies[0]);
    tamperedDigest.laneBodies[0].digest = 'f'.repeat(64);
    const digestRefused = await expandHouseReceipt(tamperedDigest, { root, mode: 'sync' });
    assert.equal(digestRefused.reconciled, false);
    assert.ok(digestRefused.issues.some((issue) => issue.includes('DIGEST_MISMATCH')));
    assert.equal(digestRefused.lanes[0].digestMatches, false);

    const tamperedBody = JSON.parse(JSON.stringify(receipt)) as WholeHouseReceipt & {
      laneBodies: Array<{ digest: string; memory: Array<{ observed: string }> } | null>;
    };
    assert.ok(tamperedBody.laneBodies[1]);
    tamperedBody.laneBodies[1].memory[0].observed = '0'.repeat(64);
    const bodyRefused = await expandHouseReceipt(tamperedBody, { root, mode: 'sync' });
    assert.equal(bodyRefused.reconciled, false);
    assert.ok(bodyRefused.lanes[1].issues.length > 0);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
