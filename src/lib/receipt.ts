import { api, ApiError, type CampaignDetail, type DonationReceipt } from '@/lib/api';

export interface ReceiptCampaignTotals {
  raised: string | undefined;
  released: string | undefined;
  refunded: string;
}

/**
 * The campaign totals a donation receipt shows. Each falls back from the
 * receipt to the loaded campaign to the campaign embedded in the receipt.
 * `raised` never falls back to the goal: a shared receipt must not present
 * the target as money already raised.
 */
export function receiptCampaignTotals(
  receipt: DonationReceipt,
  campaign: Pick<CampaignDetail, 'raised' | 'released' | 'refunded'> | null | undefined,
): ReceiptCampaignTotals {
  return {
    raised: receipt.raised ?? campaign?.raised ?? receipt.campaign?.raised,
    released: receipt.released ?? campaign?.released ?? receipt.campaign?.released,
    refunded: receipt.refunded ?? campaign?.refunded ?? receipt.campaign?.refunded ?? '0',
  };
}

export function isLikelyTxHash(value: string): boolean {
  return /^[a-f0-9]{64}$/.test(value);
}

export type ReceiptLoadResult =
  | { status: 'ok'; receipt: DonationReceipt }
  | { status: 'unavailable' }
  | { status: 'not_found' };

export async function loadReceipt(txHash: string): Promise<ReceiptLoadResult> {
  try {
    return { status: 'ok', receipt: await api.receipt(txHash) };
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      try {
        return { status: 'ok', receipt: await api.donation(txHash) };
      } catch (fallbackErr) {
        if (fallbackErr instanceof ApiError && fallbackErr.status === 404) {
          return isLikelyTxHash(txHash) ? { status: 'unavailable' } : { status: 'not_found' };
        }
        return { status: 'unavailable' };
      }
    }
    return { status: 'unavailable' };
  }
}
