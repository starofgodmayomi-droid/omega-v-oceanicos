import assert from 'node:assert/strict';
import test from 'node:test';
import { attestCompanionTensor, expectedChecksum, houseReport, runHouse } from './house-use.mjs';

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
  assert.equal(report.ports.find((item) => item.port === 5000).state, 'CLOSED');
  assert.equal(houseReport({ status: 'UNKNOWN' }, []).entity, 'UNKNOWN');
});
