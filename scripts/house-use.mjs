/**
 * Usable House floor.
 * Starts the Python companion only when :8088 is closed, then recomputes T[i,j,k,l].
 * Other ports are probed. They are not started and not called VERIFIED.
 */
import { spawn } from 'node:child_process';
import { connect } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const HOUSE_NAME = 'ΩΔVRØ House of Intelligence';

export const HOUSE_PORTS = Object.freeze([
  { name: 'companion', port: 8088 },
  { name: 'spine', port: 5000 },
  { name: 'ollama', port: 11434 },
  { name: 'mirror', port: 3000 },
]);

export function expectedChecksum(n) {
  return 2 * (n ** 4) * (n - 1);
}

export function attestCompanionTensor(body, n = 4) {
  const width = n * n;
  const values = body?.values;
  const fail = (detail, observed = null) => ({
    status: 'DIVERGENT',
    n,
    expected: expectedChecksum(n),
    observed,
    detail,
  });
  if (!Array.isArray(values) || values.length !== width) return fail('values shape');
  let sum = 0;
  for (let row = 0; row < width; row += 1) {
    const line = values[row];
    if (!Array.isArray(line) || line.length !== width) return fail('row shape', sum);
    const i = Math.floor(row / n);
    const j = row % n;
    for (let column = 0; column < width; column += 1) {
      const cell = line[column];
      const expectedCell = i + j + Math.floor(column / n) + (column % n);
      if (cell !== expectedCell) return fail(`cell ${row},${column}`, cell);
      sum += cell;
    }
  }
  const expected = expectedChecksum(n);
  if (sum !== expected || body?.invariants?.checksum !== expected || values[0][0] !== 0) {
    return fail('checksum', sum);
  }
  return { status: 'VERIFIED', n, checksum: sum, origin: 0 };
}

export function houseReport(tensor, ports) {
  return {
    house: HOUSE_NAME,
    entity: tensor.status === 'VERIFIED' ? 'PARTIAL_SYNC' : 'UNKNOWN',
    tensor,
    ports,
    spine: 'NOT_EXECUTED',
    mirror: 'NOT_EXECUTED',
    cognition: 'NOT_EXECUTED',
    totalSync: false,
    next: tensor.status === 'VERIFIED'
      ? 'Companion floor holds. Spine, mirror, and Ollama were not started by this command.'
      : 'Companion tensor did not verify. Do not treat the house as up.',
  };
}

export function probeTcp(port, timeoutMs = 400) {
  return new Promise((resolve) => {
    const socket = connect({ host: '127.0.0.1', port, timeout: timeoutMs });
    let settled = false;
    const finish = (open) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(open);
    };
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
  });
}

async function waitForTensor(fetchImpl, url, attempts) {
  let last = 'unreachable';
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const response = await fetchImpl(url, { signal: AbortSignal.timeout(1000) });
      if (response.ok) return { ok: true, body: await response.json() };
      last = `HTTP_${response.status}`;
    } catch (error) {
      last = error instanceof Error ? error.message : 'fetch failed';
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  return { ok: false, detail: last };
}

export async function runHouse(options) {
  const fetchImpl = options.fetchImpl;
  const probe = options.probe;
  const spawnCompanion = options.spawnCompanion;
  let startedCompanion = false;
  if (!(await probe(8088))) {
    startedCompanion = true;
    spawnCompanion();
  }
  const tensorFetch = await waitForTensor(fetchImpl, 'http://127.0.0.1:8088/tensor/4', options.attempts ?? 20);
  const tensor = tensorFetch.ok
    ? attestCompanionTensor(tensorFetch.body, 4)
    : { status: 'UNKNOWN', detail: tensorFetch.detail };
  const ports = [];
  for (const entry of HOUSE_PORTS) {
    const open = await probe(entry.port);
    ports.push({ name: entry.name, port: entry.port, state: open ? 'LISTEN' : 'CLOSED' });
  }
  return { ...houseReport(tensor, ports), startedCompanion };
}

async function main() {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const report = await runHouse({
    fetchImpl: fetch,
    probe: probeTcp,
    attempts: 20,
    spawnCompanion() {
      const python = process.env.PYTHON || 'python3';
      const child = spawn(python, ['main.py'], {
        cwd: join(root, 'companion', 'python'),
        detached: true,
        stdio: 'ignore',
        env: { ...process.env, PORT: '8088' },
      });
      child.unref();
    },
  });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  process.exit(report.tensor.status === 'VERIFIED' ? 0 : 2);
}

const direct = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (direct) await main();
