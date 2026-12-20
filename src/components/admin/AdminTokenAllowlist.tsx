'use client';

import { useEffect, useState } from 'react';

import { useWallet } from '@/components/wallet/WalletProvider';
import { Notice } from '@/components/ui/Notice';
import { TxStatus } from '@/components/ui/TxStatus';
import { api } from '@/lib/api';
import { config } from '@/lib/config';
import { isTokenAllowed } from '@/lib/stellar/balance';
import { aidline } from '@/lib/stellar/tx';
import { useTx } from '@/lib/useTx';

const STORAGE_KEY = 'aidline.allowed-tokens';

function loadKnownTokens(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function saveKnownTokens(tokens: string[]) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tokens));
}

export function AdminTokenAllowlist({
  isAdmin,
  isConnected,
}: {
  isAdmin: boolean;
  isConnected: boolean;
}) {
  const { address, sign } = useWallet();
  const addTx = useTx();
  const removeTx = useTx();
  const [token, setToken] = useState('');
  const [tokens, setTokens] = useState<string[]>(() => {
    const base = [config.tokenId].filter(Boolean);
    const known = loadKnownTokens();
    return Array.from(new Set([...base, ...known]));
  });
  const [statusByToken, setStatusByToken] = useState<Record<string, boolean | null>>({});
  const [warning, setWarning] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);

  const refresh = async (list: string[]) => {
    const entries = await Promise.all(list.map(async (t) => [t, await isTokenAllowed(t)] as const));
    setStatusByToken(Object.fromEntries(entries));
  };

  useEffect(() => {
    void refresh(tokens);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const remember = (t: string) => {
    setTokens((prev) => {
      const next = Array.from(new Set([...prev, t]));
      saveKnownTokens(next.filter((x) => x !== config.tokenId));
      return next;
    });
  };

  const checkCampaignImpact = async (tokenAddress: string) => {
    try {
      const campaigns = await api.campaigns({ limit: 100 });
      // Public campaign list does not include token; we can only warn generically.
      if (campaigns.total > 0) {
        setWarning(
          `Removing a token can affect campaigns that already use it. ${campaigns.total} campaign(s) exist on the platform; confirm this token is not in use before removing.`,
        );
      } else {
        setWarning('No campaigns found. Removing this token should not affect existing campaigns.');
      }
    } catch {
      setWarning(
        'Could not check campaigns. Removing a token may affect campaigns that already use it.',
      );
    }
    setConfirmRemove(tokenAddress);
  };

  if (!isConnected || !isAdmin) return null;

  return (
    <section className="border-t border-rule pt-8 space-y-4 max-w-2xl">
      <div>
        <h2 className="text-[1.75rem]">Token allowlist</h2>
        <p className="mt-2 text-sm text-ink-muted">
          Manage which tokens campaigns may accept. Changes apply on chain.
        </p>
      </div>

      <div className="flex gap-3">
        <div className="flex-1">
          <label className="label" htmlFor="allow-token">
            Token contract address
          </label>
          <input
            id="allow-token"
            className="field font-mono text-sm"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="C..."
          />
        </div>
        <div className="flex items-end">
          <button
            type="button"
            className="btn btn-primary"
            disabled={addTx.busy || !address || !token.trim()}
            onClick={() => {
              const t = token.trim();
              void addTx.run(
                (on) => aidline.addAllowedToken(address!, t, sign, on),
                async () => {
                  remember(t);
                  await refresh(Array.from(new Set([...tokens, t])));
                  return true;
                },
              );
            }}
          >
            Add token
          </button>
        </div>
      </div>
      {addTx.state.phase !== 'idle' && (
        <TxStatus state={addTx.state} success="Token added to allowlist." />
      )}

      <div className="space-y-2">
        <p className="label">Known tokens</p>
        {tokens.length === 0 ? (
          <p className="text-sm text-ink-muted">No tokens tracked yet.</p>
        ) : (
          <ul className="divide-y divide-rule border-y border-rule">
            {tokens.map((t) => (
              <li key={t} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="figure text-xs text-ink break-all">{t}</p>
                  <p className="text-xs text-ink-muted">
                    {statusByToken[t] === null || statusByToken[t] === undefined
                      ? 'Status unknown'
                      : statusByToken[t]
                        ? 'Allowed'
                        : 'Not allowed'}
                    {t === config.tokenId ? ' (configured token)' : ''}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => void refresh([t])}
                  >
                    Check
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={removeTx.busy}
                    onClick={() => void checkCampaignImpact(t)}
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {confirmRemove && (
        <div className="border border-rule p-4 space-y-3">
          <Notice title="Removing an allowed token" tone="danger">
            {warning ?? 'Removing a token may affect campaigns that already use it.'}
          </Notice>
          <div className="flex gap-3">
            <button
              type="button"
              className="btn btn-primary"
              disabled={removeTx.busy || !address}
              onClick={() => {
                const t = confirmRemove;
                void removeTx.run(
                  (on) => aidline.removeAllowedToken(address!, t, sign, on),
                  async () => {
                    await refresh([t]);
                    setConfirmRemove(null);
                    setWarning(null);
                    return true;
                  },
                );
              }}
            >
              Confirm remove
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setConfirmRemove(null);
                setWarning(null);
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      {removeTx.state.phase !== 'idle' && (
        <TxStatus state={removeTx.state} success="Token removed from allowlist." />
      )}
    </section>
  );
}
