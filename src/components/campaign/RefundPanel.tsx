'use client';

import { useEffect, useState } from 'react';

import { TxStatus } from '@/components/ui/TxStatus';
import { useWallet } from '@/components/wallet/WalletProvider';
import { api, donorPosition, type CampaignDetail } from '@/lib/api';
import { config } from '@/lib/config';
import { formatAmount } from '@/lib/format';
import { tryRead } from '@/lib/contractReads';
import { refundView, type RefundView } from '@/lib/refund';
import { contributionOf } from '@/lib/stellar/balance';
import { aidline } from '@/lib/stellar/tx';
import { PAUSED_REASON, useContractPaused } from '@/lib/useContractPaused';
import { useTx } from '@/lib/useTx';

interface Lookup {
  key: string;
  view: RefundView | null;
  error: boolean;
}

/** Shown on cancelled or expired campaigns so donors can reclaim unspent funds. */
export function RefundPanel({ campaign }: { campaign: CampaignDetail }) {
  const { address, sign, isWrongNetwork } = useWallet();
  const { state, run, busy } = useTx();
  const paused = useContractPaused();
  const [lookup, setLookup] = useState<Lookup | null>(null);
  const [retry, setRetry] = useState(0);
  const phaseKey = JSON.stringify(state.phase);
  const lookupKey = `${address ?? ''}:${campaign.id}:${phaseKey}:${retry}`;

  useEffect(() => {
    if (!address) return;
    let cancelled = false;

    const load = async () => {
      const history = await api.donor(address);
      if (cancelled) return;
      const indexed = donorPosition(history, campaign.id);
      const contract = await tryRead(() => contributionOf(campaign.id, address));
      if (cancelled) return;
      setLookup({
        key: lookupKey,
        view: refundView({
          contract,
          indexedGiven: indexed.given,
          refunded: indexed.refunded,
          raised: BigInt(campaign.raised),
          released: BigInt(campaign.released),
        }),
        error: false,
      });
    };

    load().catch(() => {
      if (!cancelled) setLookup({ key: lookupKey, view: null, error: true });
    });
    return () => {
      cancelled = true;
    };
  }, [address, campaign.id, campaign.raised, campaign.released, lookupKey]);

  const reason =
    campaign.status === 'cancelled'
      ? 'This campaign was cancelled.'
      : 'This campaign ended before every milestone was verified.';

  const unknown = (
    <p className="text-[0.9375rem]">
      {reason} Donors can reclaim their share of the funds that were never released.
      {!address && ' Connect the wallet you donated with to check yours.'}
    </p>
  );

  if (!address) return unknown;

  const current = lookup?.key === lookupKey ? lookup : null;
  if (current?.error) {
    return (
      <div>
        <p role="alert" className="text-[0.9375rem] text-danger">
          The refund amount could not be loaded.
        </p>
        <button
          type="button"
          className="btn btn-secondary mt-4"
          onClick={() => setRetry((n) => n + 1)}
        >
          Try again
        </button>
      </div>
    );
  }

  if (!current?.view) return unknown;
  const view = current.view;

  if (view.kind === 'reclaimed') {
    return (
      <p className="text-[0.9375rem]">
        {reason} You reclaimed{' '}
        <span className="figure text-ink">{formatAmount(view.refunded)}</span>.
      </p>
    );
  }

  if (view.kind === 'nothing') {
    return (
      <p className="text-[0.9375rem]">
        {reason} This wallet has nothing to reclaim from this campaign.
      </p>
    );
  }

  const checked = view.kind === 'claimable';
  const given = checked ? view.given : view.indexedGiven;
  const estimate = view.estimate;

  return (
    <div>
      {!checked && (
        <div role="alert" className="mb-4">
          <p className="text-[0.9375rem] text-danger">
            Your contribution could not be checked on the contract right now, so the amount you can
            reclaim is not confirmed.
          </p>
          <button
            type="button"
            className="btn btn-secondary mt-3"
            onClick={() => setRetry((n) => n + 1)}
          >
            Check again
          </button>
        </div>
      )}
      {given === 0n && unknown}
      {given > 0n && (
        <>
          <p className="text-[0.9375rem]">
            {reason} {checked ? 'You gave' : 'The indexer records that you gave'}{' '}
            <span className="figure text-ink">{formatAmount(given)}</span>. Your{' '}
            {checked ? '' : 'estimated '}share of what was never released is{' '}
            <span className="figure text-ink">{formatAmount(estimate)}</span>.
          </p>
          {!checked && (
            <p className="hint">
              Estimate based on the indexer because the contract contribution could not be read.
            </p>
          )}
          <button
            type="button"
            className="btn btn-primary mt-5 w-full"
            disabled={busy || estimate === 0n || isWrongNetwork || paused}
            onClick={() =>
              void run(
                (on) => aidline.refund(address, campaign.id, sign, on),
                async () => {
                  const h = await api.donor(address);
                  return h.refunds.some((r) => r.campaignId === campaign.id);
                },
              )
            }
          >
            Reclaim{checked ? '' : ' estimated'} {formatAmount(estimate)}
          </button>
        </>
      )}
      {isWrongNetwork && (
        <p className="mt-2 text-xs text-danger" role="status">
          Switch your wallet to {config.network} to continue.
        </p>
      )}
      {paused && (
        <p className="mt-2 text-xs text-danger" role="status">
          {PAUSED_REASON}
        </p>
      )}
      <TxStatus state={state} success="Your unspent share has been returned to your wallet." />
    </div>
  );
}
