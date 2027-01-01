import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

test('house --omi reads the canopy locally and does not start a model', () => {
  const result = spawnSync(process.execPath, ['bin/oceanicos.mjs', 'house', '--omi', '--json'], {
    cwd: new URL('..', import.meta.url),
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
  const wave = JSON.parse(result.stdout);
  assert.equal(wave.id, 'omi.wave.8b');
  assert.equal(wave.name, '8B Omi Wave');
  assert.equal(wave.status, 'OBSERVED');
  assert.equal(wave.model8b, 'UNKNOWN');
  assert.equal(wave.product, 'STAGED_ONLY');
  assert.equal(wave.execution, 'NOT_EXECUTED');
  assert.equal(wave.ledgerMutation, false);
  assert.equal(wave.layers.map((layer) => layer.fileState).join(','), 'OBSERVED,OBSERVED,OBSERVED');
  assert.match(wave.evidenceBoundary, /not a running model/);
  assert.doesNotMatch(`${result.stdout}\n${result.stderr}`, /ollama\/pull|\/api\/chat/);
});
