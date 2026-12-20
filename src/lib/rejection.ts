import type { Milestone } from './api';

/**
 * The contract's `RejectionReason` codes (aidline-contracts `types.rs`).
 * `reject_milestone` rejects any other code with `InvalidRejectionReason`.
 */
export const REJECTION_REASONS = [
  {
    code: 1,
    key: 'incompleteWork',
    label: 'Work is incomplete or outside the milestone scope',
    description: 'Deliverables are missing or do not match the milestone.',
  },
  {
    code: 2,
    key: 'fraudDetected',
    label: 'Fraud or falsified evidence',
    description: 'This also cancels the campaign so donors can claim refunds.',
  },
  {
    code: 3,
    key: 'insufficientProof',
    label: 'Not enough proof to verify the milestone',
    description: 'The evidence provided cannot confirm the milestone is complete.',
  },
  {
    code: 4,
    key: 'budgetExceeded',
    label: 'Spending is over the milestone budget',
    description: 'Reported spending is above the milestone budget or allocation.',
  },
] as const;

export type RejectionReasonCode = (typeof REJECTION_REASONS)[number]['code'];

/** Longest details URI the contract accepts (`MAX_URI_LENGTH`). */
export const MAX_REJECTION_DETAILS_URI_LENGTH = 256;

export function isRejectionReasonCode(value: number): value is RejectionReasonCode {
  return REJECTION_REASONS.some((reason) => reason.code === value);
}

/** Plain words for a reason code, or `null` when the code is not a contract code. */
export function rejectionReasonLabel(code: number | null | undefined): string | null {
  if (code == null) return null;
  return REJECTION_REASONS.find((reason) => reason.code === code)?.label ?? null;
}

/** One line that explains what a reason code means. */
export function rejectionReasonDescription(code: number | null | undefined): string | null {
  if (code == null) return null;
  return REJECTION_REASONS.find((reason) => reason.code === code)?.description ?? null;
}

/**
 * Form for the optional details note, posted to the same `/proofs` endpoint as
 * a proof. Returns `null` when the note is empty: the contract accepts an empty
 * details URI.
 */
export function rejectionDetailsForm(
  campaignId: string,
  milestoneIndex: number,
  note: string,
): FormData | null {
  const trimmed = note.trim();
  if (trimmed === '') return null;
  const form = new FormData();
  form.set('campaignId', campaignId);
  form.set('milestoneIndex', String(milestoneIndex));
  form.set('note', trimmed);
  return form;
}

/** True when the API reports a rejection for `milestone`. */
export function isMilestoneRejected(milestone: Milestone | undefined): boolean {
  return Boolean(milestone?.rejected || milestone?.rejection);
}

/** Plain-words reason to show for a rejected milestone, or `null` when it was not rejected. */
export function milestoneRejectionLabel(milestone: Milestone | undefined): string | null {
  if (!isMilestoneRejected(milestone)) return null;
  return rejectionReasonLabel(milestone?.rejection?.reason) ?? 'Rejected by the verifier';
}
