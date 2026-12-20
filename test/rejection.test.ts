import { Account, rpc, scValToNative, xdr } from '@stellar/stellar-sdk';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/config', () => ({
  config: {
    rpcUrl: 'https://rpc.example',
    networkPassphrase: 'Test SDF Network ; September 2015',
    contractId: 'CAAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQC526',
    tokenId: 'CABAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAFNSZ',
    tokenDecimals: 7,
    tokenSymbol: 'XLM',
  },
}));

import type { Milestone } from '@/lib/api';
import {
  isMilestoneRejected,
  isRejectionReasonCode,
  MAX_REJECTION_DETAILS_URI_LENGTH,
  milestoneRejectionLabel,
  REJECTION_REASONS,
  rejectionDetailsForm,
  rejectionReasonDescription,
  rejectionReasonLabel,
  type RejectionReasonCode,
} from '@/lib/rejection';
import { aidline, type Signer } from '@/lib/stellar/tx';

const account = 'GDWUSKGGFDI4FRXK5EBTRECZSVQSSWJHHJOGH6JWG3AUMFFMQ435DIAG';

const milestone = (patch: Partial<Milestone> = {}): Milestone => ({
  index: 1,
  amount: '300000000',
  released: false,
  releasedAt: null,
  txHash: null,
  proofUri: null,
  proof: null,
  ...patch,
});

describe('REJECTION_REASONS', () => {
  it('matches the contract RejectionReason codes', () => {
    expect(REJECTION_REASONS.map((reason) => [reason.code, reason.key])).toEqual([
      [1, 'incompleteWork'],
      [2, 'fraudDetected'],
      [3, 'insufficientProof'],
      [4, 'budgetExceeded'],
    ]);
  });

  it('names each code in plain words and explains it', () => {
    for (const reason of REJECTION_REASONS) {
      expect(rejectionReasonLabel(reason.code)).toBe(reason.label);
      expect(rejectionReasonDescription(reason.code)).toBe(reason.description);
      expect(isRejectionReasonCode(reason.code)).toBe(true);
    }
  });

  it('does not accept codes outside 1 to 4', () => {
    expect(isRejectionReasonCode(0)).toBe(false);
    expect(isRejectionReasonCode(5)).toBe(false);
    expect(rejectionReasonLabel(9)).toBeNull();
  });

  it('keeps the details URI inside the contract limit', () => {
    expect(MAX_REJECTION_DETAILS_URI_LENGTH).toBe(256);
  });
});

describe('rejectionDetailsForm', () => {
  it('is null when the verifier leaves the note empty', () => {
    expect(rejectionDetailsForm('7', 1, '')).toBeNull();
    expect(rejectionDetailsForm('7', 1, '   ')).toBeNull();
  });

  it('posts the note with its campaign and milestone, like a proof upload', () => {
    const form = rejectionDetailsForm('7', 1, '  Receipts are missing.  ');
    expect(form?.get('campaignId')).toBe('7');
    expect(form?.get('milestoneIndex')).toBe('1');
    expect(form?.get('note')).toBe('Receipts are missing.');
  });
});

describe('milestoneRejectionLabel', () => {
  it('is null when the milestone was not rejected', () => {
    expect(isMilestoneRejected(milestone())).toBe(false);
    expect(milestoneRejectionLabel(milestone())).toBeNull();
    expect(milestoneRejectionLabel(undefined)).toBeNull();
  });

  it('shows the contract reason in plain words', () => {
    const rejected = milestone({
      rejected: true,
      rejection: { reason: 3, detailsUri: 'https://api.aidline.org/proofs/9' },
    });
    expect(isMilestoneRejected(rejected)).toBe(true);
    expect(milestoneRejectionLabel(rejected)).toBe('Not enough proof to verify the milestone');
  });

  it('falls back to a plain label for a code the app does not know', () => {
    const rejected = milestone({ rejected: true, rejection: { reason: 99, detailsUri: null } });
    expect(milestoneRejectionLabel(rejected)).toBe('Rejected by the verifier');
  });

  it('still shows a rejection the API reports without details', () => {
    expect(milestoneRejectionLabel(milestone({ rejected: true }))).toBe('Rejected by the verifier');
  });
});

const success = () =>
  ({
    status: rpc.Api.GetTransactionStatus.SUCCESS,
    returnValue: undefined,
  }) as never;

interface BuiltTx {
  operations: {
    func: {
      invokeContract: {
        functionName: { toString(): string };
        args: xdr.ScVal[];
      };
    };
  }[];
}

let prepareTransaction: ReturnType<typeof vi.spyOn>;

const sign: Signer = vi.fn(async (txXdr: string) => txXdr);

beforeEach(() => {
  vi.spyOn(globalThis, 'setTimeout').mockImplementation(((fn: () => void) => {
    fn();
    return 0 as unknown as ReturnType<typeof setTimeout>;
  }) as typeof setTimeout);
  vi.spyOn(rpc.Server.prototype, 'getAccount').mockResolvedValue(
    new Account(account, '1') as never,
  );
  prepareTransaction = vi
    .spyOn(rpc.Server.prototype, 'prepareTransaction')
    .mockImplementation(
      async (tx: { toXDR(): string }) => ({ fee: '100', toXDR: () => tx.toXDR() }) as never,
    );
  vi.spyOn(rpc.Server.prototype, 'sendTransaction').mockResolvedValue({
    status: 'SUCCESS',
    hash: 'abc123',
  } as never);
  vi.spyOn(rpc.Server.prototype, 'getTransaction').mockResolvedValue(success());
});

afterEach(() => {
  vi.restoreAllMocks();
});

function lastCall() {
  const call = prepareTransaction.mock.calls.at(-1) as unknown as [BuiltTx] | undefined;
  if (!call) throw new Error('prepareTransaction was not called');
  const operation = call[0].operations[0]!.func.invokeContract;
  return {
    method: operation.functionName.toString(),
    args: operation.args.map((arg) => scValToNative(arg)),
  };
}

describe('aidline.rejectMilestone', () => {
  it('sends the campaign id, reason code and details URI', async () => {
    const reason: RejectionReasonCode = 2;
    await aidline.rejectMilestone(account, '7', reason, 'https://api.aidline.org/proofs/9', sign);
    expect(lastCall()).toEqual({
      method: 'reject_milestone',
      args: [7n, 2, 'https://api.aidline.org/proofs/9'],
    });
  });

  it('sends an empty details URI when the verifier gives no note', async () => {
    await aidline.rejectMilestone(account, '7', 1, '', sign);
    expect(lastCall()).toEqual({ method: 'reject_milestone', args: [7n, 1, ''] });
  });

  it('sends every contract reason code as a u32', async () => {
    for (const option of REJECTION_REASONS) {
      await aidline.rejectMilestone(account, '7', option.code, '', sign);
      expect(lastCall()).toEqual({ method: 'reject_milestone', args: [7n, option.code, ''] });
    }
  });
});
