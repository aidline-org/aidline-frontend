import {
  Account,
  Address,
  BASE_FEE,
  Contract,
  contract,
  nativeToScVal,
  rpc,
  scValToNative,
  TransactionBuilder,
  xdr,
} from '@stellar/stellar-sdk';

import { config } from '../config';

async function simulateRead(
  contractId: string,
  method: string,
  ...args: xdr.ScVal[]
): Promise<unknown> {
  if (!contractId) return null;
  const server = new rpc.Server(config.rpcUrl, { allowHttp: config.rpcUrl.startsWith('http:') });
  const tx = new TransactionBuilder(new Account(contract.NULL_ACCOUNT, '0'), {
    fee: BASE_FEE,
    networkPassphrase: config.networkPassphrase,
  })
    .addOperation(new Contract(contractId).call(method, ...args))
    .setTimeout(30)
    .build();
  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim) || !sim.result) return null;
  return scValToNative(sim.result.retval);
}

async function readBigInt(
  contractId: string,
  method: string,
  args: xdr.ScVal[],
): Promise<bigint | null> {
  const server = new rpc.Server(config.rpcUrl, { allowHttp: config.rpcUrl.startsWith('http:') });
  const tx = new TransactionBuilder(new Account(contract.NULL_ACCOUNT, '0'), {
    fee: BASE_FEE,
    networkPassphrase: config.networkPassphrase,
  })
    .addOperation(new Contract(contractId).call(method, ...args))
    .setTimeout(30)
    .build();
  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim) || !sim.result) return null;
  return scValToNative(sim.result.retval);
}

/** Normalizes a Soroban unit enum decoded by `scValToNative` to its variant name. */
export function enumTag(value: unknown): string {
  if (Array.isArray(value)) return String(value[0] ?? '');
  if (value && typeof value === 'object' && 'tag' in value) {
    return String((value as { tag: unknown }).tag);
  }
  return String(value ?? '');
}

/**
 * Reads a wallet's balance of the campaign token straight from its contract.
 * Works for native XLM and any other Stellar asset contract. Returns null when
 * the account does not exist on this network yet.
 */
export async function tokenBalance(address: string): Promise<bigint | null> {
  const raw = await simulateRead(config.tokenId, 'balance', new Address(address).toScVal());
  return raw === null || raw === undefined ? null : BigInt(raw as bigint);
}

/** Reads the campaign's raised and released totals from the Aidline contract. */
export async function getCampaignEscrow(campaignId: string | bigint): Promise<bigint | null> {
  const raw = await simulateRead(
    config.contractId,
    'get_campaign',
    nativeToScVal(BigInt(campaignId), { type: 'u64' }),
  );
  if (!raw || typeof raw !== 'object') return null;

  const campaign = raw as Record<string, unknown>;
  const raised = campaign.raised;
  const released = campaign.released;
  if (
    (typeof raised !== 'bigint' && typeof raised !== 'number' && typeof raised !== 'string') ||
    (typeof released !== 'bigint' && typeof released !== 'number' && typeof released !== 'string')
  ) {
    return null;
  }

  const escrow = BigInt(raised) - BigInt(released);
  return escrow >= 0n ? escrow : null;
}

export interface CampaignBeneficiary {
  address: string;
  bps: number;
}

/** Reads the campaign's beneficiary split, including ordinary single-recipient campaigns. */
export async function getCampaignBeneficiaries(
  campaignId: string | bigint,
): Promise<CampaignBeneficiary[] | null> {
  const raw = await simulateRead(
    config.contractId,
    'get_beneficiaries',
    nativeToScVal(BigInt(campaignId), { type: 'u64' }),
  );
  if (!Array.isArray(raw)) return null;

  const beneficiaries: CampaignBeneficiary[] = [];
  let totalBps = 0;
  for (const item of raw) {
    if (!item || typeof item !== 'object') return null;
    const record = item as Record<string, unknown>;
    if (typeof record.to !== 'string' || !/^G[A-Z2-7]{55}$/.test(record.to)) return null;
    const bps = Number(record.bps);
    if (!Number.isInteger(bps) || bps <= 0) return null;
    totalBps += bps;
    beneficiaries.push({ address: record.to, bps });
  }
  return beneficiaries.length > 0 && totalBps === 10_000 ? beneficiaries : null;
}

/** Reads how many trailing milestones are stretch milestones, or `null` if unavailable. */
export async function getStretchMilestoneCount(
  campaignId: string | bigint,
): Promise<number | null> {
  const raw = await simulateRead(
    config.contractId,
    'stretch_milestone_count',
    nativeToScVal(BigInt(campaignId), { type: 'u64' }),
  );
  const count = Number(raw);
  return raw !== null && Number.isInteger(count) && count >= 0 ? count : null;
}

export interface ApprovalGate {
  approvalCooldown: bigint;
  lastApprovalTime: number;
}

/** Reads the campaign's approval-cooldown gate from the Aidline contract. */
export async function getApprovalGate(campaignId: string | bigint): Promise<ApprovalGate | null> {
  const raw = await simulateRead(
    config.contractId,
    'get_campaign',
    nativeToScVal(BigInt(campaignId), { type: 'u64' }),
  );
  if (!raw || typeof raw !== 'object') return null;

  const campaign = raw as Record<string, unknown>;
  const cooldown = campaign.approval_cooldown;
  const last = campaign.last_approval_time;
  if (
    (typeof cooldown !== 'bigint' &&
      typeof cooldown !== 'number' &&
      typeof cooldown !== 'string') ||
    (typeof last !== 'bigint' && typeof last !== 'number' && typeof last !== 'string')
  ) {
    return null;
  }
  return {
    approvalCooldown: BigInt(cooldown),
    lastApprovalTime: Number(last),
  };
}

export type BondStatus = 'Active' | 'PendingWithdrawal' | 'Withdrawn' | 'Slashed';

export interface VerifierBond {
  verifier: string;
  amount: bigint;
  remaining: bigint;
  status: BondStatus;
  deregisteredAt: number;
}

/** Returns the minimum required verifier bond in token units (`0n` when disabled). */
export async function getBondRequirement(): Promise<bigint> {
  const raw = await simulateRead(config.contractId, 'bond_requirement');
  return raw === null || raw === undefined ? 0n : BigInt(raw as bigint | number | string);
}

/** Returns the bond withdrawal delay in seconds (`0` when no delay is set). */
export async function getBondWithdrawDelay(): Promise<number> {
  const raw = await simulateRead(config.contractId, 'bond_withdraw_delay');
  return raw === null || raw === undefined ? 0 : Number(raw);
}

/** Returns the current platform fee in basis points, or `null` when it cannot be read. */
export async function getPlatformFee(): Promise<number | null> {
  const raw = await simulateRead(config.contractId, 'platform_fee');
  return raw === null || raw === undefined ? null : Number(raw);
}

/** Returns whether the contract is paused, or `null` when it cannot be read. */
export async function isContractPaused(): Promise<boolean | null> {
  const raw = await simulateRead(config.contractId, 'is_paused');
  return raw === null || raw === undefined ? null : Boolean(raw);
}

/** Returns the on-chain bond record for `verifier`, or `null` if none exists. */
export async function getVerifierBond(verifier: string): Promise<VerifierBond | null> {
  const raw = await simulateRead(
    config.contractId,
    'get_verifier_bond',
    new Address(verifier).toScVal(),
  );
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  return {
    verifier: String(r.verifier),
    amount: BigInt(r.amount as bigint | number | string),
    remaining: BigInt(r.remaining as bigint | number | string),
    status: enumTag(r.status) as BondStatus,
    deregisteredAt: Number(r.deregistered_at ?? 0),
  };
}

/** Reads the token allowance granted by `owner` to `spender` (e.g. the Aidline contract). */
export async function tokenAllowance(owner: string, spender: string): Promise<bigint | null> {
  const raw = await simulateRead(
    config.tokenId,
    'allowance',
    new Address(owner).toScVal(),
    new Address(spender).toScVal(),
  );
  return raw === null || raw === undefined ? null : BigInt(raw as bigint | number | string);
}

export interface Pledge {
  pledgeId: string;
  donor: string;
  campaignId: string;
  pledgedAmount: bigint;
  pulledAmount: bigint;
  active: boolean;
}

/** Returns the on-chain `Pledge` record for `pledgeId`, or `null` if not found. */
export async function getPledge(pledgeId: string | bigint): Promise<Pledge | null> {
  const raw = await simulateRead(
    config.contractId,
    'get_pledge',
    nativeToScVal(BigInt(pledgeId), { type: 'u64' }),
  );
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  return {
    pledgeId: String(r.pledge_id),
    donor: String(r.donor),
    campaignId: String(r.campaign_id),
    pledgedAmount: BigInt(r.pledged_amount as bigint | number | string),
    pulledAmount: BigInt(r.pulled_amount as bigint | number | string),
    active: Boolean(r.active),
  };
}

export interface SponsorPoolData {
  sponsor: string;
  campaignId: string;
  ratioBps: number;
  cap: bigint;
  deposited: bigint;
  remaining: bigint;
  matched: bigint;
}

/** Reads the on-chain `SponsorPool` for `campaignId` and `sponsor`, or `null` if none exists. */
export async function getSponsorPool(
  campaignId: string | bigint,
  sponsor: string,
): Promise<SponsorPoolData | null> {
  const raw = await simulateRead(
    config.contractId,
    'get_sponsor_pool',
    nativeToScVal(BigInt(campaignId), { type: 'u64' }),
    new Address(sponsor).toScVal(),
  );
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  return {
    sponsor: String(r.sponsor),
    campaignId: String(r.campaign_id),
    ratioBps: Number(r.ratio_bps),
    cap: BigInt(r.cap as bigint | number | string),
    deposited: BigInt(r.deposited as bigint | number | string),
    remaining: BigInt(r.remaining as bigint | number | string),
    matched: BigInt(r.matched as bigint | number | string),
  };
}

/** Reads the donor's recorded contribution, which is what the contract refunds against. */
export function contributionOf(campaignId: string, donor: string): Promise<bigint | null> {
  return readBigInt(config.contractId, 'contribution_of', [
    nativeToScVal(BigInt(campaignId), { type: 'u64' }),
    new Address(donor).toScVal(),
  ]);
}

export type EffectiveStatus = 'active' | 'completed' | 'cancelled' | 'expired';

/**
 * Reads the contract's authoritative `effective_status` for a campaign.
 * Returns null when the contract cannot be reached so the caller can fall back
 * to the API-supplied status.
 */
export async function getEffectiveStatus(
  campaignId: string | bigint,
): Promise<EffectiveStatus | null> {
  const raw = await simulateRead(
    config.contractId,
    'effective_status',
    nativeToScVal(BigInt(campaignId), { type: 'u64' }),
  );
  if (raw === null || raw === undefined) return null;
  const tag = enumTag(raw).toLowerCase();
  if (tag === 'active' || tag === 'completed' || tag === 'cancelled' || tag === 'expired') {
    return tag as EffectiveStatus;
  }
  return null;
}

/**
 * Reads the exact amount still needed to reach the campaign goal straight from
 * the contract. Returns null when the contract cannot be reached.
 */
export async function getRemainingToGoal(campaignId: string | bigint): Promise<bigint | null> {
  const raw = await simulateRead(
    config.contractId,
    'remaining_to_goal',
    nativeToScVal(BigInt(campaignId), { type: 'u64' }),
  );
  if (raw === null || raw === undefined) return null;
  try {
    const v = BigInt(raw as bigint | number | string);
    return v >= 0n ? v : null;
  } catch {
    return null;
  }
}

/**
 * Reads the index of the next milestone to be released from the contract.
 * Returns null when the contract cannot be reached or no next milestone exists.
 */
export async function getNextMilestone(campaignId: string | bigint): Promise<number | null> {
  const raw = await simulateRead(
    config.contractId,
    'next_milestone',
    nativeToScVal(BigInt(campaignId), { type: 'u64' }),
  );
  if (raw === null || raw === undefined) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

/**
 * Reads the admin address straight from the Aidline contract using a read-only simulation call.
 * Returns null when the contract is not configured, does not respond, or has no admin.
 */
export async function contractAdmin(): Promise<string | null> {
  if (!config.contractId) return null;
  try {
    const server = new rpc.Server(config.rpcUrl, { allowHttp: config.rpcUrl.startsWith('http:') });
    const tx = new TransactionBuilder(new Account(contract.NULL_ACCOUNT, '0'), {
      fee: BASE_FEE,
      networkPassphrase: config.networkPassphrase,
    })
      .addOperation(new Contract(config.contractId).call('admin'))
      .setTimeout(30)
      .build();
    const sim = await server.simulateTransaction(tx);
    if (rpc.Api.isSimulationError(sim) || !sim.result) return null;
    const admin = scValToNative(sim.result.retval);
    return typeof admin === 'string' ? admin : null;
  } catch {
    return null;
  }
}

/**
 * Resolves the admin address by querying the contract first, falling back to NEXT_PUBLIC_ADMIN_ADDRESS.
 * Returns null if neither is available.
 */
export async function getAdminAddress(
  readContractAdmin: () => Promise<string | null> = contractAdmin,
): Promise<string | null> {
  const onChain = await readContractAdmin().catch(() => null);
  if (onChain) return onChain;
  return config.adminAddress.trim() || null;
}
