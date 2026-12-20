'use client';

import { PLEDGES_UNAVAILABLE } from '@/lib/pledges';

/** Shown when the donor's pledges could not be read, so "no pledges" is never assumed. */
export function PledgesUnavailable({ busy, onRetry }: { busy: boolean; onRetry: () => void }) {
  return (
    <div className="text-xs" role="status">
      <p className="text-danger">{PLEDGES_UNAVAILABLE}</p>
      <button type="button" className="link mt-1" disabled={busy} onClick={onRetry}>
        Check pledges again
      </button>
    </div>
  );
}
