import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { validateEcosystemCompressed } from '../../scripts/validate-ecosystem-compressed.mjs';

const ROOT = resolve(process.cwd());

test('ECOSYSTEM_BODY_COMPRESSED.md matches live manifests, schemas, routes, and anti-hallucination guards', () => {
  const report = validateEcosystemCompressed(ROOT);
  assert.equal(report.ok, true);
  assert.equal(report.workspaceMembers, 21);
  assert.equal(report.packagesDirs, 75);
  assert.equal(report.apiInternalDeps, 9);
  assert.equal(report.routes, 209);
  assert.equal(report.outwardRing, 40);
  assert.ok(report.checkedPaths >= 30);
});

test('ECOSYSTEM_BODY_COMPRESSED.md enforces evidence-first doctrine and rejects Zod/ECDSA/voice drift', () => {
  const content = readFileSync(resolve(ROOT, 'ECOSYSTEM_BODY_COMPRESSED.md'), 'utf8');
  assert.match(content, /ATTEST, DON'T ASSERT/);
  assert.match(content, /`zod` count = `0`/);
  assert.match(content, /\/voice->404/);
  assert.match(content, /React `\^19\.3\.0`/);
  assert.doesNotMatch(content, /ECDSA/i);
  assert.doesNotMatch(content, /\]\([^)]+\)/); // Keep paths inline without brittle relative markdown links
});
