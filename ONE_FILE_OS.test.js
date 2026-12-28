import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { appendSwarmReceipt, bootEntity, buildTensor, projectTensor, runtimeLedgerEntry, verifyTensor } from './ONE_FILE_OS.js';

test('DAV floor matches 1536, 12960, and 57344, and the origin cell is 0', () => {
  const expected = new Map([[4, 1536], [6, 12960], [8, 57344]]);
  for (const [n, checksum] of expected) {
    const grid = projectTensor(n);
    const flat = buildTensor(n);
    assert.equal(grid[0][0], 0);
    assert.equal(flat.t[0], 0);
    assert.notEqual(grid[0][0], 1);
    const receipt = verifyTensor(n, grid);
    assert.equal(receipt.status, 'VERIFIED');
    assert.equal(receipt.checksum, checksum);
    assert.equal(flat.checksum, checksum);
    assert.equal(flat.t.length, n ** 4);
  }
});

test('a tampered cell is 422 DIVERGENT', () => {
  const grid = projectTensor(8);
  grid[0][0] = 99;
  assert.throws(() => verifyTensor(8, grid), (error) => error.statusCode === 422 && error.code === 'DIVERGENT');
});

test('an unsupported size is 400 UNKNOWN', () => {
  assert.throws(() => projectTensor(5), (error) => error.statusCode === 400 && error.code === 'UNKNOWN');
  assert.throws(() => buildTensor(5), (error) => error.statusCode === 400 && error.code === 'UNKNOWN');
});

test('a verified floor is PARTIAL_SYNC when Ollama is down, and the ledger append is schema-valid', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'one-file-ledger-'));
  const ledgerPath = join(directory, 'kai_ledger.json');
  const prior = {
    timestamp: '2026-11-18T19:38:55.089Z',
    agent_id: 'antigravity',
    branch: 'agent/gemini/global-water-continuum',
    status: 'VERIFIED',
    files_touched: ['apps/web/src/VibeOS.tsx'],
    tests_passed: true,
    evidence_hash: 'b0b54572014797eddcc0c885bfce66b6c4964d0bedf49b225937b804c0adbb83',
    next_delta: 'prior',
  };
  writeFileSync(ledgerPath, JSON.stringify({
    protocol: 'ΩVØØS-SWARM/1',
    checksum: '30013030',
    append_only: true,
    entries: [prior],
  }, null, 2) + '\n');
  const report = await bootEntity({
    intent: '',
    writeLedger: true,
    ledgerPath,
    now: new Date('2026-12-02T19:10:00.000Z'),
    fetchImpl: async () => {
      throw new Error('offline');
    },
  });
  assert.equal(report.identityClaim, 'DIVERGENT');
  assert.deepEqual(report.tensorFloor.map((item) => item.checksum), [1536, 12960, 57344]);
  assert.equal(report.companion.status, 'UNKNOWN');
  assert.equal(report.ollama.status, 'DEGRADED');
  assert.equal(report.ollama.fallback, 'NumPy-only');
  assert.equal(report.mesh.status, 'NOT_EXECUTED');
  assert.equal(report.mirror.status, 'NOT_EXECUTED');
  assert.equal(report.ledgerAppend, 'APPENDED');
  assert.equal(report.entity, 'PARTIAL_SYNC');
  const stored = JSON.parse(readFileSync(ledgerPath, 'utf8'));
  assert.equal(stored.entries.length, 2);
  assert.deepEqual(stored.entries[0], prior);
  assert.equal(stored.entries[1].status, 'UNKNOWN');
  assert.equal(stored.entries[1].tests_passed, null);
  assert.equal(stored.entries[1].evidence_hash, null);
  assert.match(stored.entries[1].next_delta, /1536/);
  assert.doesNotMatch(readFileSync(ledgerPath, 'utf8'), /\}\n\{/);
});

test('boot verifies a companion grid and still does not call the mesh or promote Ollama', async () => {
  const grid = projectTensor(4);
  const report = await bootEntity({
    intent: '∆VRØ💧',
    fetchImpl: async (url) => {
      if (String(url).endsWith('/tensor/4')) {
        return new Response(JSON.stringify({ values: grid }), { status: 200 });
      }
      return new Response('{}', { status: 200 });
    },
  });
  assert.equal(report.root.status, 'OBSERVED');
  assert.equal(report.root.chars, 5);
  assert.equal(report.companion.status, 'VERIFIED');
  assert.equal(report.companion.checksum, 1536);
  assert.equal(report.ollama.status, 'DEGRADED');
  assert.equal(report.ollama.fallback, 'NumPy-only');
  assert.equal(report.mesh.status, 'NOT_EXECUTED');
  assert.equal(report.ledgerAppend, 'NOT_EXECUTED');
  assert.equal(report.entity, 'PARTIAL_SYNC');
  assert.equal(runtimeLedgerEntry(report, new Date('2026-12-02T19:11:00.000Z')).status, 'UNKNOWN');
});

test('direct boot leaves the shared swarm ledger unchanged', () => {
  const directory = mkdtempSync(join(tmpdir(), 'one-file-boot-'));
  const ledgerPath = join(directory, 'kai_ledger.json');
  const prior = {
    timestamp: '2020-01-01T00:00:00.000Z',
    agent_id: 'test',
    branch: 'agent/test/prior',
    status: 'UNKNOWN',
    files_touched: ['prior'],
    tests_passed: null,
    evidence_hash: null,
    next_delta: 'prior',
  };
  writeFileSync(ledgerPath, JSON.stringify({ entries: [prior] }, null, 2) + '\n');
  const ledgerBefore = readFileSync(ledgerPath, 'utf8');

  const scriptPath = fileURLToPath(new URL('./ONE_FILE_OS.js', import.meta.url));
  const result = spawnSync(process.execPath, [scriptPath], { cwd: directory, encoding: 'utf8' });

  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).ledgerAppend, 'NOT_EXECUTED');
  assert.equal(readFileSync(ledgerPath, 'utf8'), ledgerBefore);
});
