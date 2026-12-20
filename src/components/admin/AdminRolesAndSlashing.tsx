'use client';

import { useEffect, useState } from 'react';

import { useWallet } from '@/components/wallet/WalletProvider';
import { Notice } from '@/components/ui/Notice';
import { TxStatus } from '@/components/ui/TxStatus';
import { getSlasher, hasRole } from '@/lib/stellar/balance';
import { aidline } from '@/lib/stellar/tx';
import { useTx } from '@/lib/useTx';

type RoleName = 'Admin' | 'VerifierManager' | 'Slasher';

export function AdminRolesAndSlashing({
  adminAddress,
  isAdmin,
  isConnected,
}: {
  adminAddress: string | null;
  isAdmin: boolean;
  isConnected: boolean;
}) {
  const { address, sign } = useWallet();
  const roleTx = useTx();
  const slasherTx = useTx();
  const slashTx = useTx();
  const [role, setRole] = useState<RoleName>('VerifierManager');
  const [roleAccount, setRoleAccount] = useState('');
  const [roleCheck, setRoleCheck] = useState<string | null>(null);
  const [slasher, setSlasher] = useState('');
  const [currentSlasher, setCurrentSlasher] = useState<string | null>(null);
  const [slashVerifier, setSlashVerifier] = useState('');
  const [slashCampaignId, setSlashCampaignId] = useState('');
  const [slashAmount, setSlashAmount] = useState('');
  const [slashReason, setSlashReason] = useState('');
  const [confirmSlash, setConfirmSlash] = useState(false);
  const [isSlasher, setIsSlasher] = useState<boolean | null>(null);
  const [known, setKnown] = useState<
    { role: RoleName; account: string; hasRole: boolean | null }[]
  >([]);

  const refreshSlasher = async () => {
    const value = await getSlasher();
    setCurrentSlasher(value);
    const roleSlasher = address ? await hasRole('Slasher', address) : null;
    const byAddress = Boolean(value && address && address.toLowerCase() === value.toLowerCase());
    setIsSlasher(byAddress || roleSlasher === true);
  };

  useEffect(() => {
    if (!address) return;
    void (async () => {
      const [value, roleSlasher] = await Promise.all([getSlasher(), hasRole('Slasher', address)]);
      setCurrentSlasher(value);
      const byAddress = Boolean(value && address.toLowerCase() === value.toLowerCase());
      setIsSlasher(byAddress || roleSlasher === true);
    })();
  }, [address]);

  const addKnown = async () => {
    if (!roleAccount.trim()) return;
    const value = await hasRole(role, roleAccount.trim());
    setKnown((prev) => {
      const next = [
        { role, account: roleAccount.trim(), hasRole: value },
        ...prev.filter((k) => !(k.role === role && k.account === roleAccount.trim())),
      ];
      return next.slice(0, 20);
    });
    setRoleCheck(
      value === null ? 'Could not read role.' : value ? 'Role is granted.' : 'Role is not granted.',
    );
  };

  if (!isConnected) return null;

  return (
    <section className="border-t border-rule pt-8 space-y-8">
      <div>
        <h2 className="text-[1.75rem]">Roles and slasher</h2>
        <p className="mt-2 text-sm text-ink-muted">
          Manage on-chain roles and verifier slashing. Actions are hidden when your wallet does not
          hold the required role.
        </p>
      </div>

      {isAdmin && (
        <div className="space-y-4 max-w-2xl">
          <h3 className="text-[1.25rem]">Role management</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="role-kind">
                Role
              </label>
              <select
                id="role-kind"
                className="field"
                value={role}
                onChange={(e) => setRole(e.target.value as RoleName)}
              >
                <option value="VerifierManager">VerifierManager</option>
                <option value="Slasher">Slasher</option>
                <option value="Admin">Admin</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="role-account">
                Account
              </label>
              <input
                id="role-account"
                className="field font-mono text-sm"
                value={roleAccount}
                onChange={(e) => setRoleAccount(e.target.value)}
                placeholder="G..."
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              className="btn btn-primary"
              disabled={roleTx.busy || !roleAccount.trim() || !address}
              onClick={() =>
                void roleTx.run(
                  (on) => aidline.grantRole(address!, role, roleAccount.trim(), sign, on),
                  async () => {
                    await addKnown();
                    return true;
                  },
                )
              }
            >
              Grant role
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={roleTx.busy || !roleAccount.trim() || !address}
              onClick={() =>
                void roleTx.run(
                  (on) => aidline.revokeRole(address!, role, roleAccount.trim(), sign, on),
                  async () => {
                    await addKnown();
                    return true;
                  },
                )
              }
            >
              Revoke role
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={!roleAccount.trim()}
              onClick={() => void addKnown()}
            >
              Check role
            </button>
          </div>
          {roleCheck && <p className="text-sm text-ink-muted">{roleCheck}</p>}
          <div className="space-y-2">
            <p className="label">Known role holders / checks</p>
            <p className="text-xs text-ink-muted">
              Admin: <span className="figure">{adminAddress ?? 'Unknown'}</span>
            </p>
            {known.length === 0 ? (
              <p className="text-sm text-ink-muted">No role checks yet.</p>
            ) : (
              <ul className="divide-y divide-rule border-y border-rule">
                {known.map((k) => (
                  <li
                    key={`${k.role}-${k.account}`}
                    className="py-2 flex flex-wrap items-center justify-between gap-3"
                  >
                    <span className="text-sm text-ink">{k.role}</span>
                    <span className="figure text-xs text-ink-muted break-all">{k.account}</span>
                    <span className="text-xs text-ink-muted">
                      {k.hasRole === null ? 'Unknown' : k.hasRole ? 'Has role' : 'No role'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {roleTx.state.phase !== 'idle' && (
            <TxStatus state={roleTx.state} success="Role updated on chain." />
          )}
        </div>
      )}

      {isAdmin && (
        <div className="space-y-4 max-w-2xl">
          <h3 className="text-[1.25rem]">Slasher</h3>
          <p className="text-sm text-ink-muted">
            Current slasher:{' '}
            <span className="figure">{currentSlasher ?? 'Unknown (load to check)'}</span>
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => void refreshSlasher()}
            >
              Load current slasher
            </button>
          </div>
          <div>
            <label className="label" htmlFor="slasher-address">
              New slasher address
            </label>
            <input
              id="slasher-address"
              className="field font-mono text-sm"
              value={slasher}
              onChange={(e) => setSlasher(e.target.value)}
              placeholder="G..."
            />
          </div>
          <button
            type="button"
            className="btn btn-primary"
            disabled={slasherTx.busy || !slasher.trim() || !address}
            onClick={() =>
              void slasherTx.run(
                (on) => aidline.setSlasher(address!, slasher.trim(), sign, on),
                async () => {
                  await refreshSlasher();
                  return true;
                },
              )
            }
          >
            Set slasher
          </button>
          {slasherTx.state.phase !== 'idle' && (
            <TxStatus state={slasherTx.state} success="Slasher updated on chain." />
          )}
        </div>
      )}

      {(isAdmin || isSlasher) && (
        <div className="space-y-4 max-w-2xl">
          <h3 className="text-[1.25rem]">Slash verifier bond</h3>
          <Notice title="Serious action" tone="danger">
            Slashing removes bond from a verifier and credits campaign recovery. Confirm details
            before submitting.
          </Notice>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="slash-verifier">
                Verifier address
              </label>
              <input
                id="slash-verifier"
                className="field font-mono text-sm"
                value={slashVerifier}
                onChange={(e) => setSlashVerifier(e.target.value)}
                placeholder="G..."
              />
            </div>
            <div>
              <label className="label" htmlFor="slash-campaign">
                Campaign id
              </label>
              <input
                id="slash-campaign"
                className="field font-mono text-sm"
                value={slashCampaignId}
                onChange={(e) => setSlashCampaignId(e.target.value)}
                placeholder="1"
              />
            </div>
            <div>
              <label className="label" htmlFor="slash-amount">
                Amount (stroops)
              </label>
              <input
                id="slash-amount"
                className="field font-mono text-sm"
                value={slashAmount}
                onChange={(e) => setSlashAmount(e.target.value)}
                placeholder="10000000"
              />
            </div>
            <div>
              <label className="label" htmlFor="slash-reason">
                Reason (recorded in UI confirmation)
              </label>
              <input
                id="slash-reason"
                className="field text-sm"
                value={slashReason}
                onChange={(e) => setSlashReason(e.target.value)}
                placeholder="Reason for slash"
              />
            </div>
          </div>
          <label className="flex items-start gap-2 text-sm text-ink-muted">
            <input
              type="checkbox"
              checked={confirmSlash}
              onChange={(e) => setConfirmSlash(e.target.checked)}
            />
            <span>
              I understand this will slash the verifier&apos;s bond for campaign{' '}
              {slashCampaignId || '…'} by {slashAmount || '…'} stroops. Reason: {slashReason || '…'}
            </span>
          </label>
          <button
            type="button"
            className="btn btn-primary"
            disabled={
              slashTx.busy ||
              !address ||
              !confirmSlash ||
              !slashVerifier.trim() ||
              !slashCampaignId.trim() ||
              !slashAmount.trim() ||
              !slashReason.trim()
            }
            onClick={() =>
              void slashTx.run((on) =>
                aidline.slashVerifier(
                  address!,
                  slashVerifier.trim(),
                  slashCampaignId.trim(),
                  BigInt(slashAmount.trim()),
                  sign,
                  on,
                ),
              )
            }
          >
            Slash verifier
          </button>
          {slashTx.state.phase !== 'idle' && (
            <TxStatus state={slashTx.state} success="Verifier slashed on chain." />
          )}
        </div>
      )}

      {!isAdmin && isSlasher === false && (
        <p className="text-sm text-ink-muted">
          Connected wallet has no admin or slasher role detected.
        </p>
      )}
    </section>
  );
}
