/**
 * Usable House floor.
 * Starts the companion when :8088 is closed, the spine when its build exists and :5000 is closed,
 * and the static house page when public/index.html exists and :3000 is closed.
 * HTTP 200 is OBSERVED. It is not VERIFIED and not TOTAL_SYNC.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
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

export function houseReport(tensor, ports, spine = 'NOT_EXECUTED', mirror = 'NOT_EXECUTED', floor = 'NOT_EXECUTED') {
  const spineNote = spine === 'NOT_EXECUTED'
    ? 'Spine was not started.'
    : spine.status === 'OBSERVED'
      ? 'Spine /health returned 200 and is only OBSERVED.'
      : `Spine is ${spine.status}.`;
  const mirrorNote = mirror === 'NOT_EXECUTED'
    ? 'Mirror was not started.'
    : mirror.status === 'OBSERVED'
      ? 'Mirror page returned 200 and is only OBSERVED.'
      : `Mirror is ${mirror.status}.`;
  return {
    house: HOUSE_NAME,
    entity: tensor.status === 'VERIFIED' ? 'PARTIAL_SYNC' : 'UNKNOWN',
    tensor,
    ports,
    spine,
    mirror,
    cognition: 'NOT_EXECUTED',
    totalSync: false,
    floor,
    next: tensor.status === 'VERIFIED'
      ? `Companion floor holds. ${spineNote} ${mirrorNote} Ollama was not started.`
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

async function pollHttp(fetchImpl, url, attempts, accept) {
  let last = { ok: false, http: 0, body: null, detail: 'unreachable' };
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const response = await fetchImpl(url, { signal: AbortSignal.timeout(1000) });
      const raw = await response.text();
      let body = null;
      try {
        body = JSON.parse(raw);
      } catch {
        body = null;
      }
      last = {
        ok: response.ok,
        http: response.status,
        body,
        html: /<!doctype html/i.test(raw) || /<html[\s>]/i.test(raw),
        detail: response.ok ? null : `HTTP_${response.status}`,
      };
      if (accept(last)) return last;
    } catch (error) {
      last = {
        ok: false,
        http: 0,
        body: null,
        detail: error instanceof Error ? error.message : 'fetch failed',
      };
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  return last;
}

export function classifySpine(result, attempted) {
  if (!attempted) return 'NOT_EXECUTED';
  if (result.http === 200) {
    return {
      status: 'OBSERVED',
      http: 200,
      readiness: result.body?.readiness ?? null,
      detail: 'GET /health returned 200. This is not a full API attestation.',
    };
  }
  if (result.http > 0) {
    return {
      status: 'DEGRADED',
      http: result.http,
      readiness: result.body?.readiness ?? null,
      detail: 'The spine answered, but it was not ready.',
    };
  }
  return { status: 'UNKNOWN', detail: result.detail };
}

export function classifyMirror(result, attempted) {
  if (!attempted) return 'NOT_EXECUTED';
  if (result.http === 200 && result.html) {
    return {
      status: 'OBSERVED',
      http: 200,
      surface: 'static-public',
      detail: 'GET / returned the static house page. VibeOS and the 8K render were not attested.',
    };
  }
  if (result.http > 0) {
    return {
      status: 'DEGRADED',
      http: result.http,
      detail: 'Port 3000 answered, but it was not the house page.',
    };
  }
  return { status: 'UNKNOWN', detail: result.detail };
}

export function readContinuumFloor(body) {
  const dav = body?.davInvariants;
  const lawHolds = dav?.n4 === 1536 && dav?.n6 === 12960 && dav?.n8 === 57344;
  const scoped = body?.status === 'VERIFIED' && body?.statusScope === 'law-and-ledger' && lawHolds;
  return {
    status: scoped ? 'VERIFIED' : 'UNKNOWN',
    scope: typeof body?.statusScope === 'string' ? body.statusScope : 'UNKNOWN',
    entityStatus: typeof body?.entityStatus === 'string' ? body.entityStatus : 'UNKNOWN',
    totalSync: false,
    assertedTotalSync: body?.totalSync === true,
    n4: dav?.n4 ?? null,
    n6: dav?.n6 ?? null,
    n8: dav?.n8 ?? null,
    wave: typeof body?.next === 'string' && body.next.trim().length > 0 ? body.next : 'UNKNOWN',
    generation: body?.generation?.status === 'NOT_EXECUTED' && body?.generation?.completion == null
      ? 'NOT_EXECUTED'
      : 'UNKNOWN',
    detail: scoped
      ? 'Continuum status is the law-and-ledger floor only.'
      : 'Continuum body did not match the law-and-ledger floor.',
  };
}

export async function runHouse(options) {
  const fetchImpl = options.fetchImpl;
  const probe = options.probe;
  const attempts = options.attempts ?? 20;
  let startedCompanion = false;
  if (!(await probe(8088))) {
    startedCompanion = true;
    options.spawnCompanion();
  }
  const tensorFetch = await pollHttp(
    fetchImpl,
    'http://127.0.0.1:8088/tensor/4',
    attempts,
    (result) => result.ok && result.body,
  );
  const tensor = tensorFetch.ok
    ? attestCompanionTensor(tensorFetch.body, 4)
    : { status: 'UNKNOWN', detail: tensorFetch.detail };
  let startedSpine = false;
  let spine = 'NOT_EXECUTED';
  if (options.spineArtifact === true) {
    const alreadyUp = await probe(5000);
    if (!alreadyUp) {
      startedSpine = options.spawnSpine() === true;
    }
    if (alreadyUp || startedSpine) {
      const health = await pollHttp(
        fetchImpl,
        'http://127.0.0.1:5000/health',
        attempts,
        (result) => result.http === 200,
      );
      spine = classifySpine(health, true);
    }
  }
  let floor = 'NOT_EXECUTED';
  if (spine !== 'NOT_EXECUTED' && spine.status === 'OBSERVED') {
    const continuum = await pollHttp(
      fetchImpl,
      'http://127.0.0.1:5000/api/v1/continuum/activation',
      attempts,
      (result) => result.ok && result.body,
    );
    floor = continuum.ok ? readContinuumFloor(continuum.body) : { status: 'UNKNOWN', detail: continuum.detail };
  }
  let startedMirror = false;
  let mirror = 'NOT_EXECUTED';
  if (options.mirrorArtifact === true) {
    const alreadyUp = await probe(3000);
    if (!alreadyUp) {
      startedMirror = options.spawnMirror() === true;
    }
    if (alreadyUp || startedMirror) {
      const page = await pollHttp(
        fetchImpl,
        'http://127.0.0.1:3000/',
        attempts,
        (result) => result.http === 200 && result.html,
      );
      mirror = classifyMirror(page, true);
    }
  }
  const ports = [];
  for (const entry of HOUSE_PORTS) {
    const open = await probe(entry.port);
    ports.push({ name: entry.name, port: entry.port, state: open ? 'LISTEN' : 'CLOSED' });
  }
  return { ...houseReport(tensor, ports, spine, mirror, floor), startedCompanion, startedSpine, startedMirror };
}

async function main() {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const report = await runHouse({
    fetchImpl: fetch,
    probe: probeTcp,
    attempts: 40,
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
    spineArtifact: existsSync(join(root, 'apps/api/dist/index.js')),
    spawnSpine() {
      const child = spawn(process.execPath, ['apps/api/dist/index.js'], {
        cwd: root,
        detached: true,
        stdio: 'ignore',
        env: {
          ...process.env,
          PORT: '5000',
          OMEGA_AUTH_MODE: 'local',
          OMEGA_PERSISTENCE: 'off',
          NODE_ENV: 'development',
        },
      });
      child.unref();
      return true;
    },
    mirrorArtifact: existsSync(join(root, 'public/index.html')),
    spawnMirror() {
      const child = spawn(process.execPath, ['scripts/house-mirror.mjs'], {
        cwd: root,
        detached: true,
        stdio: 'ignore',
        env: { ...process.env, PORT: '3000' },
      });
      child.unref();
      return true;
    },
  });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  process.exit(report.tensor.status === 'VERIFIED' ? 0 : 2);
}

const direct = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (direct) await main();
