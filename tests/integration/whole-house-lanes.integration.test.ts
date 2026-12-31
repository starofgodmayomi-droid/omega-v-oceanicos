import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import {
  MAX_EQUATION_SURFACES,
  MAX_OBSERVED_FILE_BYTES,
  compressHouse,
  expandHouseReceipt,
  foldLanes,
  foldLanesAsync,
  namedSetDigest,
  observeSurfaces,
  observeSurfacesAsync,
  planLanes,
  type LaneFold,
  type WholeHouseObservation,
  type WholeHouseOutside,
  type WholeHouseReceipt,
} from '../../scripts/lib/whole-house.ts';

const FILE_COUNT = 70;
const NAMED_PATH = 'skills/fixture/above-ceiling.bin';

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
  // One tracked path above the observation ceiling: named with a digest, never folded.
  const named = join(dir, NAMED_PATH);
  mkdirSync(dirname(named), { recursive: true });
  writeFileSync(named, Buffer.alloc(MAX_OBSERVED_FILE_BYTES + 4096, 3));
  execFileSync('git', ['-C', dir, 'add', '-A']);
  return dir;
};

const outsideFor = (observation: WholeHouseObservation): WholeHouseOutside => ({
  ceilingBytes: MAX_OBSERVED_FILE_BYTES,
  files: observation.overCeiling,
  digest: namedSetDigest(observation.overCeiling),
});

const receiptFor = (
  folds: readonly LaneFold[],
  mode: 'sync' | 'async',
  outside: WholeHouseOutside,
): WholeHouseReceipt => {
  const house = compressHouse(folds.map((fold) => fold.report));
  assert.equal(house.status, 'COMPRESSED');
  assert.ok(house.body);
  return { mode, body: house.body, laneBodies: folds.map((fold) => fold.body), outside };
};

test('sync and async fold the same lanes to the same digests', async () => {
  const root = fixture();
  try {
    const syncObservation = observeSurfaces(root);
    const asyncObservation = await observeSurfacesAsync(root, 4);
    assert.equal(syncObservation.tracked, FILE_COUNT + 1);
    assert.equal(syncObservation.surfaces.length, FILE_COUNT);
    assert.deepEqual(
      asyncObservation.surfaces.map((surface) => [surface.id, surface.path, surface.observed]),
      syncObservation.surfaces.map((surface) => [surface.id, surface.path, surface.observed]),
    );
    assert.deepEqual(asyncObservation.overCeiling, syncObservation.overCeiling);
    assert.equal(syncObservation.overCeiling.length, 1);
    assert.equal(syncObservation.overCeiling[0].path, NAMED_PATH);
    assert.match(syncObservation.overCeiling[0].digest, /^[0-9a-f]{64}$/);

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
    const observation = observeSurfaces(root);
    const folds = foldLanes(planLanes(observation.surfaces), root);
    const receipt = receiptFor(folds, 'sync', outsideFor(observation));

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
    assert.deepEqual(asyncExpansion.outside, syncExpansion.outside);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('expansion refuses a tampered lane digest or lane body instead of reconciling it', async () => {
  const root = fixture();
  try {
    const observation = observeSurfaces(root);
    const folds = foldLanes(planLanes(observation.surfaces), root);
    const receipt = receiptFor(folds, 'sync', outsideFor(observation));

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

test('the named above-ceiling set is observed with a digest and refused when tampered', async () => {
  const root = fixture();
  try {
    const observation = observeSurfaces(root);
    const outside = outsideFor(observation);
    assert.equal(outside.files.length, 1);
    assert.equal(outside.files[0].path, NAMED_PATH);
    assert.equal(outside.files[0].bytes, MAX_OBSERVED_FILE_BYTES + 4096);
    assert.match(outside.digest, /^[0-9a-f]{64}$/);

    const folds = foldLanes(planLanes(observation.surfaces), root);
    const receipt = receiptFor(folds, 'sync', outside);

    const reconciled = await expandHouseReceipt(receipt, { root, mode: 'sync' });
    assert.equal(reconciled.reconciled, true);
    assert.equal(reconciled.outside.files, 1);
    assert.equal(reconciled.outside.reconciled, 1);
    assert.equal(reconciled.outside.digestMatches, true);
    assert.deepEqual(reconciled.outside.divergent, []);

    const tamperedDigest = JSON.parse(JSON.stringify(receipt)) as WholeHouseReceipt & {
      outside: { digest: string };
    };
    tamperedDigest.outside.digest = 'f'.repeat(64);
    const digestRefused = await expandHouseReceipt(tamperedDigest, { root, mode: 'sync' });
    assert.equal(digestRefused.reconciled, false);
    assert.ok(digestRefused.issues.some((issue) => issue.includes('DIGEST_MISMATCH')));

    writeFileSync(join(root, NAMED_PATH), Buffer.alloc(MAX_OBSERVED_FILE_BYTES + 4096, 4));
    const changed = await expandHouseReceipt(receipt, { root, mode: 'async', concurrency: 2 });
    assert.equal(changed.reconciled, false);
    assert.deepEqual(changed.outside.divergent, [NAMED_PATH]);
    assert.equal(changed.outside.reconciled, 0);
    assert.equal(changed.reconciledFiles, FILE_COUNT);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
