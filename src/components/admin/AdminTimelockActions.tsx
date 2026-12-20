'use client';

import { useEffect, useState } from 'react';

import { useWallet } from '@/components/wallet/WalletProvider';
import { Notice } from '@/components/ui/Notice';
import { TxStatus } from '@/components/ui/TxStatus';
import { getQueuedAction, listQueuedActions, type QueuedActionRecord } from '@/lib/stellar/balance';
import { aidline } from '@/lib/stellar/tx';
import { useTx } from '@/lib/useTx';

function formatEta(eta: number): string {
  if (!eta) return 'Unknown';
  return new Date(eta * 1000).toLocaleString();
}

function describeAction(action: QueuedActionRecord['action']): string {
  switch (action.kind) {
    case 'ReassignVerifier':
      return `Reassign verifier for campaign ${action.campaignId} to ${action.verifier}`;
    case 'SlashVerifier':
      return `Slash verifier ${action.verifier} on campaign ${action.campaignId} by ${action.amount.toString()} stroops`;
    case 'SetBondRequirement':
      return `Set bond requirement to ${action.amount.toString()}`;
    case 'SetBondWithdrawDelay':
      return `Set bond withdraw delay to ${action.delay.toString()} seconds`;
    default:
      return 'Unknown action';
  }
}

export function AdminTimelockActions({
  isAdmin,
  isConnected,
}: {
  isAdmin: boolean;
  isConnected: boolean;
}) {
  const { address, sign, state: wallet, connect } = useWallet();
  const connected = isConnected || wallet.status === 'connected';
  const queueTx = useTx();
  const cancelTx = useTx();
  const executeTx = useTx();
  const [actions, setActions] = useState<QueuedActionRecord[]>([]);
  const [history, setHistory] = useState<
    { id: string; status: 'executed' | 'cancelled'; note: string; at: string }[]
  >(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem('aidline.timelock-history');
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      return Array.isArray(parsed)
        ? (parsed as { id: string; status: 'executed' | 'cancelled'; note: string; at: string }[])
        : [];
    } catch {
      return [];
    }
  });
  const [loading, setLoading] = useState(false);
  const [lookupId, setLookupId] = useState('');
  const [kind, setKind] = useState<
    'ReassignVerifier' | 'SlashVerifier' | 'SetBondRequirement' | 'SetBondWithdrawDelay'
  >('ReassignVerifier');
  const [campaignId, setCampaignId] = useState('');
  const [verifier, setVerifier] = useState('');
  const [amount, setAmount] = useState('');
  const [delay, setDelay] = useState('');

  const refresh = async () => {
    setLoading(true);
    try {
      const items = await listQueuedActions(60);
      setActions(items);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const lookup = async () => {
    if (!lookupId.trim()) return;
    const item = await getQueuedAction(lookupId.trim());
    if (item) {
      setActions((prev) => {
        const rest = prev.filter((p) => p.id !== item.id);
        return [item, ...rest].sort((a, b) => Number(a.id) - Number(b.id));
      });
    }
  };

  const pushHistory = (id: string, status: 'executed' | 'cancelled', note: string) => {
    setHistory((prev) => {
      const next = [
        { id, status, note, at: new Date().toISOString() },
        ...prev.filter((p) => !(p.id === id && p.status === status)),
      ].slice(0, 20);
      if (typeof window !== 'undefined')
        window.localStorage.setItem('aidline.timelock-history', JSON.stringify(next));
      return next;
    });
  };

  const submitQueue = async () => {
    if (!address) return;
    const action =
      kind === 'ReassignVerifier'
        ? { kind, campaignId: campaignId.trim(), verifier: verifier.trim() }
        : kind === 'SlashVerifier'
          ? {
              kind,
              verifier: verifier.trim(),
              campaignId: campaignId.trim(),
              amount: BigInt(amount.trim() || '0'),
            }
          : kind === 'SetBondRequirement'
            ? { kind, amount: BigInt(amount.trim() || '0') }
            : { kind, delay: BigInt(delay.trim() || '0') };
    await queueTx.run(
      (on) => aidline.queueAction(address, action, sign, on),
      async () => {
        await refresh();
        return true;
      },
    );
  };

  const [now] = useState(() => Math.floor(Date.now() / 1000));

  return (
    <section className="border-t border-rule pt-8 space-y-6">
      <div>
        <h2 className="text-[1.75rem]">Time-locked admin actions</h2>
        <p className="mt-2 text-sm text-ink-muted">
          Sensitive admin changes can be queued, reviewed publicly, then executed after the
          timelock.
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => void refresh()}
          disabled={loading}
        >
          {loading ? 'Loading…' : 'Refresh queued actions'}
        </button>
        <input
          className="field font-mono text-sm max-w-[10rem]"
          value={lookupId}
          onChange={(e) => setLookupId(e.target.value)}
          placeholder="Action id"
        />
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => void lookup()}
          disabled={!lookupId.trim()}
        >
          Lookup
        </button>
      </div>

      <div className="space-y-3">
        <p className="label">Queued actions</p>
        {actions.length === 0 ? (
          <p className="text-sm text-ink-muted">No queued actions found in the scanned range.</p>
        ) : (
          <ul className="divide-y divide-rule border-y border-rule">
            {actions.map((item) => {
              const ready = now >= item.eta;
              return (
                <li key={item.id} className="py-4 space-y-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-3">
                    <p className="font-serif text-lg text-ink">Action #{item.id}</p>
                    <p className="text-xs text-ink-muted">
                      {ready ? 'Ready to execute' : 'Waiting for timelock'}
                    </p>
                  </div>
                  <p className="text-sm text-ink">{describeAction(item.action)}</p>
                  <p className="text-xs text-ink-muted">ETA: {formatEta(item.eta)}</p>
                  <div className="flex flex-wrap gap-3">
                    {isAdmin && (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        disabled={cancelTx.busy || !address}
                        onClick={() =>
                          void cancelTx.run(
                            (on) => aidline.cancelAction(address!, item.id, sign, on),
                            async () => {
                              pushHistory(item.id, 'cancelled', describeAction(item.action));
                              await refresh();
                              return true;
                            },
                          )
                        }
                      >
                        Cancel
                      </button>
                    )}
                    {connected ? (
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={executeTx.busy || !address || !ready}
                        onClick={() =>
                          void executeTx.run(
                            (on) => aidline.executeAction(address!, item.id, sign, on),
                            async () => {
                              pushHistory(item.id, 'executed', describeAction(item.action));
                              await refresh();
                              return true;
                            },
                          )
                        }
                      >
                        Execute
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => void connect()}
                      >
                        Connect to execute
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {isAdmin && (
        <div className="space-y-4 max-w-2xl">
          <h3 className="text-[1.25rem]">Queue an action</h3>
          <div>
            <label className="label" htmlFor="queue-kind">
              Action type
            </label>
            <select
              id="queue-kind"
              className="field"
              value={kind}
              onChange={(e) => setKind(e.target.value as typeof kind)}
            >
              <option value="ReassignVerifier">Reassign verifier</option>
              <option value="SlashVerifier">Slash verifier</option>
              <option value="SetBondRequirement">Set bond requirement</option>
              <option value="SetBondWithdrawDelay">Set bond withdraw delay</option>
            </select>
          </div>
          {(kind === 'ReassignVerifier' || kind === 'SlashVerifier') && (
            <div>
              <label className="label" htmlFor="queue-campaign">
                Campaign id
              </label>
              <input
                id="queue-campaign"
                className="field font-mono text-sm"
                value={campaignId}
                onChange={(e) => setCampaignId(e.target.value)}
              />
            </div>
          )}
          {(kind === 'ReassignVerifier' || kind === 'SlashVerifier') && (
            <div>
              <label className="label" htmlFor="queue-verifier">
                Verifier address
              </label>
              <input
                id="queue-verifier"
                className="field font-mono text-sm"
                value={verifier}
                onChange={(e) => setVerifier(e.target.value)}
                placeholder="G..."
              />
            </div>
          )}
          {(kind === 'SlashVerifier' || kind === 'SetBondRequirement') && (
            <div>
              <label className="label" htmlFor="queue-amount">
                Amount (stroops)
              </label>
              <input
                id="queue-amount"
                className="field font-mono text-sm"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
          )}
          {kind === 'SetBondWithdrawDelay' && (
            <div>
              <label className="label" htmlFor="queue-delay">
                Delay (seconds)
              </label>
              <input
                id="queue-delay"
                className="field font-mono text-sm"
                value={delay}
                onChange={(e) => setDelay(e.target.value)}
              />
            </div>
          )}
          <button
            type="button"
            className="btn btn-primary"
            disabled={queueTx.busy || !address}
            onClick={() => void submitQueue()}
          >
            Queue action
          </button>
          {queueTx.state.phase !== 'idle' && (
            <TxStatus state={queueTx.state} success="Action queued on chain." />
          )}
        </div>
      )}

      {(cancelTx.state.phase !== 'idle' || executeTx.state.phase !== 'idle') && (
        <div className="space-y-2">
          {cancelTx.state.phase !== 'idle' && (
            <TxStatus state={cancelTx.state} success="Action cancelled." />
          )}
          {executeTx.state.phase !== 'idle' && (
            <TxStatus state={executeTx.state} success="Action executed." />
          )}
        </div>
      )}

      <div className="space-y-2">
        <p className="label">Local history (this browser)</p>
        {history.length === 0 ? (
          <p className="text-xs text-ink-muted">
            No executed or cancelled actions recorded in this browser.
          </p>
        ) : (
          <ul className="divide-y divide-rule border-y border-rule">
            {history.map((h) => (
              <li key={`${h.status}-${h.id}-${h.at}`} className="py-3">
                <p className="text-sm text-ink">
                  Action #{h.id} — {h.status}
                </p>
                <p className="text-xs text-ink-muted">{h.note}</p>
                <p className="text-xs text-ink-muted">{new Date(h.at).toLocaleString()}</p>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-ink-muted">
          On-chain history is not enumerable from the contract; this list is a local record of
          actions taken in this browser.
        </p>
      </div>

      {!connected && (
        <Notice title="Connect a wallet" tone="neutral">
          Connect a wallet to execute ready actions. Admin actions require the admin wallet.
        </Notice>
      )}
    </section>
  );
}
