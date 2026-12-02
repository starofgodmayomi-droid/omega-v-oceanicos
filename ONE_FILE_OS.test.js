import assert from 'node:assert/strict';
import test from 'node:test';
import { bootEntity, projectTensor, verifyTensor } from './ONE_FILE_OS.js';

test('DAV floor matches 1536, 12960, and 57344, and the origin cell is 0', () => {
  const expected = new Map([[4, 1536], [6, 12960], [8, 57344]]);
  for (const [n, checksum] of expected) {
    const grid = projectTensor(n);
    assert.equal(grid[0][0], 0);
    assert.notEqual(grid[0][0], 1);
    const receipt = verifyTensor(n, grid);
    assert.equal(receipt.status, 'VERIFIED');
    assert.equal(receipt.checksum, checksum);
  }
});

test('a tampered cell is 422 DIVERGENT', () => {
  const grid = projectTensor(8);
  grid[0][0] = 99;
  assert.throws(() => verifyTensor(8, grid), (error) => error.statusCode === 422 && error.code === 'DIVERGENT');
});

test('an unsupported size is 400 UNKNOWN', () => {
  assert.throws(() => projectTensor(5), (error) => error.statusCode === 400 && error.code === 'UNKNOWN');
});

test('boot keeps the entity UNKNOWN when companion and Ollama do not verify', async () => {
  const report = await bootEntity({
    intent: '',
    fetchImpl: async () => {
      throw new Error('offline');
    },
  });
  assert.equal(report.identityClaim, 'DIVERGENT');
  assert.deepEqual(report.tensorFloor.map((item) => item.checksum), [1536, 12960, 57344]);
  assert.equal(report.companion.status, 'UNKNOWN');
  assert.equal(report.ollama.status, 'UNKNOWN');
  assert.equal(report.mesh.status, 'NOT_EXECUTED');
  assert.equal(report.mirror.status, 'NOT_EXECUTED');
  assert.equal(report.ledgerAppend, 'NOT_EXECUTED');
  assert.equal(report.entity, 'UNKNOWN');
});

test('boot verifies a companion grid and still does not call the mesh', async () => {
  const grid = projectTensor(4);
  const report = await bootEntity({
    intent: 'look',
    fetchImpl: async (url) => {
      if (String(url).endsWith('/tensor/4')) {
        return new Response(JSON.stringify({ values: grid }), { status: 200 });
      }
      return new Response('{}', { status: 200 });
    },
  });
  assert.equal(report.root.status, 'OBSERVED');
  assert.equal(report.companion.status, 'VERIFIED');
  assert.equal(report.companion.checksum, 1536);
  assert.equal(report.ollama.status, 'UNKNOWN');
  assert.equal(report.entity, 'UNKNOWN');
});
