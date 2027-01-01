import assert from 'node:assert/strict';
import test from 'node:test';
import pkg from '../../packages/types/dist/index.js';

const { validateGloberOpportunity } = pkg as typeof import('../../packages/types/dist/index.js');

test('GloberOpportunity stays proposed and fail-closed until evidence exists', () => {
  const proposed = validateGloberOpportunity({
    id: 'glober-proposed-1',
    source: 'GLOBAL_BOARD',
    title: 'Evidence-bound remote engineering role',
    category: 'ENGINEERING',
    location: 'Remote',
    workMode: 'REMOTE',
    settlementCurrencies: ['USD'],
    state: 'PROPOSED',
    evidenceDigest: null,
    sourceUrl: null,
    observedAt: null,
    humanAuthorized: false,
    execution: 'NOT_EXECUTED',
  });
  assert.equal(proposed.valid, true);

  const rejected = validateGloberOpportunity({
    id: 'glober-verified-invalid',
    source: 'DIRECT_CONTRACT',
    title: 'Claimed verified role',
    category: 'PRODUCT',
    location: null,
    workMode: 'REMOTE',
    settlementCurrencies: ['USD'],
    state: 'VERIFIED',
    evidenceDigest: null,
    sourceUrl: null,
    observedAt: null,
    humanAuthorized: false,
    execution: 'NOT_EXECUTED',
  });
  assert.deepEqual(rejected, { valid: false, reason: 'VERIFIED_REQUIRES_EVIDENCE' });
});
