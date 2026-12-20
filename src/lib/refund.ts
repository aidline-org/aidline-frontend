import type { ReadResult } from './contractReads';

/** Mirrors the contract's `contribution * (raised - released) / raised`, rounded down. */
export function refundEstimate(contribution: bigint, raised: bigint, released: bigint): bigint {
  if (contribution <= 0n || raised <= 0n) return 0n;
  const unreleased = raised - released;
  if (unreleased <= 0n) return 0n;
  return (contribution * unreleased) / raised;
}

export type RefundView =
  | { kind: 'reclaimed'; refunded: bigint }
  | { kind: 'nothing' }
  | { kind: 'claimable'; given: bigint; estimate: bigint }
  /** The contract could not be read; the indexer's figures are shown as an estimate. */
  | { kind: 'unchecked'; indexedGiven: bigint; estimate: bigint };

/**
 * What the refund panel shows. Only a contribution the contract reports as
 * zero means there is nothing to reclaim; a failed read is never read as zero.
 */
export function refundView({
  contract,
  indexedGiven,
  refunded,
  raised,
  released,
}: {
  contract: ReadResult<bigint | null>;
  indexedGiven: bigint;
  refunded: bigint;
  raised: bigint;
  released: bigint;
}): RefundView {
  if (refunded > 0n) return { kind: 'reclaimed', refunded };
  if (contract.status === 'ok' && contract.value !== null) {
    const given = contract.value;
    if (given === 0n) return { kind: 'nothing' };
    return { kind: 'claimable', given, estimate: refundEstimate(given, raised, released) };
  }
  return {
    kind: 'unchecked',
    indexedGiven,
    estimate: refundEstimate(indexedGiven, raised, released),
  };
}
