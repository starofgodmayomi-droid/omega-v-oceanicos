import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { RuleCompiler } from '../../packages/compiler/dist/index.js';
import { SecurityEngine } from '../../packages/security/src/index.ts';
import { VaaSGate } from '../../packages/vaas/src/index.ts';
import { OceanicosSandboxEngine } from '../../packages/sandbox/src/index.ts';
import { observeOutwardFiles } from '../../packages/mini/dist/ecosystem-body-equation.js';
import { FileConnectorObservationStore } from '../../packages/mini/dist/connector-observation-journal.js';

test('RuleCompiler parses logical & comparison rules without polynomial regex backtracking', () => {
  const compiler = new RuleCompiler();
  const longSpaces = ' '.repeat(12000);
  const start = Date.now();
  const ir = compiler.compile('stress', `responseTime < 100 &&${longSpaces}statusCode == 200`);
  const elapsed = Date.now() - start;

  assert.equal(ir.name, 'stress');
  assert.ok(elapsed < 500, `expected linear compile time, got ${elapsed}ms`);
});

test('SecurityEngine.sanitizeInput recursively removes nested tags and stray angle brackets in linear time', () => {
  const engine = new SecurityEngine('test-security-key-32-chars-minimum');
  const malicious = '<scr<script>ipt>alert(1)</script>;<img src=x onerror=alert(1)>valid-claim$';
  const clean = engine.sanitizeInput(malicious);

  assert.equal(clean.includes('<'), false);
  assert.equal(clean.includes('>'), false);
  assert.equal(clean.includes(';'), false);
  assert.equal(clean.includes('$'), false);
  assert.equal(clean.includes('valid-claim'), true);

  const start = Date.now();
  const redosProbe = `${'<'.repeat(25000)}safe`;
  const probeClean = engine.sanitizeInput(redosProbe);
  const elapsed = Date.now() - start;
  assert.equal(probeClean, 'safe');
  assert.ok(elapsed < 200, `expected linear sanitizeInput time, got ${elapsed}ms`);
});

test('VaaSGate authenticates tenant keys using scrypt KDF hashing', () => {
  const gate = new VaaSGate();
  const { tenant, apiKey } = gate.registerTenant('Belville Tenant', 'PRO');
  const auth = gate.authenticate(apiKey);
  assert.ok(auth);
  assert.equal(auth.tenantId, tenant.id);
  assert.equal(gate.authenticate(`${apiKey}-tampered`), null);
});

test('observeOutwardFiles reads declared files cleanly via fd without TOCTOU race', () => {
  const result = observeOutwardFiles(process.cwd(), [
    { id: 'readme', path: 'README.md', role: 'contract', authority: 1, required: 1 },
  ]);
  assert.equal(result.surfaces.length, 1);
  assert.match(String(result.surfaces[0].evidence ?? ''), /^filesystem:\d+$/);
  assert.match(String(result.surfaces[0].observed ?? ''), /^[0-9a-f]{64}$/);
});

test('OceanicosSandboxEngine evaluates arithmetic/boolean rules safely without dynamic code execution', () => {
  const sandbox = new OceanicosSandboxEngine();
  const ok = sandbox.executeExpression('(responseTime * 2) <= 100 && status === "ok" ? true : false', {
    responseTime: 40,
    status: 'ok',
  });
  assert.equal(ok.success, true);
  assert.equal(ok.result, true);

  const fnAttempt = sandbox.executeExpression('(() => 1)()', {});
  assert.equal(fnAttempt.success, false);
  assert.equal(fnAttempt.violation, 'EXECUTION_ERROR');

  const malformed = sandbox.executeExpression('responseTime <<< 100', { responseTime: 10 });
  assert.equal(malformed.success, false);
  assert.equal(malformed.violation, 'EXECUTION_ERROR');
});

test('FileConnectorObservationStore sanitizes scalar fields and persists valid JSONL hash chains via fd', () => {
  const dir = mkdtempSync(join(tmpdir(), 'omega-obs-journal-test-'));
  try {
    const journalPath = join(dir, 'observations.jsonl');
    const store = new FileConnectorObservationStore(journalPath);
    const entry = store.append("conn\n1", "github\r\n", {
      admission: { decision: 'ADMIT', admitted: true, issues: [] },
      status: 'VERIFIED',
      authorized: true,
      executed: true,
      observed: true,
      expectedObservation: "repo\nreachable",
      actualObservation: "ok\x00line",
      evidence: 'sha256:0000',
      issues: [],
      observedAt: '2026-12-08T00:00:00.000Z',
      verificationScope: 'admitted-connector-observation-only',
    });
    assert.equal(entry.connectorId, 'conn 1');
    assert.equal(entry.system, 'github');
    assert.equal(entry.observation.actualObservation, 'ok line');
    const lines = readFileSync(journalPath, 'utf8').trim().split('\n');
    assert.equal(lines.length, 1);
    const reloaded = new FileConnectorObservationStore(journalPath);
    assert.equal(reloaded.verifyIntegrity(), true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
