import { describe, expect, it } from 'vitest';

import { tryRead } from '@/lib/contractReads';
import type { VerifierBond } from '@/lib/stellar/balance';
import { bondPanelView } from '@/lib/verifierBond';

function bond(status: VerifierBond['status']): VerifierBond {
  return { verifier: 'GVERIFIER', amount: 500n, remaining: 500n, status, deregisteredAt: 0 };
}

describe('bondPanelView', () => {
  it('shows the bond as unknown after a failed read, never the register form', async () => {
    const failed = await tryRead<VerifierBond | null>(async () => {
      throw new Error('fetch failed');
    });
    expect(failed).toEqual({ status: 'failed' });
    expect(bondPanelView({ connected: true, loading: false, bond: failed })).toBe('unknown');
  });

  it('keeps showing the loading state while a retry is in flight', () => {
    expect(bondPanelView({ connected: true, loading: true, bond: { status: 'failed' } })).toBe(
      'loading',
    );
  });

  it('offers registration only when the read found no bond, or a closed one', () => {
    expect(
      bondPanelView({ connected: true, loading: false, bond: { status: 'ok', value: null } }),
    ).toBe('register');
    expect(
      bondPanelView({
        connected: true,
        loading: false,
        bond: { status: 'ok', value: bond('Withdrawn') },
      }),
    ).toBe('register');
    expect(
      bondPanelView({
        connected: true,
        loading: false,
        bond: { status: 'ok', value: bond('Slashed') },
      }),
    ).toBe('register');
  });

  it('shows an active or pending bond', () => {
    expect(
      bondPanelView({
        connected: true,
        loading: false,
        bond: { status: 'ok', value: bond('Active') },
      }),
    ).toBe('active');
    expect(
      bondPanelView({
        connected: true,
        loading: false,
        bond: { status: 'ok', value: bond('PendingWithdrawal') },
      }),
    ).toBe('pending');
  });

  it('asks to connect first, and waits for the first read', () => {
    expect(bondPanelView({ connected: false, loading: false, bond: null })).toBe('connect');
    expect(bondPanelView({ connected: true, loading: true, bond: null })).toBe('loading');
  });
});
