'use client';

import { Container } from '@/components/ui/Container';
import { TxStatus } from '@/components/ui/TxStatus';
import { shortAddress } from '@/lib/format';

import { AdminAccessNotice } from './AdminAccessNotice';
import { AdminRolesAndSlashing } from './AdminRolesAndSlashing';
import { AdminTimelockActions } from './AdminTimelockActions';
import { AdminTokenAllowlist } from './AdminTokenAllowlist';
import { ManualVerifierRegistration } from './ManualVerifierRegistration';
import { PendingApplications } from './PendingApplications';
import { ReassignCampaign } from './ReassignCampaign';
import { RegisteredVerifiers } from './RegisteredVerifiers';
import { useAdminVerifierTools } from './useAdminVerifierTools';

export function AdminVerifierTools() {
  const tools = useAdminVerifierTools();

  return (
    <Container className="pt-12 pb-20">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <p className="kicker">Admin Control</p>
          <h1 className="mt-3 text-[2.75rem]">Register Verifiers</h1>
        </div>
        {tools.isConnected && tools.address && (
          <p className="text-sm text-ink-muted figure">
            Connected: <span className="text-ink">{shortAddress(tools.address, 6)}</span>
          </p>
        )}
      </div>

      <p className="mt-4 max-w-2xl text-[1.0625rem] text-ink-soft">
        Verifiers are independent entities authorized on-chain to verify milestones and release
        escrowed campaign funds. Only the authorized Aidline admin wallet can execute on-chain
        verifier registrations.
      </p>

      <AdminAccessNotice
        isConnected={tools.isConnected}
        isAdmin={tools.isAdmin}
        adminLoading={tools.adminLoading}
        adminAddress={tools.adminAddress}
        address={tools.address}
        onConnect={tools.connect}
      />

      <div className="mt-10 space-y-12">
        {tools.isConnected && tools.isAdmin && (
          <>
            <PendingApplications
              applications={tools.applications}
              loading={tools.loading}
              applicationsFailed={tools.applicationsFailed}
              busy={tools.busy}
              activeAddress={tools.activeAddress}
              onRetry={tools.retryApplications}
              onRegister={tools.handleRegister}
            />

            <ManualVerifierRegistration
              customAddress={tools.customAddress}
              onCustomAddressChange={tools.setCustomAddress}
              busy={tools.busy}
              activeAddress={tools.activeAddress}
              onRegister={tools.handleRegister}
            />

            <RegisteredVerifiers
              verifiers={tools.verifiers}
              verifiersFailed={tools.verifiersFailed}
              busy={tools.busy}
              lastAction={tools.lastAction}
              activeAddress={tools.activeAddress}
              confirmingRemove={tools.confirmingRemove}
              onConfirmingRemoveChange={tools.setConfirmingRemove}
              onRemove={tools.handleRemove}
            />

            <ReassignCampaign
              verifiers={tools.verifiers}
              reassignCampaignId={tools.reassignCampaignId}
              onCampaignIdChange={tools.setReassignCampaignId}
              reassignTo={tools.reassignTo}
              onReassignToChange={tools.setReassignTo}
              busy={tools.busy}
              lastAction={tools.lastAction}
              onReassign={tools.handleReassign}
            />

            {tools.txState.phase !== 'idle' && (
              <div className="mt-6">
                <TxStatus state={tools.txState} success={tools.successMessage} />
              </div>
            )}

            <AdminTokenAllowlist isAdmin={tools.isAdmin} isConnected={tools.isConnected} />
          </>
        )}

        <AdminRolesAndSlashing
          adminAddress={tools.adminAddress}
          isAdmin={tools.isAdmin}
          isConnected={tools.isConnected}
        />

        <AdminTimelockActions isAdmin={tools.isAdmin} isConnected={tools.isConnected} />
      </div>
    </Container>
  );
}
