import { afterEach, describe, expect, it, vi } from 'vitest';

import type { CampaignDetail, DonationReceipt } from '@/lib/api';
import { config } from '@/lib/config';
import { isLikelyTxHash, loadReceipt, receiptCampaignTotals } from '@/lib/receipt';

const receipt: DonationReceipt = {
  donor: 'GDONOR',
  amount: '250000000',
  txHash: 'abc123',
  createdAt: '2026-12-01T10:00:00.000Z',
  campaignId: '7',
};

const campaign = {
  goal: '10000000000',
  raised: '1500000000',
  released: '500000000',
  refunded: '0',
} satisfies Pick<CampaignDetail, 'goal' | 'raised' | 'released' | 'refunded'>;

describe('receiptCampaignTotals', () => {
  it('shows the amount raised, not the goal, when the receipt has no raised field', () => {
    const totals = receiptCampaignTotals(receipt, campaign);
    expect(totals.raised).toBe('1500000000');
    expect(totals.raised).not.toBe(campaign.goal);
  });

  it('falls back to the campaign embedded in the receipt', () => {
    const embedded = { ...campaign, raised: '42' } as CampaignDetail;
    expect(receiptCampaignTotals({ ...receipt, campaign: embedded }, null).raised).toBe('42');
  });

  it('prefers the totals on the receipt itself', () => {
    const totals = receiptCampaignTotals(
      { ...receipt, raised: '900', released: '100', refunded: '50' },
      campaign,
    );
    expect(totals).toEqual({ raised: '900', released: '100', refunded: '50' });
  });

  it('leaves raised unknown when nothing reports it', () => {
    expect(receiptCampaignTotals(receipt, null)).toEqual({
      raised: undefined,
      released: undefined,
      refunded: '0',
    });
  });
});

function respond(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: `status ${status}`,
    headers: new Headers(),
    json: async () => body,
  };
}

afterEach(() => vi.unstubAllGlobals());

describe('loadReceipt', () => {
  it('returns the receipt from the receipt endpoint', async () => {
    const fetchMock = vi.fn(async () => respond(200, receipt));
    vi.stubGlobal('fetch', fetchMock);
    await expect(loadReceipt('abc123')).resolves.toEqual({ status: 'ok', receipt });
    expect(String((fetchMock.mock.calls[0] as unknown[])[0])).toBe(
      `${config.apiUrl}/receipts/abc123`,
    );
  });

  it('falls back to the donation endpoint when the receipt endpoint is missing', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith('/receipts/abc123')) return respond(404, { message: 'Not found' });
      return respond(200, receipt);
    });
    vi.stubGlobal('fetch', fetchMock);
    await expect(loadReceipt('abc123')).resolves.toEqual({ status: 'ok', receipt });
    expect(String((fetchMock.mock.calls[1] as unknown[])[0])).toBe(
      `${config.apiUrl}/donations/abc123`,
    );
  });

  it('returns unavailable (not not-found) for a valid-looking hash when endpoints are missing', async () => {
    const hash = 'a'.repeat(64);
    const fetchMock = vi.fn(async () => respond(404, { message: 'Not found' }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(loadReceipt(hash)).resolves.toEqual({ status: 'unavailable' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('returns unavailable on server/network failure', async () => {
    const fetchMock = vi.fn(async () => {
      throw new TypeError('network down');
    });
    vi.stubGlobal('fetch', fetchMock);
    await expect(loadReceipt('a'.repeat(64))).resolves.toEqual({ status: 'unavailable' });
  });

  it('returns not_found for an obviously invalid hash that is missing', async () => {
    const fetchMock = vi.fn(async () => respond(404, { message: 'Not found' }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(loadReceipt('not-a-real-tx')).resolves.toEqual({ status: 'not_found' });
  });
});

describe('isLikelyTxHash', () => {
  it('accepts a 64-char hex stellar hash', () => {
    expect(isLikelyTxHash('b'.repeat(64))).toBe(true);
  });
  it('rejects short or non-hex values', () => {
    expect(isLikelyTxHash('abc')).toBe(false);
    expect(isLikelyTxHash('g'.repeat(64))).toBe(false);
  });
});
