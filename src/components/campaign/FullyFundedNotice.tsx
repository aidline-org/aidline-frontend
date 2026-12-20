'use client';

import type { Pledge } from '@/lib/stellar/balance';

import { PledgesUnavailable } from './PledgesUnavailable';
import { PledgeSummary } from './PledgeSummary';

export function FullyFundedNotice({
  pledges,
  pledgesFailed,
  busy,
  onCancel,
  onRetryPledges,
}: {
  pledges: Pledge[];
  pledgesFailed: boolean;
  busy: boolean;
  onCancel: (pledgeId: string) => Promise<void>;
  onRetryPledges: () => void;
}) {
  return (
    <div className="space-y-6">
      <p className="text-[0.9375rem]">
        This campaign is fully funded. The rest of its funds are released as milestones are
        verified.
      </p>
      {pledgesFailed && <PledgesUnavailable busy={busy} onRetry={onRetryPledges} />}
      {pledges.length > 0 && <PledgeSummary pledges={pledges} busy={busy} onCancel={onCancel} />}
    </div>
  );
}
