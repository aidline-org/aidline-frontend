import { tryRead } from './contractReads';
import { isOwnPledge } from './donatePanel';
import type { Pledge } from './stellar/balance';

type ReadPledge = (pledgeId: string) => Promise<Pledge | null>;

/**
 * Loads the donor's saved pledges for a campaign. `failed` is set when any
 * read failed, so the panel can say the pledges could not be loaded instead
 * of showing fewer (or none).
 */
export async function loadOwnPledges(
  ids: readonly string[],
  campaignId: string,
  donor: string,
  read: ReadPledge,
): Promise<{ pledges: Pledge[]; failed: boolean }> {
  const results = await Promise.all(ids.map((id) => tryRead(() => read(id))));
  const pledges: Pledge[] = [];
  let failed = false;
  for (const result of results) {
    if (result.status === 'failed') {
      failed = true;
    } else if (result.value && isOwnPledge(result.value, campaignId, donor)) {
      pledges.push(result.value);
    }
  }
  return { pledges, failed };
}

export type PledgeLookup =
  { status: 'found'; pledge: Pledge } | { status: 'not-found' } | { status: 'failed' };

/** Looks up one pledge by ID. Only a real miss, or someone else's pledge, is "not found". */
export async function lookupPledge(
  pledgeId: string,
  campaignId: string,
  donor: string,
  read: ReadPledge,
): Promise<PledgeLookup> {
  const result = await tryRead(() => read(pledgeId));
  if (result.status === 'failed') return { status: 'failed' };
  if (!result.value || !isOwnPledge(result.value, campaignId, donor)) {
    return { status: 'not-found' };
  }
  return { status: 'found', pledge: result.value };
}

export const PLEDGES_UNAVAILABLE =
  'Your pledges could not be loaded because the network did not respond. Check again before pledging, so you do not pledge twice.';

export const PLEDGE_LOOKUP_FAILED =
  'The pledge could not be checked because the network did not respond. Try again.';

export const PLEDGE_NOT_FOUND =
  'No pledge with that ID was found for your wallet on this campaign.';
