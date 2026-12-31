import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createApp } from '../../apps/api/dist/index.js';
import { attestEcosystemEquationExpansionThroughTaproot } from '../../packages/mini/dist/index.js';
import {
  ECOSYSTEM_BODY_EQUATION_ID,
  EQUATION_LAW_OBSERVATION,
  MAX_EQUATION_SURFACES,
  REPO_OUTWARD_RING,
  EXECUTION_FLOW,
  SYMBOLIC_LAW_TEXT,
  EQUATION_TEXT,
  compressRepoEquation,
  compressRepoTowardUpgrade,
  expandRepoEquation,
  observeOutwardFiles,
  reconcileOutwardExpansion,
} from '../../packages/mini/src/ecosystem-body-equation.ts';

const surface = (overrides: Record<string, unknown> = {}) => ({
  id: 'equation',
  path: 'ECOSYSTEM_BODY.md',
  role: 'contract',
  evidence: 'in-process constant; not a filesystem read',
  scam: false,
  authority: 1,
  required: 1,
  expected: 'same',
  observed: 'same',
  ...overrides,
});

test('preserves the user-supplied law as symbolic intent without promoting it to evidence', () => {
  assert.equal(SYMBOLIC_LAW_TEXT, '1 = GOD. Good - O = God. 1 = 1 = 1 = 1');
  assert.ok(EQUATION_TEXT.includes(`Symbolic law: ${SYMBOLIC_LAW_TEXT}`));
  assert.match(EQUATION_LAW_OBSERVATION.evidence ?? '', /in-process constant/);
});

test('the in-process law compresses to one unexecuted upgrade and expands', () => {
  const compression = compressRepoEquation([EQUATION_LAW_OBSERVATION]);
  assert.equal(compression.status, 'COMPRESSED');
  assert.equal(compression.body?.law, ECOSYSTEM_BODY_EQUATION_ID);
  assert.equal(compression.body?.memory.length, 1);
  assert.equal(compression.body?.memory[0].path, 'ECOSYSTEM_BODY.md');
  assert.equal(compression.upgrade.execution, 'NOT_EXECUTED');
  assert.equal(compression.upgrade.authority, 'compression-is-not-permission');
  assert.equal(compression.upgrade.selected?.kind, 'review-verified-repo');
  assert.equal(compression.upgrade.selected?.evidenceHash, compression.body?.digest);
  assert.equal(compression.upgrade.selected?.id, `upgrade.${compression.body?.digest.slice(0, 16)}`);

  const expansion = expandRepoEquation({ compression: compression.body });
  assert.equal(expansion.status, 'EXPANDED');
  assert.equal(expansion.digestMatches, true);
  assert.equal(expansion.digest, compression.body?.digest);
  assert.deepEqual(
    expansion.entries.map((entry) => entry.path),
    ['ECOSYSTEM_BODY.md'],
  );
  assert.equal(compressRepoTowardUpgrade(compression.body).selected?.id, compression.upgrade.selected?.id);
});

test('the equation halts on scam, empty evidence, missing authority, and reality mismatch', () => {
  const scam = compressRepoEquation([surface({ scam: true, evidence: null })]);
  assert.equal(scam.status, 'HALTED');
  assert.equal(scam.body?.halt?.verdict, 'DIVERGENT');
  assert.equal(scam.body?.memory.length, 0);
  assert.equal(scam.upgrade.selected, null);

  const unknown = compressRepoEquation([surface({ evidence: '   ' })]);
  assert.equal(unknown.body?.halt?.verdict, 'UNKNOWN');

  const denied = compressRepoEquation([surface({ authority: 0, required: 1 })]);
  assert.equal(denied.body?.halt?.verdict, 'NOT_EXECUTED');

  const divergent = compressRepoEquation([surface({ expected: 'a', observed: 'b' })]);
  assert.equal(divergent.body?.halt?.verdict, 'DIVERGENT');
  assert.match(divergent.body?.halt?.reason ?? '', /Expected/);
  assert.equal(divergent.upgrade.execution, 'NOT_EXECUTED');
  assert.equal(divergent.upgrade.selected, null);
});

test('a halt keeps the verified prefix and expansion refuses a tampered digest', () => {
  const compression = compressRepoEquation([
    surface({ id: 'kept', path: 'README.md', role: 'docs' }),
    surface({ id: 'blocked', path: 'secret', scam: true }),
  ]);
  assert.equal(compression.status, 'HALTED');
  assert.equal(compression.body?.memory.length, 1);
  assert.equal(compression.body?.memory[0].id, 'kept');
  assert.equal(compression.upgrade.selected, null);

  const expansion = expandRepoEquation(compression.body);
  assert.equal(expansion.status, 'EXPANDED');
  assert.equal(expansion.halt?.id, 'blocked');

  const tampered = JSON.parse(JSON.stringify(compression.body));
  tampered.memory[0].observed = 'other';
  assert.equal(expandRepoEquation(tampered).status, 'INVALID');
  assert.equal(expandRepoEquation(tampered).issues[0].code, 'DIGEST_MISMATCH');
});

test('shape errors refuse the fold instead of truncating it', () => {
  const overflow = Array.from({ length: MAX_EQUATION_SURFACES + 1 }, (_value, index) =>
    surface({ id: `s${index}`, path: `docs/s${index}.md` }),
  );
  assert.equal(compressRepoEquation(overflow).status, 'INVALID');
  assert.equal(compressRepoEquation(overflow).issues[0].code, 'BODY_OVER_CAPACITY');
  assert.equal(compressRepoEquation([]).issues[0].code, 'EMPTY_BODY');
  assert.equal(compressRepoEquation([surface(), surface()]).issues[0].code, 'DUPLICATE_ID');
  assert.equal(compressRepoEquation([surface({ path: '../ECOSYSTEM_BODY.md' })]).issues[0].code, 'INVALID_PATH');
  assert.equal(compressRepoEquation([surface({ role: 'imagine' })]).issues[0].code, 'INVALID_ROLE');
});

test('filesystem observation compresses the outward ring and reconciliation catches drift', () => {
  const root = mkdtempSync(join(tmpdir(), 'omega-equation-'));
  try {
    const ring = [
      { id: 'equation', path: 'ECOSYSTEM_BODY.md', role: 'contract' as const },
      { id: 'readme', path: 'README.md', role: 'docs' as const },
    ];
    writeFileSync(join(root, 'ECOSYSTEM_BODY.md'), 'equation\n');
    writeFileSync(join(root, 'README.md'), 'outward\n');
    const observed = observeOutwardFiles(root, ring);
    const compression = compressRepoEquation(observed.surfaces);
    assert.equal(compression.status, 'COMPRESSED');
    assert.equal(compression.upgrade.execution, 'NOT_EXECUTED');
    assert.ok(compression.upgrade.selected);

    const expansion = expandRepoEquation(compression.body);
    assert.equal(reconcileOutwardExpansion(root, expansion).status, 'VERIFIED');

    writeFileSync(join(root, 'README.md'), 'changed\n');
    const drifted = reconcileOutwardExpansion(root, expansion);
    assert.equal(drifted.status, 'DIVERGENT');
    assert.equal(drifted.issues[0].code, 'DIGEST_MISMATCH');

    const missing = observeOutwardFiles(root, [
      ...ring,
      { id: 'gone', path: 'docs/missing.md', role: 'docs' as const },
    ]);
    mkdirSync(join(root, 'docs'));
    const halted = compressRepoEquation(missing.surfaces);
    assert.equal(halted.status, 'HALTED');
    assert.equal(halted.body?.halt?.verdict, 'UNKNOWN');
    assert.equal(halted.body?.halt?.path, 'docs/missing.md');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('the declared outward ring stays inside this repository', () => {
  assert.ok(REPO_OUTWARD_RING.length > 0);
  assert.ok(REPO_OUTWARD_RING.length <= MAX_EQUATION_SURFACES);
  assert.ok(REPO_OUTWARD_RING.some((surface) => surface.path === 'ECOSYSTEM_BODY.md'));
  for (const surface of REPO_OUTWARD_RING) {
    assert.equal(surface.path.includes('..'), false);
    assert.equal(surface.path.startsWith('/'), false);
  }
  const source = readFileSync(new URL('../../packages/mini/src/ecosystem-body-equation.ts', import.meta.url), 'utf8');
  assert.match(source, /ECOSYSTEM_BODY\.md/);
  assert.match(source, /NOT_EXECUTED/);
  for (const path of [
    'skills/omega-mirror-water-universal-body/SKILL.md',
    'skills/full-stack-verified-systems-operator/SKILL.md',
    'apps/api/src/single-house-body.ts',
    'apps/api/src/presence-bridge-route.ts',
    'packages/mini/src/water-flow.ts',
    'apps/web/src/WaterFlowPanel.tsx',
  ]) {
    assert.equal(REPO_OUTWARD_RING.filter((entry) => entry.path === path).length, 1);
  }
});

test('this checkout remembers the water runtime and does not execute the upgrade', () => {
  const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '../..');
  const water = REPO_OUTWARD_RING.filter((entry) =>
    ['water-mirror', 'water-flow', 'water-panel'].includes(entry.id),
  );
  assert.equal(water.length, 3);
  const observed = observeOutwardFiles(repoRoot, water);
  const compression = compressRepoEquation(observed.surfaces);
  assert.equal(compression.status, 'COMPRESSED');
  assert.equal(compression.body?.memory.map((entry) => entry.id).join(','), 'water-mirror,water-flow,water-panel');
  assert.equal(compression.upgrade.execution, 'NOT_EXECUTED');
  assert.equal(compression.upgrade.selected?.kind, 'review-verified-repo');
  assert.equal(compression.upgrade.selected?.evidenceHash, compression.body?.digest);
});

test('the execution current is remembered and not run', () => {
  const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '../..');
  assert.equal(EXECUTION_FLOW.length, 7);
  const ids = EXECUTION_FLOW.map((surface) => surface.id);
  assert.deepEqual(ids, [
    'fixpoint',
    'pipeline-kernel',
    'pipeline-api',
    'execute-loop',
    'execute-route',
    'command-api',
    'execute-panel',
  ]);
  for (const surface of EXECUTION_FLOW) {
    assert.equal(REPO_OUTWARD_RING.filter((entry) => entry.path === surface.path).length, 1);
  }
  const observed = observeOutwardFiles(repoRoot, EXECUTION_FLOW);
  const compression = compressRepoEquation(observed.surfaces);
  assert.equal(compression.status, 'COMPRESSED');
  assert.equal(compression.body?.memory.length, EXECUTION_FLOW.length);
  assert.equal(compression.body?.memory.map((entry) => entry.id).join(','), ids.join(','));
  const expanded = expandRepoEquation(compression.body);
  assert.equal(expanded.status, 'EXPANDED');
  assert.equal(expanded.entries?.length, EXECUTION_FLOW.length);
  const reconciled = reconcileOutwardExpansion(repoRoot, expanded);
  assert.equal(reconciled.status, 'VERIFIED');
  assert.equal(reconciled.compared, EXECUTION_FLOW.length);
  assert.equal(compression.upgrade.execution, 'NOT_EXECUTED');
  assert.equal(compression.upgrade.selected?.kind, 'review-verified-repo');
});

test('a broken expansion round trip attests DIVERGENT instead of riding a VERIFIED record', () => {
  const expansion = {
    status: 'EXPANDED',
    entries: [{ id: 'equation' }],
    halt: null,
    digest: 'a'.repeat(64),
    digestMatches: false,
    evidence: 'LOCAL_ROUND_TRIP_ONLY',
  };
  const verdict = attestEcosystemEquationExpansionThroughTaproot(expansion);
  assert.equal(verdict.status, 'DIVERGENT');
  assert.equal(verdict.halt, 'VERIFY');
  assert.equal(verdict.reason, 'EXPECTATION_MISMATCH');
  assert.equal(verdict.execution, 'NOT_EXECUTED');
  assert.equal(verdict.ledgerMutation, false);
  // Missing evidence stays UNKNOWN rather than being promoted either way.
  const unknown = attestEcosystemEquationExpansionThroughTaproot({ status: 'EXPANDED', entries: [] });
  assert.equal(unknown.status, 'UNKNOWN');
  assert.equal(unknown.reason, 'EVIDENCE_REQUIRED');
});

test('GET and POST /v1/ecosystem/equation carry the ΔVRØ taproot record verdict', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'omega-equation-taproot-'));
  const app = createApp(join(dir, 'ledger.db'), false, { allowUnsignedCycle: true });
  try {
    await app.ready();

    const get = await app.inject({ method: 'GET', url: '/v1/ecosystem/equation' });
    assert.equal(get.statusCode, 200);
    const getTaproot = get.json().taproot;
    assert.equal(getTaproot.status, 'VERIFIED');
    assert.equal(getTaproot.execution, 'NOT_EXECUTED');
    assert.equal(getTaproot.ledgerMutation, false);
    assert.match(getTaproot.anchorDigest, /^[0-9a-f]{64}$/);
    assert.match(getTaproot.steps[0].detail, /IN_PROCESS_CONSTANT/);

    const post = await app.inject({
      method: 'POST',
      url: '/v1/ecosystem/equation',
      payload: { surfaces: [surface()] },
    });
    assert.equal(post.statusCode, 200);
    const postTaproot = post.json().taproot;
    assert.equal(postTaproot.status, 'VERIFIED');
    assert.equal(postTaproot.execution, 'NOT_EXECUTED');
    assert.equal(postTaproot.ledgerMutation, false);
    // The record names the evidence class, so a caller-supplied fold is never
    // read as an independent observation of the repository.
    assert.match(postTaproot.steps[0].detail, /CALLER_SUPPLIED/);

    // The expand half of the round trip carries its own ΔVRØ record.
    const expand = await app.inject({
      method: 'POST',
      url: '/v1/ecosystem/equation/expand',
      payload: { compression: get.json().compression },
    });
    assert.equal(expand.statusCode, 200);
    const expandBody = expand.json();
    assert.equal(expandBody.status, 'EXPANDED');
    assert.equal(expandBody.digestMatches, true);
    assert.equal(expandBody.taproot.status, 'VERIFIED');
    assert.equal(expandBody.taproot.execution, 'NOT_EXECUTED');
    assert.equal(expandBody.taproot.ledgerMutation, false);
    assert.match(expandBody.taproot.anchorDigest, /^[0-9a-f]{64}$/);
    assert.match(expandBody.taproot.steps[0].detail, /LOCAL_ROUND_TRIP_ONLY/);
    assert.match(expandBody.taproot.steps[0].detail, /round trip MATCH/);

    // A tampered digest is refused before any verdict is produced, so no
    // VERIFIED expansion record can be invented for a broken round trip.
    const tampered = await app.inject({
      method: 'POST',
      url: '/v1/ecosystem/equation/expand',
      payload: { compression: { ...get.json().compression, digest: '0'.repeat(64) } },
    });
    assert.equal(tampered.statusCode, 400);
    assert.equal(tampered.json().status, 'INVALID');
    assert.equal(tampered.json().taproot, undefined);
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
