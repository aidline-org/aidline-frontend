import { describe, expect, it, vi } from 'vitest';

import { loadOwnPledges, lookupPledge } from '@/lib/pledges';
import type { Pledge } from '@/lib/stellar/balance';

const DONOR = 'GDONOR';

function pledge(pledgeId: string, overrides: Partial<Pledge> = {}): Pledge {
  return {
    pledgeId,
    donor: DONOR,
    campaignId: '1',
    pledgedAmount: 100n,
    pulledAmount: 0n,
    active: true,
    ...overrides,
  };
}

const rpcDown = async (): Promise<Pledge | null> => {
  throw new Error('fetch failed');
};

describe('loadOwnPledges', () => {
  it('returns the donor pledges for the campaign', async () => {
    const read = vi.fn(async (id: string) =>
      id === '3' ? pledge('3', { campaignId: '2' }) : pledge(id),
    );
    await expect(loadOwnPledges(['1', '2', '3'], '1', DONOR, read)).resolves.toEqual({
      pledges: [pledge('1'), pledge('2')],
      failed: false,
    });
  });

  it('reports a failed read instead of dropping the pledge silently', async () => {
    const read = vi.fn(async (id: string) => (id === '2' ? rpcDown() : pledge(id)));
    await expect(loadOwnPledges(['1', '2'], '1', DONOR, read)).resolves.toEqual({
      pledges: [pledge('1')],
      failed: true,
    });
  });

  it('reports failure when the RPC is down for every pledge', async () => {
    await expect(loadOwnPledges(['1', '2'], '1', DONOR, rpcDown)).resolves.toEqual({
      pledges: [],
      failed: true,
    });
  });

  it('still shows no pledge for a real not-found result', async () => {
    await expect(loadOwnPledges(['9'], '1', DONOR, async () => null)).resolves.toEqual({
      pledges: [],
      failed: false,
    });
  });
});

describe('lookupPledge', () => {
  it('finds the donor pledge', async () => {
    await expect(lookupPledge('1', '1', DONOR, async () => pledge('1'))).resolves.toEqual({
      status: 'found',
      pledge: pledge('1'),
    });
  });

  it("says not found only for a real miss or another donor's pledge", async () => {
    await expect(lookupPledge('9', '1', DONOR, async () => null)).resolves.toEqual({
      status: 'not-found',
    });
    await expect(
      lookupPledge('1', '1', DONOR, async () => pledge('1', { donor: 'GOTHER' })),
    ).resolves.toEqual({ status: 'not-found' });
  });

  it('says the lookup failed when the RPC is down', async () => {
    await expect(lookupPledge('1', '1', DONOR, rpcDown)).resolves.toEqual({ status: 'failed' });
  });
});
