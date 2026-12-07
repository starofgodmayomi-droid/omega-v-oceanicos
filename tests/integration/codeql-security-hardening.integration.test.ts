import test from 'node:test';
import assert from 'node:assert/strict';
import { RuleCompiler } from '../../packages/compiler/dist/index.js';
import { SecurityEngine } from '../../packages/security/src/index.ts';
import { VaaSGate } from '../../packages/vaas/src/index.ts';
import { observeOutwardFiles } from '../../packages/mini/dist/ecosystem-body-equation.js';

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
