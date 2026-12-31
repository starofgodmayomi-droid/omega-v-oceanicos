/**
 * Compress the whole tracked House, not only the declared outward ring.
 *
 * The equation folds at most MAX_EQUATION_SURFACES surfaces at once, so the House
 * enters in bounded lanes: every readable tracked file is hashed into a lane of at
 * most 64 surfaces, each lane is folded and expanded back, and the lane digests are
 * folded into one body. Files above MAX_OBSERVED_FILE_BYTES are named, never dropped.
 *
 * Two execution modes fold the same lanes: `sync` (one lane at a time) and `async`
 * (lanes interleaved through the bounded parallel runtime). Both hash the same files
 * in the same order, so both must report the same lane digests and House digest.
 *
 *   node scripts/compress-whole-house.ts [root] [--mode=sync|async] [--concurrency=N] [--bodies=<path>]
 *
 * --bodies writes the receipt that scripts/expand-whole-house.ts reverses.
 *
 * COMPRESSED means this process read each folded file inside the repo and the bytes
 * were non-empty. It is not a deploy, a merge, or permission to upgrade:
 * upgrade.execution stays NOT_EXECUTED.
 */
import { writeFileSync } from 'node:fs';
import {
  MAX_EQUATION_SURFACES,
  MAX_OBSERVED_FILE_BYTES,
  compressHouse,
  foldLanes,
  foldLanesAsync,
  namedSetDigest,
  observeSurfaces,
  observeSurfacesAsync,
  planLanes,
  type WholeHouseMode,
  type WholeHouseOutside,
  type WholeHouseReceipt,
} from './lib/whole-house.ts';

const args = process.argv.slice(2);
const flags = new Map<string, string>();
const positional: string[] = [];
for (const arg of args) {
  if (arg.startsWith('--')) {
    const [key, value = 'true'] = arg.slice(2).split('=');
    flags.set(key, value);
  } else {
    positional.push(arg);
  }
}

const root = positional[0] ?? process.cwd();
const mode: WholeHouseMode = flags.get('mode') === 'async' ? 'async' : 'sync';
const concurrency = Number(flags.get('concurrency') ?? 4);
if (!Number.isInteger(concurrency) || concurrency < 1) {
  process.stderr.write('--concurrency must be a positive integer\n');
  process.exit(2);
}
const bodiesPath = flags.get('bodies') ?? null;

const main = async (): Promise<void> => {
  const observation =
    mode === 'async' ? await observeSurfacesAsync(root) : observeSurfaces(root);
  const lanes = planLanes(observation.surfaces);
  const folds =
    mode === 'async'
      ? await foldLanesAsync(lanes, { root, concurrency })
      : foldLanes(lanes, root);

  const laneReports = folds.map((fold) => fold.report);
  const house = compressHouse(laneReports);
  // The named set is observed, never folded: a streamed digest per above-ceiling path.
  const outside: WholeHouseOutside = {
    ceilingBytes: MAX_OBSERVED_FILE_BYTES,
    files: observation.overCeiling,
    digest: namedSetDigest(observation.overCeiling),
  };

  const report = {
    root,
    law: 'ECOSYSTEM_BODY.md',
    mode,
    concurrency: mode === 'async' ? concurrency : 1,
    tracked: observation.tracked,
    folded: observation.surfaces.length,
    lanes: laneReports.length,
    laneCapacity: MAX_EQUATION_SURFACES,
    fileCeilingBytes: MAX_OBSERVED_FILE_BYTES,
    overCeiling: observation.overCeiling,
    outside: {
      ceilingBytes: outside.ceilingBytes,
      files: outside.files.length,
      digest: outside.digest,
    },
    unreadable: observation.unreadable,
    laneReports,
    status: house.status,
    digest: house.body?.digest ?? null,
    remembered: house.body?.memory.length ?? 0,
    halt: house.body?.halt ?? null,
    upgrade: house.upgrade,
    issues: house.issues,
    receiptPath: bodiesPath,
    evidenceBoundary:
      'COMPRESSED means every folded file was read inside the repo and was non-empty; files above the observation ceiling are named with a streamed digest of their bytes, never folded. It is not a deploy, a merge, or permission to upgrade. upgrade.execution stays NOT_EXECUTED.',
  };

  if (bodiesPath && house.body) {
    const receipt: WholeHouseReceipt = {
      mode,
      body: house.body,
      laneBodies: folds.map((fold) => fold.body),
      outside,
    };
    writeFileSync(bodiesPath, `${JSON.stringify(receipt, null, 2)}\n`);
  }

  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);

  const reconciled = laneReports.every(
    (lane) => lane.status === 'COMPRESSED' && lane.reconciliation === 'VERIFIED',
  );
  if (house.status === 'COMPRESSED' && reconciled) process.exit(0);
  if (house.status === 'INVALID' || house.body?.halt) process.exit(2);
  process.exit(1);
};

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
  process.exit(2);
});
