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
    privateNote: 'must not escape the declared contract',
  });
  assert.equal(proposed.valid, true);
  if (proposed.valid) {
    assert.equal('privateNote' in proposed.opportunity, false);
    assert.equal(proposed.opportunity.id, 'glober-proposed-1');
  }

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
  const malformedDigest = validateGloberOpportunity({
    id: 'glober-verified-malformed',
    source: 'GLOBAL_BOARD',
    title: 'Claimed verified role',
    category: 'PRODUCT',
    location: null,
    workMode: 'REMOTE',
    settlementCurrencies: ['USD'],
    state: 'VERIFIED',
    evidenceDigest: 'invalid',
    sourceUrl: null,
    observedAt: null,
    humanAuthorized: false,
    execution: 'NOT_EXECUTED',
  });
  assert.deepEqual(malformedDigest, { valid: false, reason: 'VERIFIED_REQUIRES_EVIDENCE' });
});

test('GloberOpportunity rejects malformed enums, provenance fields, and unsafe source links', () => {
  const base = {
    id: 'glober-valid-1',
    source: 'GLOBAL_BOARD',
    title: 'Remote engineering role',
    category: 'ENGINEERING',
    location: null,
    workMode: 'REMOTE',
    settlementCurrencies: ['USD'],
    state: 'PROPOSED',
    evidenceDigest: null,
    sourceUrl: null,
    observedAt: null,
    humanAuthorized: false,
    execution: 'NOT_EXECUTED',
  };
  const invalidCases = [
    { ...base, source: 'UNTRUSTED' },
    { ...base, category: 'UNSUPPORTED' },
    { ...base, workMode: 'ANYWHERE' },
    { ...base, state: 'GUESSED' },
    { ...base, settlementCurrencies: ['USD', 12] },
    { ...base, sourceUrl: 'javascript:alert(1)' },
    { ...base, sourceUrl: 'https://user:secret@example.com/job' },
    { ...base, observedAt: 'yesterday' },
    { ...base, observedAt: '2026-02-31T15:00:00Z' },
    { ...base, evidenceDigest: 'not-a-digest' },
    { ...base, humanAuthorized: true },
    { ...base, execution: 'EXECUTED' },
  ];

  for (const candidate of invalidCases) {
    assert.deepEqual(
      validateGloberOpportunity(candidate),
      { valid: false, reason: 'INVALID_GLOBER_OPPORTUNITY' },
    );
  }
});

test('GloberOpportunity accepts verified rows only with a SHA-256 evidence digest', () => {
  const verified = validateGloberOpportunity({
    id: 'glober-verified-1',
    source: 'GLOBAL_BOARD',
    title: 'Remote engineering role',
    category: 'ENGINEERING',
    location: 'Remote',
    workMode: 'REMOTE',
    settlementCurrencies: ['USD'],
    state: 'VERIFIED',
    evidenceDigest: 'a'.repeat(64),
    sourceUrl: 'https://example.com/role',
    observedAt: '2026-12-27T15:00:00Z',
    humanAuthorized: false,
    execution: 'NOT_EXECUTED',
  });
  assert.equal(verified.valid, true);
});
