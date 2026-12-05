/**
 * One-process view of the five layers.
 * T[i,j,k,l] = i + j + k + l. Checksum = 2·N^4·(N-1). The cell sum is not 1.
 * Ollama downtime degrades the brain to NumPy. It does not erase a verified floor.
 * The CLI appends one swarm receipt. It does not append a raw JSON line.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const DAV_SIZES = Object.freeze([4, 6, 8]);
const LEDGER_STATUSES = new Set(['VERIFIED', 'DIVERGENT', 'UNKNOWN', 'NOT_EXECUTED']);
const LEDGER_KEYS = ['agent_id', 'branch', 'evidence_hash', 'files_touched', 'next_delta', 'status', 'tests_passed', 'timestamp'];

export function expectedChecksum(n) {
  return 2 * (n ** 4) * (n - 1);
}

export function buildTensor(n) {
  if (!DAV_SIZES.includes(n)) {
    const error = new Error('UNKNOWN_TENSOR_SIZE');
    error.statusCode = 400;
    error.code = 'UNKNOWN';
    throw error;
  }
  const t = [];
  let sum = 0;
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      for (let k = 0; k < n; k += 1) {
        for (let l = 0; l < n; l += 1) {
          const value = i + j + k + l;
          t.push(value);
          sum += value;
        }
      }
    }
  }
  const attested = expectedChecksum(n);
  if (t.length !== n ** 4 || sum !== attested) {
    const error = new Error(`422 DIVERGENT N=${n} sum=${sum} expected=${attested}`);
    error.statusCode = 422;
    error.code = 'DIVERGENT';
    error.expected = attested;
    error.observed = sum;
    throw error;
  }
  return {
    t,
    checksum: sum,
    sha256: createHash('sha256').update(JSON.stringify(t)).digest('hex'),
    n,
    status: 'VERIFIED',
  };
}

export function projectTensor(n) {
  if (!DAV_SIZES.includes(n)) {
    const error = new Error('UNKNOWN_TENSOR_SIZE');
    error.statusCode = 400;
    error.code = 'UNKNOWN';
    throw error;
  }
  return Array.from({ length: n * n }, (_, row) => {
    const i = Math.floor(row / n);
    const j = row % n;
    return Array.from({ length: n * n }, (_, column) => {
      const k = Math.floor(column / n);
      const l = column % n;
      return i + j + k + l;
    });
  });
}

export function verifyTensor(n, values) {
  if (!DAV_SIZES.includes(n)) {
    const error = new Error('UNKNOWN_TENSOR_SIZE');
    error.statusCode = 400;
    error.code = 'UNKNOWN';
    throw error;
  }
  const expected = expectedChecksum(n);
  const width = n * n;
  const fail = (observed) => {
    const error = new Error('DIVERGENT');
    error.statusCode = 422;
    error.code = 'DIVERGENT';
    error.expected = expected;
    error.observed = observed;
    throw error;
  };
  if (!Array.isArray(values) || values.length !== width) fail(null);
  let observed = 0;
  for (let row = 0; row < width; row += 1) {
    const line = values[row];
    if (!Array.isArray(line) || line.length !== width) fail(observed);
    const i = Math.floor(row / n);
    const j = row % n;
    for (let column = 0; column < width; column += 1) {
      const cell = line[column];
      const k = Math.floor(column / n);
      const l = column % n;
      if (cell !== i + j + k + l) fail(observed + (typeof cell === 'number' ? cell : 0));
      observed += cell;
    }
  }
  if (observed !== expected) fail(observed);
  const sha256 = createHash('sha256').update(JSON.stringify(values)).digest('hex');
  return { status: 'VERIFIED', n, checksum: observed, width, sha256 };
}

async function probeJson(url, fetchImpl) {
  try {
    const response = await fetchImpl(url, { signal: AbortSignal.timeout(1500) });
    const text = await response.text();
    let body = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = null;
    }
    return { httpStatus: response.status, body, error: response.ok ? null : 'HTTP_' + response.status };
  } catch (error) {
    return {
      httpStatus: 0,
      body: null,
      error: error instanceof Error
        ? (typeof error.cause === 'object' && error.cause && 'code' in error.cause ? String(error.cause.code) : error.message)
        : 'PROBE_FAILED',
    };
  }
}

export function runtimeLedgerEntry(report, now = new Date()) {
  const checksums = Array.isArray(report.tensorFloor)
    ? report.tensorFloor.map((item) => `${item.n}:${item.checksum}`).join(' ')
    : 'unavailable';
  return {
    timestamp: now.toISOString(),
    agent_id: 'grok',
    branch: 'agent/grok/entity-upgrade',
    status: 'UNKNOWN',
    files_touched: ['ONE_FILE_OS.js'],
    tests_passed: null,
    evidence_hash: null,
    next_delta: `Runtime boot only. Tensor floor ${checksums}. Entity ${report.entity}. Ollama ${report.ollama?.status ?? 'UNKNOWN'}. Mesh and mirror stay NOT_EXECUTED. Not a CI gate.`,
  };
}

export function appendSwarmReceipt(ledgerPath, entry) {
  const keys = Object.keys(entry).sort();
  if (keys.join() !== LEDGER_KEYS.join()) throw new Error('LEDGER_KEYS');
  if (!LEDGER_STATUSES.has(entry.status)) throw new Error('LEDGER_STATUS');
  if (!Array.isArray(entry.files_touched) || entry.files_touched.length === 0) throw new Error('LEDGER_FILES');
  if (![true, false, null].includes(entry.tests_passed)) throw new Error('LEDGER_TESTS');
  if (entry.evidence_hash !== null && !/^[0-9a-f]{64}$/.test(entry.evidence_hash)) throw new Error('LEDGER_HASH');
  const raw = readFileSync(ledgerPath, 'utf8');
  const ledger = JSON.parse(raw);
  if (!Array.isArray(ledger.entries) || ledger.entries.length === 0) throw new Error('LEDGER_SHAPE');
  const last = Date.parse(ledger.entries[ledger.entries.length - 1].timestamp);
  if (Number.isNaN(Date.parse(entry.timestamp)) || Date.parse(entry.timestamp) < last) throw new Error('LEDGER_ORDER');
  const block = JSON.stringify(entry, null, 2).split('\n').map((line) => `    ${line}`).join('\n');
  if (!/\n {2}\]\n\}\n?$/.test(raw)) throw new Error('LEDGER_SHAPE');
  const updated = raw.replace(/\n {2}\]\n\}\n?$/, `,\n${block}\n  ]\n}\n`);
  const parsed = JSON.parse(updated);
  if (parsed.entries.length !== ledger.entries.length + 1) throw new Error('LEDGER_APPEND');
  writeFileSync(ledgerPath, updated);
  return entry;
}

export async function bootEntity(options = {}) {
  const fetchImpl = options.fetchImpl ?? fetch;
  const companionUrl = (options.companionUrl ?? 'http://127.0.0.1:8088').replace(/\/$/, '');
  const ollamaUrl = (options.ollamaUrl ?? 'http://127.0.0.1:11434').replace(/\/$/, '');
  const intent = String(options.intent ?? process.env.INTENT ?? '').trim();
  const flat = DAV_SIZES.map((n) => buildTensor(n));
  const floor = DAV_SIZES.map((n) => verifyTensor(n, projectTensor(n)));
  if (flat.some((item, index) => item.checksum !== floor[index].checksum)) {
    const error = new Error('422 DIVERGENT flat and projected checksums differ');
    error.statusCode = 422;
    error.code = 'DIVERGENT';
    throw error;
  }

  const companionProbe = await probeJson(companionUrl + '/tensor/4', fetchImpl);
  let companion = { status: 'UNKNOWN', detail: companionProbe.error ?? 'no tensor body' };
  if (companionProbe.httpStatus === 200 && companionProbe.body && Array.isArray(companionProbe.body.values)) {
    try {
      const checked = verifyTensor(4, companionProbe.body.values);
      companion = { status: 'VERIFIED', checksum: checked.checksum, sha256: checked.sha256 };
    } catch (error) {
      companion = {
        status: error && error.statusCode === 422 ? 'DIVERGENT' : 'UNKNOWN',
        detail: error instanceof Error ? error.message : 'companion tensor rejected',
      };
    }
  }

  const ollamaProbe = await probeJson(ollamaUrl + '/api/tags', fetchImpl);
  const ollama = {
    status: 'DEGRADED',
    fallback: 'NumPy-only',
    detail: ollamaProbe.httpStatus === 200
      ? 'tags endpoint answered; generation was not attested'
      : (ollamaProbe.error ?? 'offline'),
  };

  const tensorVerified = floor.length === 3 && floor.every((item) => item.status === 'VERIFIED' && item.checksum === expectedChecksum(item.n));
  const report = {
    law: 'T[i,j,k,l]=i+j+k+l; checksum=2*N^4*(N-1). T[0,0,0,0]=0, not 1.',
    identityClaim: 'DIVERGENT',
    root: intent ? { status: 'OBSERVED', chars: intent.length } : { status: 'UNKNOWN', detail: 'INTENT is empty' },
    tensorFloor: floor.map(({ n, checksum, sha256 }) => ({ n, checksum, sha256 })),
    companion,
    ollama,
    mesh: { status: 'NOT_EXECUTED', detail: 'This boot does not call Composio and does not claim 6000 tools.' },
    mirror: { status: 'NOT_EXECUTED', detail: 'No 8K renderer ran in this process.' },
    ledgerAppend: 'NOT_EXECUTED',
    entity: tensorVerified ? 'PARTIAL_SYNC' : 'UNKNOWN',
  };
  if (options.writeLedger) {
    if (!options.ledgerPath) throw new Error('LEDGER_PATH_REQUIRED');
    appendSwarmReceipt(options.ledgerPath, runtimeLedgerEntry(report, options.now ?? new Date()));
    report.ledgerAppend = 'APPENDED';
  }
  return report;
}

const direct = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (direct) {
  const report = await bootEntity();
  try {
    appendSwarmReceipt(join(process.cwd(), 'kai_ledger.json'), runtimeLedgerEntry(report));
    report.ledgerAppend = 'APPENDED';
  } catch (error) {
    report.ledgerAppend = 'NOT_EXECUTED';
    report.ledgerDetail = error instanceof Error ? error.message : 'LEDGER_WRITE_FAILED';
  }
  process.stdout.write(JSON.stringify(report, null, 2) + '\n');
  const floorHolds = report.entity === 'PARTIAL_SYNC'
    && report.tensorFloor.every((item) => item.checksum === expectedChecksum(item.n));
  process.exit(floorHolds ? 0 : 2);
}
