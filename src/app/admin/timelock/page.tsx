import type { Metadata } from 'next';

import { AdminTimelockActions } from '@/components/admin/AdminTimelockActions';
import { Container } from '@/components/ui/Container';

export const metadata: Metadata = {
  title: 'Time-locked actions',
  robots: { index: false },
};

export default function AdminTimelockPage() {
  return (
    <Container className="pt-12 pb-20">
      <div>
        <p className="kicker">Governance</p>
        <h1 className="mt-3 text-[2.75rem]">Time-locked actions</h1>
        <p className="mt-4 max-w-2xl text-[1.0625rem] text-ink-soft">
          Sensitive admin changes are queued before they take effect. Anyone can review queued
          actions here.
        </p>
      </div>
      <div className="mt-10">
        <AdminTimelockActions isAdmin={false} isConnected={false} />
      </div>
    </Container>
  );
}
