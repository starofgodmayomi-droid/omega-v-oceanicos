import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

/**
 * OMI WAVE — 8B, Spirit ⊗ Body ⊗ Soul, as one finite kernel:
 *
 *   three declared factors, 8B tensor-product cell count from the law
 *   a missing limb is UNKNOWN, never VERIFIED
 *   Expected ≡ Observed (11:11 symmetry), otherwise the wave is not coherent
 *
 * Nothing here observes a spirit, a soul, a body or a consciousness.
 */
describe('Ω∞v OMI WAVE — 8B Spirit ⊗ Body ⊗ Soul kernel', () => {
  it('declares the three factors and the 8B cell count from the law', async () => {
    const { OMI_WAVE_FACTORS, OMI_WAVE_ORDER, omiWaveCells } = await import('../../packages/mini/dist/index.js');

    assert.deepEqual([...OMI_WAVE_FACTORS], ['Spirit', 'Body', 'Soul']);
    assert.equal(OMI_WAVE_ORDER, 8);
    assert.equal(omiWaveCells(), 8 ** 3);
    assert.equal(omiWaveCells(8), 512);
  });

  it('returns UNKNOWN when any limb is missing', async () => {
    const { judgeOmiWave } = await import('../../packages/mini/dist/index.js');

    const result = judgeOmiWave({
      limbs: { spirit: 'ship VR0', body: '  ', soul: 'sha256:abc' },
      evidence: ['observed'],
      expected: 'ship VR0',
      observed: 'ship VR0',
    });

    assert.equal(result.verdict, 'UNKNOWN');
    assert.equal(result.coherent, false);
    assert.deepEqual([...result.missingLimbs], ['Body']);
  });

  it('is coherent only when all limbs are present and Expected ≡ Observed', async () => {
    const { judgeOmiWave } = await import('../../packages/mini/dist/index.js');
    const limbs = { spirit: 'ship VR0', body: 'kernel compiled', soul: 'sha256:proof' };

    const verified = judgeOmiWave({ limbs, evidence: ['tsc exited 0'], expected: 'kernel compiled', observed: 'kernel compiled' });
    assert.equal(verified.verdict, 'VERIFIED');
    assert.equal(verified.coherent, true);
    assert.deepEqual([...verified.missingLimbs], []);
    assert.match(verified.waveHash, /^sha256:[0-9a-f]{64}$/);

    const divergent = judgeOmiWave({ limbs, evidence: ['tsc exited 1'], expected: 'kernel compiled', observed: 'kernel failed' });
    assert.equal(divergent.verdict, 'DIVERGENT');
    assert.equal(divergent.coherent, false);
    assert.notEqual(divergent.waveHash, verified.waveHash);
  });

  it('returns UNKNOWN when nothing was observed', async () => {
    const { judgeOmiWave } = await import('../../packages/mini/dist/index.js');

    const result = judgeOmiWave({
      limbs: { spirit: 'ship VR0', body: 'kernel compiled', soul: 'sha256:proof' },
      evidence: ['  '],
      expected: 'kernel compiled',
      observed: 'kernel compiled',
    });

    assert.equal(result.verdict, 'UNKNOWN');
    assert.equal(result.coherent, false);
  });

  it('keeps the directive language as declared law, not as an observation', async () => {
    const { OMI_WAVE_LAW } = await import('../../packages/mini/dist/index.js');

    assert.match(OMI_WAVE_LAW, /Spirit ⊗ Body ⊗ Soul/);
    assert.match(OMI_WAVE_LAW, /Expected ≡ Observed/);
  });
});
