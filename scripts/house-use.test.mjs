import assert from 'node:assert/strict';
import test from 'node:test';
import { attestCompanionTensor, expectedChecksum, houseReport, readContinuumFloor, runHouse } from './house-use.mjs';

function grid(n) {
  const width = n * n;
  return Array.from({ length: width }, (_, row) => {
    const i = Math.floor(row / n);
    const j = row % n;
    return Array.from({ length: width }, (_, column) => i + j + Math.floor(column / n) + (column % n));
  });
}

test('companion N=4 grid verifies only when every cell and the checksum match', () => {
  const values = grid(4);
  const receipt = attestCompanionTensor({ values, invariants: { checksum: 1536 } }, 4);
  assert.equal(receipt.status, 'VERIFIED');
  assert.equal(receipt.checksum, expectedChecksum(4));
  assert.equal(receipt.origin, 0);
  values[0][0] = 1;
  assert.equal(attestCompanionTensor({ values, invariants: { checksum: 1536 } }, 4).status, 'DIVERGENT');
});

test('house report stays partial when only the tensor floor is injected', async () => {
  const values = grid(4);
  let spawned = 0;
  const report = await runHouse({
    attempts: 1,
    probe: async (port) => port === 8088,
    spawnCompanion() {
      spawned += 1;
    },
    fetchImpl: async () => new Response(JSON.stringify({ values, invariants: { checksum: 1536 } }), { status: 200 }),
  });
  assert.equal(spawned, 0);
  assert.equal(report.entity, 'PARTIAL_SYNC');
  assert.equal(report.totalSync, false);
  assert.equal(report.tensor.status, 'VERIFIED');
  assert.equal(report.cognition, 'NOT_EXECUTED');
  assert.equal(report.spine, 'NOT_EXECUTED');
  assert.equal(report.ports.find((item) => item.port === 5000).state, 'CLOSED');
  assert.equal(houseReport({ status: 'UNKNOWN' }, []).entity, 'UNKNOWN');
});

test('a missing API build does not count as a spine, and a 200 health check is only OBSERVED', async () => {
  const values = grid(4);
  let spawned = 0;
  const idle = await runHouse({
    attempts: 1,
    spineArtifact: false,
    probe: async () => false,
    spawnCompanion() {},
    spawnSpine() {
      spawned += 1;
      return true;
    },
    fetchImpl: async () => new Response(JSON.stringify({ values, invariants: { checksum: 1536 } }), { status: 200 }),
  });
  assert.equal(spawned, 0);
  assert.equal(idle.spine, 'NOT_EXECUTED');

  const up = await runHouse({
    attempts: 1,
    spineArtifact: true,
    probe: async (port) => port === 8088 || port === 5000,
    spawnCompanion() {},
    spawnSpine() {
      spawned += 1;
      return true;
    },
    fetchImpl: async (url) => {
      if (String(url).endsWith('/health')) {
        return new Response(JSON.stringify({ status: 'ok', readiness: 'ready' }), { status: 200 });
      }
      return new Response(JSON.stringify({ values, invariants: { checksum: 1536 } }), { status: 200 });
    },
  });
  assert.equal(spawned, 0);
  assert.equal(up.spine.status, 'OBSERVED');
  assert.equal(up.spine.http, 200);
  assert.equal(up.totalSync, false);
  assert.equal(up.mirror, 'NOT_EXECUTED');
});

test('a house page on :3000 is OBSERVED and is not total sync', async () => {
  const values = grid(4);
  let spawned = 0;
  const page = '<!doctype html><html><body>ΩΔVRØ</body></html>';
  const idle = await runHouse({
    attempts: 1,
    mirrorArtifact: false,
    probe: async () => false,
    spawnCompanion() {},
    spawnMirror() {
      spawned += 1;
      return true;
    },
    fetchImpl: async () => new Response(JSON.stringify({ values, invariants: { checksum: 1536 } }), { status: 200 }),
  });
  assert.equal(spawned, 0);
  assert.equal(idle.mirror, 'NOT_EXECUTED');

  const up = await runHouse({
    attempts: 1,
    mirrorArtifact: true,
    probe: async (port) => port === 8088 || port === 3000,
    spawnCompanion() {},
    spawnMirror() {
      spawned += 1;
      return true;
    },
    fetchImpl: async (url) => {
      if (String(url).endsWith(':3000/')) return new Response(page, { status: 200, headers: { 'content-type': 'text/html' } });
      return new Response(JSON.stringify({ values, invariants: { checksum: 1536 } }), { status: 200 });
    },
  });
  assert.equal(spawned, 0);
  assert.equal(up.mirror.status, 'OBSERVED');
  assert.equal(up.mirror.surface, 'static-public');
  assert.equal(up.totalSync, false);
  assert.equal(up.entity, 'PARTIAL_SYNC');
});

test('a verified continuum floor does not become total sync', () => {
  const floor = readContinuumFloor({
    status: 'VERIFIED',
    statusScope: 'law-and-ledger',
    entityStatus: 'PARTIAL_SYNC',
    totalSync: true,
    davInvariants: { n4: 1536, n6: 12960, n8: 57344 },
  });
  assert.equal(floor.status, 'VERIFIED');
  assert.equal(floor.totalSync, false);
  assert.equal(floor.assertedTotalSync, true);
  assert.equal(floor.wave, 'UNKNOWN');
  assert.equal(floor.generation, 'UNKNOWN');
  const named = readContinuumFloor({
    status: 'VERIFIED',
    statusScope: 'law-and-ledger',
    entityStatus: 'PARTIAL_SYNC',
    totalSync: false,
    next: 'Ollama binary is ABSENT. Generation is NOT_EXECUTED. Do not promote Ψ.',
    generation: { status: 'NOT_EXECUTED', binary: 'ABSENT', http: 'DOWN', completion: null },
    davInvariants: { n4: 1536, n6: 12960, n8: 57344 },
  });
  assert.equal(named.wave.startsWith('Ollama binary is ABSENT'), true);
  assert.equal(named.generation, 'NOT_EXECUTED');
  assert.equal(named.totalSync, false);
  assert.equal(readContinuumFloor({
    status: 'VERIFIED',
    statusScope: 'law-and-ledger',
    generation: { status: 'VERIFIED', completion: 'invented' },
    davInvariants: { n4: 1536, n6: 12960, n8: 57344 },
  }).generation, 'UNKNOWN');
  assert.equal(readContinuumFloor({ status: 'VERIFIED', davInvariants: { n4: 1, n6: 1, n8: 1 } }).status, 'UNKNOWN');
});
