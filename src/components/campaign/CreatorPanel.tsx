'use client';

import { useCallback, useEffect, useState } from 'react';

import { TxStatus } from '@/components/ui/TxStatus';
import { useWallet } from '@/components/wallet/WalletProvider';
import { api, ApiError, type CampaignDetail, type CampaignWebhook } from '@/lib/api';
import { config } from '@/lib/config';
import { addDays, deadlineEndUtc, minimumDeadline } from '@/lib/deadline';
import { aidline } from '@/lib/stellar/tx';
import { PAUSED_REASON, useContractPaused } from '@/lib/useContractPaused';
import { useTx } from '@/lib/useTx';

/** Lets the campaign creator stop a campaign, which opens refunds for donors. */
export function CreatorPanel({ campaign }: { campaign: CampaignDetail }) {
  const { address, sign, isWrongNetwork } = useWallet();
  const { state, run, busy } = useTx();
  const paused = useContractPaused();
  const [confirming, setConfirming] = useState(false);
  const [webhooks, setWebhooks] = useState<CampaignWebhook[] | null>(null);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookError, setWebhookError] = useState<string | null>(null);
  const [webhookBusy, setWebhookBusy] = useState(false);

  // #206 — Post an update state
  const updateTx = useTx();
  const [showUpdateForm, setShowUpdateForm] = useState(false);
  const [updateTitle, setUpdateTitle] = useState('');
  const [updateSummary, setUpdateSummary] = useState('');
  const [updateDescription, setUpdateDescription] = useState('');
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [updateBusy, setUpdateBusy] = useState(false);

  // #207 — Extend deadline state
  const deadlineTx = useTx();
  const [showDeadlineForm, setShowDeadlineForm] = useState(false);
  const [newDeadline, setNewDeadline] = useState('');
  const [deadlineError, setDeadlineError] = useState<string | null>(null);

  const isCreator = address === campaign.creator;
  // The new deadline must be strictly after the current one.
  const minNewDeadline = addDays(campaign.deadline, 1);

  const loadWebhooks = useCallback(async () => {
    if (!isCreator) return;
    try {
      const res = await api.webhooks(campaign.id);
      setWebhooks(res.items ?? []);
    } catch {
      setWebhooks([]);
    }
  }, [campaign.id, isCreator]);

  useEffect(() => {
    void loadWebhooks();
  }, [loadWebhooks]);

  async function addWebhook() {
    setWebhookError(null);
    setWebhookBusy(true);
    try {
      await api.addWebhook(campaign.id, webhookUrl.trim());
      setWebhookUrl('');
      await loadWebhooks();
    } catch (err) {
      const issues = err instanceof ApiError ? err.issues : [];
      const issue = issues.find((i) => i.path.includes('url') || i.path === '') ?? issues[0];
      setWebhookError(issue?.message ?? (err instanceof Error ? err.message : 'Could not add URL'));
    } finally {
      setWebhookBusy(false);
    }
  }

  async function removeWebhook(id: string) {
    setWebhookError(null);
    setWebhookBusy(true);
    try {
      await api.removeWebhook(campaign.id, id);
      await loadWebhooks();
    } catch (err) {
      setWebhookError(err instanceof Error ? err.message : 'Could not remove URL');
    } finally {
      setWebhookBusy(false);
    }
  }

  async function postUpdate() {
    setUpdateError(null);
    if (updateTitle.trim().length < 5) {
      setUpdateError('Title must be at least 5 characters.');
      return;
    }
    if (updateDescription.trim().length < 20) {
      setUpdateError('Description must be at least 20 characters.');
      return;
    }
    setUpdateBusy(true);
    try {
      const existing = campaign.metadata;
      const { uri } = await api.createMetadata({
        title: updateTitle.trim(),
        summary: updateSummary.trim() || (existing?.summary ?? ''),
        description: updateDescription.trim(),
        location: existing?.location ?? '',
        organizer: existing?.organizer ?? undefined,
        category: existing?.category ?? undefined,
        imageUrl: existing?.imageUrl ?? undefined,
      });
      await updateTx.run(
        (on) => aidline.updateMetadata(address!, campaign.id, uri, sign, on),
        async () => (await api.campaign(campaign.id)).metadataUri === uri,
      );
      setShowUpdateForm(false);
      setUpdateTitle('');
      setUpdateSummary('');
      setUpdateDescription('');
    } catch (err) {
      setUpdateError(err instanceof Error ? err.message : 'Could not post the update.');
    } finally {
      setUpdateBusy(false);
    }
  }

  function submitDeadline() {
    setDeadlineError(null);
    if (!newDeadline || newDeadline <= campaign.deadline) {
      setDeadlineError('The new deadline must be after the current one.');
      return;
    }
    const date = deadlineEndUtc(newDeadline);
    if (date <= new Date()) {
      setDeadlineError('Pick a date in the future.');
      return;
    }
    void deadlineTx.run(
      (on) => aidline.extendDeadline(address!, campaign.id, date, sign, on),
      async () => (await api.campaign(campaign.id)).deadline >= newDeadline,
    );
    setShowDeadlineForm(false);
    setNewDeadline('');
  }

  if (!isCreator || campaign.status !== 'active') return null;

  return (
    <section className="border-t border-rule pt-5">
      <p className="kicker">You created this campaign</p>

      {/* #206 — Post an update */}
      <div className="mt-4 border-t border-rule pt-4">
        {!showUpdateForm ? (
          <button
            type="button"
            className="link text-[0.9375rem]"
            onClick={() => setShowUpdateForm(true)}
          >
            Post an update
          </button>
        ) : (
          <div className="space-y-3">
            <p className="text-[0.9375rem]">
              A new metadata record will be created and the campaign will point to it. The previous
              version stays reachable on-chain.
            </p>
            <div>
              <label htmlFor="update-title" className="block text-sm text-ink-muted">
                Title
              </label>
              <input
                id="update-title"
                type="text"
                value={updateTitle}
                onChange={(e) => setUpdateTitle(e.target.value)}
                className="mt-1 w-full border border-rule bg-paper px-3 py-2 text-[0.9375rem]"
                disabled={updateBusy || updateTx.busy}
                placeholder="Update from the field"
              />
            </div>
            <div>
              <label htmlFor="update-summary" className="block text-sm text-ink-muted">
                Summary <span className="text-ink-muted">(optional)</span>
              </label>
              <input
                id="update-summary"
                type="text"
                value={updateSummary}
                onChange={(e) => setUpdateSummary(e.target.value)}
                className="mt-1 w-full border border-rule bg-paper px-3 py-2 text-[0.9375rem]"
                disabled={updateBusy || updateTx.busy}
                placeholder="One-line summary of this update"
              />
            </div>
            <div>
              <label htmlFor="update-description" className="block text-sm text-ink-muted">
                Description
              </label>
              <textarea
                id="update-description"
                rows={5}
                value={updateDescription}
                onChange={(e) => setUpdateDescription(e.target.value)}
                className="mt-1 w-full border border-rule bg-paper px-3 py-2 text-[0.9375rem]"
                disabled={updateBusy || updateTx.busy}
                placeholder="What has changed since launch?"
              />
            </div>
            {updateError && (
              <p className="text-xs text-danger" role="alert">
                {updateError}
              </p>
            )}
            <div className="flex gap-3">
              <button
                type="button"
                className="btn btn-primary"
                disabled={updateBusy || updateTx.busy || isWrongNetwork || paused}
                onClick={() => void postUpdate()}
              >
                Publish update
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowUpdateForm(false)}
                disabled={updateBusy || updateTx.busy}
              >
                Cancel
              </button>
            </div>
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
          </div>
        )}
        <TxStatus
          state={updateTx.state}
          success="Update published. The campaign story is now live."
        />
      </div>

      {/* #207 — Extend deadline */}
      <div className="mt-4 border-t border-rule pt-4">
        {!showDeadlineForm ? (
          <button
            type="button"
            className="link text-[0.9375rem]"
            onClick={() => setShowDeadlineForm(true)}
          >
            Extend deadline
          </button>
        ) : (
          <div className="space-y-3">
            <p className="text-[0.9375rem]">
              Current deadline: <span className="figure">{campaign.deadline}</span>. Pick a later
              date. The contract requires the new deadline to be strictly in the future and after
              the current one.
            </p>
            <div>
              <label htmlFor="new-deadline" className="block text-sm text-ink-muted">
                New deadline
              </label>
              <input
                id="new-deadline"
                type="date"
                value={newDeadline}
                min={minNewDeadline}
                onChange={(e) => {
                  setNewDeadline(e.target.value);
                  setDeadlineError(null);
                }}
                className="mt-1 border border-rule bg-paper px-3 py-2 text-[0.9375rem]"
                disabled={deadlineTx.busy}
              />
            </div>
            {deadlineError && (
              <p className="text-xs text-danger" role="alert">
                {deadlineError}
              </p>
            )}
            <div className="flex gap-3">
              <button
                type="button"
                className="btn btn-primary"
                disabled={deadlineTx.busy || !newDeadline || isWrongNetwork || paused}
                onClick={submitDeadline}
              >
                Extend deadline
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setShowDeadlineForm(false);
                  setNewDeadline('');
                  setDeadlineError(null);
                }}
                disabled={deadlineTx.busy}
              >
                Cancel
              </button>
            </div>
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
          </div>
        )}
        <TxStatus state={deadlineTx.state} success="Deadline extended." />
      </div>

      {/* Cancel campaign */}
      {!confirming ? (
        <div className="mt-4 border-t border-rule pt-4">
          <button
            type="button"
            className="link text-[0.9375rem]"
            onClick={() => setConfirming(true)}
          >
            Cancel campaign
          </button>
        </div>
      ) : (
        <div className="mt-4 border-t border-rule pt-4">
          <p className="text-[0.9375rem]">
            Cancelling stops donations and approvals for good. Donors can then reclaim everything
            that has not been released. This cannot be undone.
          </p>
          <div className="mt-4 flex gap-3">
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy || isWrongNetwork || paused}
              onClick={() =>
                void run(
                  (on) => aidline.cancelCampaign(address, campaign.id, sign, on),
                  async () => (await api.campaign(campaign.id)).status === 'cancelled',
                )
              }
            >
              Yes, cancel it
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setConfirming(false)}
              disabled={busy}
            >
              Keep it open
            </button>
          </div>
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
        </div>
      )}
      <TxStatus
        state={state}
        success="Campaign cancelled. Donors can now reclaim their unspent share."
      />

      <div className="mt-8 border-t border-rule pt-5">
        <p className="kicker">Notifications</p>
        <p className="mt-2 text-[0.9375rem] text-ink-muted">
          Get a webhook when a milestone is released.
        </p>
        <div className="mt-3 flex flex-wrap items-start gap-2">
          <div className="min-w-0 flex-1">
            <label htmlFor="webhook-url" className="sr-only">
              Webhook URL
            </label>
            <input
              id="webhook-url"
              type="url"
              value={webhookUrl}
              onChange={(e) => {
                setWebhookUrl(e.target.value);
                setWebhookError(null);
              }}
              placeholder="https://example.org/hooks/aidline"
              className="w-full border border-rule bg-paper px-3 py-2 text-[0.9375rem]"
              disabled={webhookBusy}
            />
            {webhookError && (
              <p className="mt-1 text-xs text-danger" role="alert">
                {webhookError}
              </p>
            )}
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={webhookBusy || webhookUrl.trim() === ''}
            onClick={() => void addWebhook()}
          >
            Add
          </button>
        </div>
        {webhooks && webhooks.length > 0 && (
          <ul className="mt-4 space-y-3">
            {webhooks.map((w) => (
              <li key={w.id} className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="break-all text-[0.9375rem]">{w.url}</p>
                  {w.lastDelivery && (
                    <p
                      className={`mt-1 text-[0.8125rem] ${w.lastDelivery.ok ? 'text-ink-muted' : 'text-danger'}`}
                    >
                      {w.lastDelivery.ok ? 'Last delivery succeeded' : 'Last delivery failed'}
                      {w.lastDelivery.at ? ` · ${w.lastDelivery.at}` : ''}
                      {w.lastDelivery.status != null ? ` · HTTP ${w.lastDelivery.status}` : ''}
                      {w.lastDelivery.error ? ` · ${w.lastDelivery.error}` : ''}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  className="link text-[0.875rem]"
                  disabled={webhookBusy}
                  onClick={() => void removeWebhook(w.id)}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
