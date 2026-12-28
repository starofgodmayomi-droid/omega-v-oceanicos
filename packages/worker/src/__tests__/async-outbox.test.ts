import { computeOutboxKaiHash, processAsyncOutboxBatch } from '../async-outbox';

const item = (overrides: Record<string, unknown> = {}) => {
  const content = {
    id: 'outbox-1',
    origin: 'D11_CIVIC',
    intent: 'Route a surplus signal',
    consent: true,
    ...overrides,
  };
  return { ...content, kaiHash: computeOutboxKaiHash(content) };
};

describe('async outbox guard', () => {
  it('accepts a consented, hash-verified item without executing anything', () => {
    const result = processAsyncOutboxBatch([item()]);
    expect(result.accepted).toHaveLength(1);
    expect(result.rejected).toEqual([]);
    expect(result.execution).toBe('NOT_EXECUTED');
  });

  it('blocks D0 origin leaks, missing consent and tampered hashes', () => {
    const result = processAsyncOutboxBatch([
      item({ id: 'leak', origin: 'D0_ORIGIN_VOID' }),
      item({ id: 'no-consent', consent: false }),
      { ...item({ id: 'tampered' }), intent: 'changed after hashing' },
      { id: 'no-hash', origin: 'D12_SPIRIT', intent: 'x', consent: true },
    ]);
    expect(result.accepted).toHaveLength(0);
    expect(result.rejected.map((entry) => [entry.id, entry.reason])).toEqual([
      ['leak', 'ORIGIN_VOID_LEAK'],
      ['no-consent', 'CONSENT_MISSING'],
      ['tampered', 'KAI_HASH_MISMATCH'],
      ['no-hash', 'KAI_HASH_MISSING'],
    ]);
  });

  it('bounds the batch size', () => {
    const items = Array.from({ length: 5 }, (_, index) => item({ id: `item-${index}` }));
    const result = processAsyncOutboxBatch(items, { maxBatch: 2 });
    expect(result.accepted).toHaveLength(2);
  });
});
