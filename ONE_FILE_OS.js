/**
 * One-process view of the five layers.
 * The DAV floor is computed here. Mesh, mirror, and ledger writes are not.
 * T[i,j,k,l] = i + j + k + l. That sum is not identically 1.
 */
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

export const DAV_SIZES = Object.freeze([4, 6, 8]);

export function expectedChecksum(n) {
  return 2 * (n ** 4) * (n - 1);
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

export async function bootEntity(options = {}) {
  const fetchImpl = options.fetchImpl ?? fetch;
  const companionUrl = (options.companionUrl ?? 'http://127.0.0.1:8088').replace(/\/$/, '');
  const ollamaUrl = (options.ollamaUrl ?? 'http://127.0.0.1:11434').replace(/\/$/, '');
  const intent = String(options.intent ?? process.env.INTENT ?? '').trim();
  const floor = [];
  for (const n of DAV_SIZES) floor.push(verifyTensor(n, projectTensor(n)));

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
    status: 'UNKNOWN',
    detail: ollamaProbe.httpStatus === 200
      ? 'tags endpoint answered; no generation was requested or attested'
      : (ollamaProbe.error ?? 'offline'),
  };

  const tensorVerified = floor.length === 3 && floor.every((item) => item.status === 'VERIFIED');
  return {
    law: 'T[i,j,k,l]=i+j+k+l; checksum=2*N^4*(N-1). The cell sum is not identically 1.',
    identityClaim: 'DIVERGENT',
    root: intent ? { status: 'OBSERVED', chars: intent.length } : { status: 'UNKNOWN', detail: 'INTENT is empty' },
    tensorFloor: tensorVerified ? floor.map(({ n, checksum, sha256 }) => ({ n, checksum, sha256 })) : floor,
    companion,
    ollama,
    mesh: { status: 'NOT_EXECUTED', detail: 'This boot does not call Composio and does not claim 6000 tools.' },
    mirror: { status: 'NOT_EXECUTED', detail: 'No 8K renderer ran in this process.' },
    ledgerAppend: 'NOT_EXECUTED',
    entity: tensorVerified && companion.status === 'VERIFIED' && ollama.status === 'VERIFIED' ? 'VERIFIED' : 'UNKNOWN',
  };
}

const direct = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (direct) {
  const report = await bootEntity();
  process.stdout.write(JSON.stringify(report, null, 2) + '\n');
  process.exit(report.tensorFloor.every((item) => item.checksum > 0) ? 0 : 2);
}
