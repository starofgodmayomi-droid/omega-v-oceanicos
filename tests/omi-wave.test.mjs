import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { foldOmiWave, readOmiCanopy } from '../apps/api/src/omi-wave.ts';

test('a missing canopy file keeps the 8B Omi wave unknown', () => {
  const wave = foldOmiWave([
    { id: 'spirit', path: 'missing.txt', fileState: 'UNKNOWN', sha256: null },
    { id: 'body', path: 'body.ts', fileState: 'OBSERVED', sha256: 'a'.repeat(64) },
    { id: 'soul', path: 'soul.ts', fileState: 'OBSERVED', sha256: 'b'.repeat(64) },
  ]);
  assert.equal(wave.id, 'omi.wave.8b');
  assert.equal(wave.name, '8B Omi Wave');
  assert.equal(wave.canopy, 'Spirit ⊗ Body ⊗ Soul');
  assert.equal(wave.beats.length, 8);
  assert.equal(wave.status, 'UNKNOWN');
  assert.equal(wave.model8b, 'UNKNOWN');
  assert.equal(wave.soul.holder, 'HUMAN');
  assert.equal(wave.soul.vector, 'UNKNOWN');
  assert.equal(wave.soul.fileState, 'OBSERVED');
  assert.equal(wave.soul.claim, 'FILE_IS_NOT_THE_SOUL');
  assert.equal(wave.product, 'UNKNOWN');
  assert.equal(wave.execution, 'NOT_EXECUTED');
  assert.equal(wave.ledgerMutation, false);
});

test('three present files are observed and still not an 8B model', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'omi-wave-'));
  mkdirSync(path.join(root, 'ΩVØØS', '00_SOUL'), { recursive: true });
  mkdirSync(path.join(root, 'apps', 'api', 'src'), { recursive: true });
  writeFileSync(path.join(root, 'ΩVØØS', '00_SOUL', 'human_root.txt'), 'spirit source');
  writeFileSync(path.join(root, 'apps', 'api', 'src', 'single-house-body.ts'), 'body source');
  writeFileSync(path.join(root, 'apps', 'api', 'src', 'harmonic-preflight.ts'), 'soul source');

  const wave = foldOmiWave(readOmiCanopy(root));
  assert.equal(wave.status, 'OBSERVED');
  assert.equal(wave.product, 'STAGED_ONLY');
  assert.equal(wave.model8b, 'UNKNOWN');
  assert.equal(wave.soul.fileState, 'OBSERVED');
  assert.equal(wave.soul.vector, 'UNKNOWN');
  assert.equal(wave.soul.holder, 'HUMAN');
  assert.equal(wave.layers.every((layer) => layer.fileState === 'OBSERVED' && layer.sha256?.length === 64), true);
  assert.equal(wave.execution, 'NOT_EXECUTED');
});

test('an 8B name in an inventory is listed, not started', () => {
  const absent = foldOmiWave([], null);
  assert.equal(absent.model8b, 'UNKNOWN');
  assert.equal(absent.soul.vector, 'UNKNOWN');
  assert.equal(absent.soul.fileState, 'UNKNOWN');
  assert.equal(absent.soul.claim, 'FILE_IS_NOT_THE_SOUL');
  assert.match(absent.model8bDetail, /Nothing was pulled or started/);

  const other = foldOmiWave([], ['qwen2.5:0.5b']);
  assert.equal(other.model8b, 'UNKNOWN');
  assert.match(other.model8bDetail, /no 8B name/);

  const listed = foldOmiWave([], ['llama3:8b']);
  assert.equal(listed.model8b, 'OBSERVED');
  assert.match(listed.model8bDetail, /llama3:8b/);
  assert.match(listed.model8bDetail, /not probed/);
  assert.equal(listed.execution, 'NOT_EXECUTED');
});
