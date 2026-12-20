import { describe, expect, it } from 'vitest';

import { refundEstimate, refundView } from '@/lib/refund';

describe('refundEstimate', () => {
  it('matches the contract formula and rounds down', () => {
    expect(refundEstimate(3n, 7n, 2n)).toBe(2n);
    expect(refundEstimate(250n, 1000n, 400n)).toBe(150n);
    expect(refundEstimate(150_000_000n, 1_000_000_000n, 400_000_000n)).toBe(90_000_000n);
  });

  it('returns zero for empty, fully released or already refunded positions', () => {
    expect(refundEstimate(0n, 1000n, 400n)).toBe(0n);
    expect(refundEstimate(100n, 0n, 0n)).toBe(0n);
    expect(refundEstimate(100n, 1000n, 1000n)).toBe(0n);
    expect(refundEstimate(100n, 1000n, 1200n)).toBe(0n);
    expect(refundEstimate(-1n, 1000n, 400n)).toBe(0n);
  });
});

describe('refundView', () => {
  const base = { indexedGiven: 0n, refunded: 0n, raised: 1000n, released: 400n };

  it('says there is nothing to reclaim only when the contract reports zero', () => {
    expect(refundView({ ...base, contract: { status: 'ok', value: 0n } })).toEqual({
      kind: 'nothing',
    });
  });

  it('treats a failed contract read as unchecked, not as nothing given', () => {
    expect(refundView({ ...base, contract: { status: 'failed' } })).toEqual({
      kind: 'unchecked',
      indexedGiven: 0n,
      estimate: 0n,
    });
  });

  it('treats a contract read with no result as unchecked too', () => {
    expect(refundView({ ...base, contract: { status: 'ok', value: null } }).kind).toBe('unchecked');
  });

  it('keeps the indexer estimate when the contract cannot be read', () => {
    expect(refundView({ ...base, indexedGiven: 100n, contract: { status: 'failed' } })).toEqual({
      kind: 'unchecked',
      indexedGiven: 100n,
      estimate: 60n,
    });
  });

  it('uses the contract contribution when it was read', () => {
    expect(
      refundView({ ...base, indexedGiven: 50n, contract: { status: 'ok', value: 100n } }),
    ).toEqual({ kind: 'claimable', given: 100n, estimate: 60n });
  });

  it('reports an earlier refund first', () => {
    expect(refundView({ ...base, refunded: 30n, contract: { status: 'failed' } })).toEqual({
      kind: 'reclaimed',
      refunded: 30n,
    });
  });
});
