import type { ReadResult } from './contractReads';
import type { VerifierBond } from './stellar/balance';

export type BondPanelView = 'connect' | 'loading' | 'unknown' | 'active' | 'pending' | 'register';

/**
 * Which part of the verifier bond panel to show. A failed bond read is
 * "unknown": the panel offers a retry and never the register form, because a
 * wallet that already holds a bond must not be asked to post another.
 */
export function bondPanelView({
  connected,
  loading,
  bond,
}: {
  connected: boolean;
  loading: boolean;
  bond: ReadResult<VerifierBond | null> | null;
}): BondPanelView {
  if (!connected) return 'connect';
  if (!bond) return 'loading';
  if (bond.status === 'failed') return loading ? 'loading' : 'unknown';
  if (bond.value?.status === 'Active') return 'active';
  if (bond.value?.status === 'PendingWithdrawal') return 'pending';
  return 'register';
}
