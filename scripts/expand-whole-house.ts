/**
 * Expand a whole-House receipt back to the files it was folded from.
 *
 * `scripts/compress-whole-house.ts --bodies=<path>` writes the receipt this
 * command reverses: the House body yields the lane digests, each lane body
 * yields its file entries, and every entry is re-read from the checkout and
 * compared to the hash it was folded from.
 *
 *   node scripts/expand-whole-house.ts <receipt.json|-> [--mode=sync|async] [--concurrency=N] [--root=<path>]
 *
 * Exit 0 only when every lane digest matches, every folded file reconciles to its
 * checkout bytes, and every named above-ceiling file still hashes to the digest
 * the receipt recorded. A tampered lane or named-set digest is refused, never
 * reconciled.
 * EXPANDED is a local round trip, not a deploy, a merge, or permission to
 * upgrade: upgrade.execution stays NOT_EXECUTED.
 */
import { readFileSync } from 'node:fs';
import { expandHouseReceipt, type WholeHouseMode } from './lib/whole-house.ts';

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

const source = positional[0];
if (!source) {
  process.stderr.write(
    'usage: expand-whole-house.ts <receipt.json|-> [--mode=sync|async] [--concurrency=N] [--root=<path>]\n',
  );
  process.exit(2);
}

const mode: WholeHouseMode = flags.get('mode') === 'async' ? 'async' : 'sync';
const concurrency = Number(flags.get('concurrency') ?? 4);
if (!Number.isInteger(concurrency) || concurrency < 1) {
  process.stderr.write('--concurrency must be a positive integer\n');
  process.exit(2);
}
const root = flags.get('root') ?? process.cwd();

const main = async (): Promise<void> => {
  let parsed: unknown;
  try {
    const raw = source === '-' ? readFileSync(0, 'utf8') : readFileSync(source, 'utf8');
    parsed = JSON.parse(raw);
  } catch (error) {
    process.stderr.write(
      `receipt is not readable JSON: ${error instanceof Error ? error.message : String(error)}\n`,
    );
    process.exit(2);
  }

  const expansion = await expandHouseReceipt(parsed, { root, mode, concurrency });
  const report = {
    root,
    source,
    law: 'ECOSYSTEM_BODY.md',
    mode,
    concurrency: mode === 'async' ? concurrency : 1,
    status: expansion.status,
    digest: expansion.digest,
    digestMatches: expansion.digestMatches,
    lanes: expansion.lanes.length,
    reconciledLanes: expansion.lanes.filter(
      (lane) => lane.digestMatches && lane.divergent.length === 0 && lane.issues.length === 0,
    ).length,
    reconciledFiles: expansion.reconciledFiles,
    outside: expansion.outside,
    laneReports: expansion.lanes,
    issues: expansion.issues,
    reconciled: expansion.reconciled,
    evidenceBoundary:
      'EXPANDED means every lane body matched the House lane digest, every folded file was re-read from the checkout with the same hash, and every named above-ceiling file still hashes to the digest the receipt recorded for it. It is a local round trip, not a deploy, a merge, or permission to upgrade. upgrade.execution stays NOT_EXECUTED.',
  };
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);

  if (expansion.reconciled) process.exit(0);
  if (expansion.status === 'INVALID' || expansion.issues.length > 0) process.exit(2);
  process.exit(1);
};

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
  process.exit(2);
});
