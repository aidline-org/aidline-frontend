import { describe, expect, it } from 'vitest';

import {
  COVER_MAX_BYTES,
  collectCampaignErrors,
  coverFileError,
  isSelfVerification,
  milestoneGoal,
  parsedMilestones,
} from '@/lib/startCampaignForm';

const validBeneficiary = `G${'A'.repeat(55)}`;
const validVerifier = `G${'B'.repeat(55)}`;
const tomorrow = '2099-01-01';
const deadline = '2099-02-01';

function fileOf(type: string, bytes = 1): File {
  return new File([new Uint8Array(bytes)], 'cover', { type });
}

const validForm = {
  title: 'Clean water after floods',
  summary: 'Fresh water for affected families.',
  description: 'Delivering clean water and tanks to the families affected by flooding.',
  location: 'Les Cayes',
  beneficiary: validBeneficiary,
  verifier: validVerifier,
  deadline,
  amounts: [10n, 20n],
  milestoneDueDates: ['', ''],
  coverFile: null,
  minDate: tomorrow,
};

describe('coverFileError', () => {
  it('accepts JPEG, PNG and WebP files within the limit', () => {
    expect(coverFileError(fileOf('image/jpeg'))).toBeNull();
    expect(coverFileError(fileOf('image/png', 100))).toBeNull();
    expect(coverFileError(fileOf('image/webp', COVER_MAX_BYTES))).toBeNull();
  });

  it('rejects other types, empty files and files over the limit', () => {
    expect(coverFileError(fileOf('image/gif'))).toBe('Use a JPEG, PNG or WebP image.');
    expect(coverFileError(fileOf('image/png', 0))).toBe('That file is empty.');
    expect(coverFileError(fileOf('image/png', COVER_MAX_BYTES + 1))).toContain('or smaller.');
  });
});

describe('milestone helpers', () => {
  it('parses milestone amounts and totals them when all are positive', () => {
    const amounts = parsedMilestones(['10', '12.5']);
    expect(amounts).not.toContain(null);
    expect(milestoneGoal(amounts)).toBe(amounts[0]! + amounts[1]!);
  });

  it('has no goal when a milestone is blank or zero', () => {
    expect(milestoneGoal(parsedMilestones(['10', '']))).toBeNull();
    expect(milestoneGoal([10n, 0n])).toBeNull();
  });
});

describe('isSelfVerification', () => {
  it('warns when the verifier is the beneficiary or the connected creator', () => {
    expect(isSelfVerification(validBeneficiary, validBeneficiary, null)).toBe(true);
    expect(isSelfVerification(validVerifier, validBeneficiary, validVerifier)).toBe(true);
    expect(isSelfVerification(validVerifier.toLowerCase(), validBeneficiary, null)).toBe(false);
  });

  it('does not warn when the verifier is unrelated', () => {
    expect(isSelfVerification(validVerifier, validBeneficiary, `G${'C'.repeat(55)}`)).toBe(false);
    expect(isSelfVerification('', validBeneficiary, validBeneficiary)).toBe(false);
  });
});

describe('collectCampaignErrors', () => {
  it('accepts a complete form with no errors', () => {
    expect(collectCampaignErrors(validForm)).toEqual({});
  });

  it('reports missing story fields and invalid people', () => {
    const errors = collectCampaignErrors({
      ...validForm,
      title: 'Hi',
      summary: 'Short',
      description: 'Too short',
      location: 'X',
      beneficiary: 'not-an-address',
      verifier: '',
    });
    expect(Object.keys(errors)).toEqual([
      'title',
      'summary',
      'description',
      'location',
      'beneficiary',
      'verifier',
    ]);
  });

  it('checks cover, milestone and deadline errors', () => {
    const errors = collectCampaignErrors({
      ...validForm,
      coverFile: fileOf('image/gif'),
      amounts: [10n, null],
      deadline: '2000-01-01',
    });
    expect(errors.cover).toBe('Use a JPEG, PNG or WebP image.');
    expect(errors.m1).toBe('Enter an amount greater than zero.');
    expect(errors.deadline).toBe('Pick a date in the future.');
  });

  it('validates due dates only when at least one is set', () => {
    expect(collectCampaignErrors({ ...validForm, milestoneDueDates: ['', ''] })).toEqual({});
    expect(collectCampaignErrors({ ...validForm, milestoneDueDates: [tomorrow, ''] })).toEqual({
      md1: 'Set a due date for every milestone, or leave all blank.',
    });
    expect(
      collectCampaignErrors({ ...validForm, milestoneDueDates: [deadline, deadline] }),
    ).toEqual({
      md1: 'Due date must be after the previous milestone.',
    });
    expect(
      collectCampaignErrors({ ...validForm, milestoneDueDates: ['2099-03-01', '2099-04-01'] }),
    ).toEqual({
      md0: 'Due date must be on or before the campaign deadline.',
      md1: 'Due date must be on or before the campaign deadline.',
    });
  });

  it('requires valid, distinct beneficiary wallets with shares totaling 100%', () => {
    const secondBeneficiary = `G${'C'.repeat(55)}`;
    expect(
      collectCampaignErrors({
        ...validForm,
        beneficiaries: [
          { address: validBeneficiary, share: '65.5' },
          { address: secondBeneficiary, share: '34.5' },
        ],
      }),
    ).toEqual({});

    const errors = collectCampaignErrors({
      ...validForm,
      beneficiaries: [
        { address: validBeneficiary, share: '60' },
        { address: validBeneficiary, share: '30' },
      ],
    });
    expect(errors['beneficiary-1']).toBe('Each beneficiary must use a different wallet.');
    expect(errors['beneficiary-share-0']).toBe('Beneficiary shares must add up to 100%.');
  });

  it('validates stretch milestone amounts and the combined milestone limit', () => {
    expect(
      collectCampaignErrors({
        ...validForm,
        stretchAmounts: [null],
      })['stretch-0'],
    ).toBe('Enter an amount greater than zero.');
    expect(
      collectCampaignErrors({
        ...validForm,
        amounts: Array(20).fill(10n),
        stretchAmounts: [10n],
      }).stretchMilestones,
    ).toBe('Campaigns can have at most 20 milestones in total.');
  });
});
