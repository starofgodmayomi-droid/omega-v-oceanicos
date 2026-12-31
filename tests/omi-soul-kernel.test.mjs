import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { foldOmiSoulKernel, readOmiSoulNodes } from '../apps/api/src/omi-soul-kernel.ts';

test('the universal kernel projects six nodes and five unread steps', () => {
  const kernel = foldOmiSoulKernel();
  assert.equal(kernel.id, 'omi.soul.universal.kernel');
  assert.equal(kernel.version, '6.0.0');
  assert.match(kernel.axiom, /ETE = Taproot/);
  assert.deepEqual(kernel.nodes, ['taproot', 'oceanicos', 'elion', 'kai', 'soul-ai', 'ete']);
  assert.equal(kernel.steps.length, 5);
  assert.equal(kernel.status, 'UNKNOWN');
  assert.equal(kernel.steps.every((step) => step.status === 'UNKNOWN'), true);
  assert.match(kernel.digest, /^[0-9a-f]{64}$/);
  assert.equal(kernel.execution, 'NOT_EXECUTED');
  assert.equal(kernel.ledgerMutation, false);
  assert.equal(foldOmiSoulKernel().digest, kernel.digest);
});

test('a supplied read does not verify the kernel or fill the other steps', () => {
  const kernel = foldOmiSoulKernel([
    { id: 'project', status: 'OBSERVED', detail: 'The finished route was named before the edit.' },
    { id: 'construct', status: 'VERIFIED', detail: 'A self-claim is not a step read.' },
  ]);
  assert.equal(kernel.steps.find((step) => step.id === 'project')?.status, 'OBSERVED');
  assert.equal(kernel.steps.find((step) => step.id === 'construct')?.status, 'UNKNOWN');
  assert.equal(kernel.steps.filter((step) => step.status === 'UNKNOWN').length, 4);
  assert.equal(kernel.status, 'UNKNOWN');
  assert.equal(kernel.execution, 'NOT_EXECUTED');
});

test('one divergent step keeps the kernel divergent', () => {
  const kernel = foldOmiSoulKernel(foldOmiSoulKernel().steps.map((step) => (
    step.id === 'audit'
      ? { id: step.id, status: 'DIVERGENT', detail: 'The audit disagreed.' }
      : { id: step.id, status: 'OBSERVED', detail: `${step.id} was read.` }
  )));
  assert.equal(kernel.status, 'DIVERGENT');
  assert.equal(kernel.execution, 'NOT_EXECUTED');
  assert.equal(kernel.ledgerMutation, false);
});

test('five observed reads stay observed and still do not execute', () => {
  const kernel = foldOmiSoulKernel([
    { id: 'project', status: 'OBSERVED', detail: 'The terminal shape was named.' },
    { id: 'ingest', status: 'OBSERVED', detail: 'The checkout was read.' },
    { id: 'construct', status: 'OBSERVED', detail: 'The fold was written.' },
    { id: 'audit', status: 'OBSERVED', detail: 'The tests were run.' },
    { id: 'propagate', status: 'OBSERVED', detail: 'The pull request was opened.' },
  ]);
  assert.equal(kernel.status, 'OBSERVED');
  assert.notEqual(kernel.status, 'VERIFIED');
  assert.equal(kernel.execution, 'NOT_EXECUTED');
  assert.match(kernel.digest, /^[0-9a-f]{64}$/);
});

test('a missing node source keeps ingest unknown', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'omi-soul-'));
  mkdirSync(path.join(root, 'packages', 'mini', 'src'), { recursive: true });
  writeFileSync(path.join(root, 'packages', 'mini', 'src', 'taproot.ts'), 'taproot');
  const kernel = foldOmiSoulKernel(null, readOmiSoulNodes(root));
  assert.equal(kernel.nodeReads.find((node) => node.id === 'taproot')?.fileState, 'OBSERVED');
  assert.equal(kernel.nodeReads.find((node) => node.id === 'ete')?.fileState, 'UNKNOWN');
  assert.equal(kernel.steps.find((step) => step.id === 'ingest')?.status, 'UNKNOWN');
  assert.equal(kernel.status, 'UNKNOWN');
  assert.equal(kernel.execution, 'NOT_EXECUTED');
});

test('six present node sources observe ingest and do not run the loop', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'omi-soul-full-'));
  const files = [
    ['packages/mini/src/taproot.ts', 'taproot'],
    ['bin/oceanicos.mjs', 'oceanicos'],
    ['apps/api/src/invisible-computer.ts', 'elion'],
    ['apps/api/src/kai-memory.ts', 'kai'],
    ['apps/api/src/harmonic-preflight.ts', 'soul'],
    ['packages/mini/src/ete-house.ts', 'ete'],
  ];
  for (const [file, text] of files) {
    const full = path.join(root, file);
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(full, text);
  }
  const kernel = foldOmiSoulKernel(null, readOmiSoulNodes(root));
  assert.equal(kernel.nodeReads.every((node) => node.fileState === 'OBSERVED' && node.sha256?.length === 64), true);
  assert.equal(kernel.steps.find((step) => step.id === 'ingest')?.status, 'OBSERVED');
  assert.equal(kernel.steps.filter((step) => step.status === 'UNKNOWN').length, 4);
  assert.equal(kernel.status, 'UNKNOWN');
  assert.equal(kernel.execution, 'NOT_EXECUTED');
});
