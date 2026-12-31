import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

/**
 * OMI SOULS worker·job·builder law as one finite kernel:
 *
 *   2N⁴(N−1) tensor declaration (4:1536, 6:12960, 8:57344)
 *   Bound Every Job: intent + finite scope + explicit stop condition
 *   11:11 symmetry: Expected ≡ Observed, otherwise the verdict is never VERIFIED
 *
 * A "soul" here is a bounded job record plus the hash of its verdict — nothing
 * here observes a soul, a consciousness or an external reality.
 */
describe('Ω∞v OMI SOULS — worker·job·builder kernel', () => {
  it('declares the 2N⁴(N−1) tensor readings from the law, not from copied numbers', async () => {
    const { davTensorCells, davTensorDeclaration, DAV_TENSOR_ORDERS } = await import('../../packages/mini/dist/index.js');

    assert.deepEqual([...DAV_TENSOR_ORDERS], [4, 6, 8]);
    assert.deepEqual(
      davTensorDeclaration().map((reading: any) => [reading.order, reading.cells]),
      [[4, 1536], [6, 12960], [8, 57344]],
    );
    assert.equal(davTensorCells(4), 2 * 4 ** 4 * 3);
  });

  it('refuses a job without intent, scope and stop condition', async () => {
    const { boundSoulJob } = await import('../../packages/mini/dist/index.js');

    const result = boundSoulJob({ intent: 'ship VR0', scope: '   ', stopCondition: '' });

    assert.equal(result.status, 'INVALID');
    assert.deepEqual(result.issues.map((issue: any) => issue.code), ['SCOPE_MISSING', 'STOP_CONDITION_MISSING']);
    assert.equal('job' in result, false);
  });

  it('bounds a complete job deterministically at version VR0', async () => {
    const { boundSoulJob } = await import('../../packages/mini/dist/index.js');
    const input = {
      intent: 'ship VR0 of the builder page',
      scope: 'apps/web/src/BuilderPanel.tsx',
      stopCondition: 'panel renders and type-checks',
      expectedOutcome: 'panel renders',
    };

    const first = boundSoulJob(input);
    const second = boundSoulJob({ ...input, intent: `  ${input.intent}  ` });

    assert.equal(first.status, 'BOUND');
    assert.equal(first.job.version, 'VR0');
    assert.match(first.job.id, /^soul-job-[0-9a-f]{16}$/);
    assert.equal(first.job.id, second.job.id, 'the same intent, scope and stop condition bound to the same job id');
    assert.equal(first.job.expectedOutcome, 'panel renders');
  });

  it('admits a Proof-of-Flow receipt only when Expected ≡ Observed', async () => {
    const { boundSoulJob, judgeSoulFlow } = await import('../../packages/mini/dist/index.js');
    const bound = boundSoulJob({
      intent: 'ship VR0',
      scope: 'packages/mini',
      stopCondition: 'kernel compiles',
      expectedOutcome: 'kernel compiles',
    });
    assert.equal(bound.status, 'BOUND');

    const verified = judgeSoulFlow({ job: bound.job, evidence: ['tsc exited 0'], observed: 'kernel compiles' });
    assert.equal(verified.verdict, 'VERIFIED');
    assert.equal(verified.admitted, true);
    assert.match(verified.proofHash, /^sha256:[0-9a-f]{64}$/);

    const divergent = judgeSoulFlow({ job: bound.job, evidence: ['tsc exited 1'], observed: 'kernel failed' });
    assert.equal(divergent.verdict, 'DIVERGENT');
    assert.equal(divergent.admitted, false);
    assert.notEqual(divergent.proofHash, verified.proofHash);

    const unknown = judgeSoulFlow({ job: bound.job, evidence: ['  '], observed: 'kernel compiles' });
    assert.equal(unknown.verdict, 'UNKNOWN');
    assert.equal(unknown.admitted, false, 'no evidence is UNKNOWN, never VERIFIED');
  });

  it('keeps the directive language as declared law, not as an observation', async () => {
    const { OMI_SOULS_LAW } = await import('../../packages/mini/dist/index.js');

    assert.match(OMI_SOULS_LAW, /ALL \/ ALL = 1/);
    assert.match(OMI_SOULS_LAW, /Capability ≠ Authority/);
    assert.match(OMI_SOULS_LAW, /Expected ≡ Observed/);
  });
});
