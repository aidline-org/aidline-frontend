import type { Campaign, CampaignKind } from './api';
import { parseAmount } from './format';
import { formatFileSize, PROOF_UPLOAD_LIMITS } from './proofUpload';

export const COVER_ACCEPT = 'image/jpeg,image/png,image/webp';
export const COVER_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const COVER_MAX_BYTES = PROOF_UPLOAD_LIMITS.maxFileSizeBytes;

export function coverFileError(file: File): string | null {
  if (!COVER_TYPES.includes(file.type)) return 'Use a JPEG, PNG or WebP image.';
  if (file.size === 0) return 'That file is empty.';
  if (file.size > COVER_MAX_BYTES) {
    return `Images must be ${formatFileSize(COVER_MAX_BYTES)} or smaller.`;
  }
  return null;
}

export function milestoneGoal(amounts: (bigint | null)[]): bigint | null {
  return amounts.every((a) => a !== null && a > 0n)
    ? amounts.reduce<bigint>((sum, a) => sum + (a ?? 0n), 0n)
    : null;
}

export function campaignMetadata({
  title,
  summary,
  description,
  location,
  category,
  organizer,
  imageUrl,
}: {
  title: string;
  summary: string;
  description: string;
  location: string;
  category: string;
  organizer: string;
  imageUrl: string;
}) {
  return {
    title: title.trim(),
    summary: summary.trim(),
    description: description.trim(),
    location: location.trim(),
    category: category || undefined,
    organizer: organizer.trim() || undefined,
    imageUrl: imageUrl.trim() || undefined,
  };
}

export function coverCampaign({
  kind,
  location,
  coverImageUrl,
}: {
  kind: CampaignKind;
  location: string;
  coverImageUrl: string | null;
}): Pick<Campaign, 'kind' | 'metadata'> {
  return {
    kind,
    metadata: {
      title: '',
      summary: '',
      location: location.trim() || 'Location pending',
      organizer: null,
      category: null,
      imageUrl: coverImageUrl || null,
    },
  };
}

export function isSelfVerification(
  verifier: string,
  beneficiary: string,
  address: string | null | undefined,
): boolean {
  const verifierAddress = verifier.trim().toLowerCase();
  return (
    verifierAddress.length > 0 &&
    (verifierAddress === beneficiary.trim().toLowerCase() ||
      verifierAddress === (address ?? '').trim().toLowerCase())
  );
}

export function collectCampaignErrors({
  title,
  summary,
  description,
  location,
  beneficiary,
  verifier,
  deadline,
  amounts,
  milestoneDueDates,
  coverFile,
  minDate,
  beneficiaries = [],
  stretchAmounts = [],
}: {
  title: string;
  summary: string;
  description: string;
  location: string;
  beneficiary: string;
  verifier: string;
  deadline: string;
  amounts: (bigint | null)[];
  milestoneDueDates: string[];
  coverFile: File | null;
  minDate: string;
  beneficiaries?: { address: string; share: string }[];
  stretchAmounts?: (bigint | null)[];
}): Record<string, string> {
  const e: Record<string, string> = {};
  if (title.trim().length < 5) e.title = 'Use at least 5 characters.';
  if (summary.trim().length < 10) e.summary = 'Use at least 10 characters.';
  if (description.trim().length < 20)
    e.description = 'Tell donors a little more, at least 20 characters.';
  if (location.trim().length < 2) e.location = 'Where is the work happening?';
  const fileError = coverFile ? coverFileError(coverFile) : null;
  if (fileError) e.cover = fileError;
  if (!/^G[A-Z2-7]{55}$/.test(beneficiary.trim()))
    e.beneficiary = 'Enter a Stellar address starting with G.';
  if (!verifier) e.verifier = 'Choose a verifier.';
  amounts.forEach((a, i) => {
    if (a === null || a <= 0n) e[`m${i}`] = 'Enter an amount greater than zero.';
  });
  stretchAmounts.forEach((a, i) => {
    if (a === null || a <= 0n) e[`stretch-${i}`] = 'Enter an amount greater than zero.';
  });
  if (amounts.length + stretchAmounts.length > 20) {
    e.stretchMilestones = 'Campaigns can have at most 20 milestones in total.';
  }
  if (beneficiaries.length > 10) e.beneficiaries = 'Campaigns can have at most 10 beneficiaries.';
  const seenAddresses = new Set<string>();
  let totalBps = 0;
  beneficiaries.forEach(({ address, share }, i) => {
    const addressKey = i === 0 ? 'beneficiary' : `beneficiary-${i}`;
    const shareKey = `beneficiary-share-${i}`;
    const normalizedAddress = address.trim().toLowerCase();
    if (!/^G[A-Z2-7]{55}$/.test(address.trim())) {
      e[addressKey] = 'Enter a Stellar address starting with G.';
    } else if (seenAddresses.has(normalizedAddress)) {
      e[addressKey] = 'Each beneficiary must use a different wallet.';
    }
    if (normalizedAddress) seenAddresses.add(normalizedAddress);

    if (beneficiaries.length > 1) {
      if (!/^\d+(?:\.\d{1,2})?$/.test(share.trim())) {
        e[shareKey] = 'Enter a share with up to two decimal places.';
      } else {
        const bps = Math.round(Number(share) * 100);
        if (bps <= 0 || bps > 10_000) {
          e[shareKey] = 'Share must be greater than 0% and no more than 100%.';
        } else {
          totalBps += bps;
        }
      }
    }
    if (verifier && normalizedAddress === verifier.trim().toLowerCase()) {
      e.verifier = 'The verifier cannot also be a beneficiary.';
    }
  });
  if (beneficiaries.length > 1 && totalBps !== 10_000) {
    e['beneficiary-share-0'] = 'Beneficiary shares must add up to 100%.';
  }
  const hasAnyDueDate = milestoneDueDates.some((d) => d.trim() !== '');
  if (hasAnyDueDate) {
    let prevDue = '';
    milestoneDueDates.forEach((d, i) => {
      if (!d) {
        e[`md${i}`] = 'Set a due date for every milestone, or leave all blank.';
        return;
      }
      if (d < minDate) {
        e[`md${i}`] = 'Pick a date in the future.';
      } else if (prevDue && d <= prevDue) {
        e[`md${i}`] = 'Due date must be after the previous milestone.';
      } else if (deadline && d > deadline) {
        e[`md${i}`] = 'Due date must be on or before the campaign deadline.';
      }
      prevDue = d;
    });
  }
  if (!deadline || deadline < minDate) e.deadline = 'Pick a date in the future.';
  return e;
}

export function parsedMilestones(milestones: string[]): (bigint | null)[] {
  return milestones.map((m) => parseAmount(m));
}
