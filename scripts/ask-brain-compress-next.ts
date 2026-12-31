/**
 * Ask the local brain what the House should compress next.
 *
 *   node scripts/ask-brain-compress-next.ts [root] [--brain-url=<url>] [--model=<name>] [--timeout-ms=<n>]
 *
 * The House reads its own compression state (tracked paths, the paths above the
 * observation ceiling that were named, not folded) and puts one bounded question
 * to the local brain at `:11434`. The answer is recorded verbatim and stays an
 * opinion: `verified` is false and `permission` stays `NOT_EXECUTED`, in every
 * status including `ANSWERED`.
 *
 * Fail-closed: with no brain listening the same report is produced with
 * `status=UNREACHABLE` and `answer=null`, exit 0 — an absent brain is a state,
 * not an error. Exit 2 only when the House's own state cannot be read.
 */
import { askBrainForNextCompression } from './lib/brain-compress-next.ts';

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
const timeoutMs = Number(flags.get('timeout-ms') ?? 20_000);
if (!Number.isInteger(timeoutMs) || timeoutMs < 1) {
  process.stderr.write('--timeout-ms must be a positive integer\n');
  process.exit(2);
}

const main = async (): Promise<void> => {
  const report = await askBrainForNextCompression({
    root,
    brainUrl: flags.get('brain-url') ?? undefined,
    model: flags.get('model') ?? undefined,
    timeoutMs,
  });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
};

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
  process.exit(2);
});
