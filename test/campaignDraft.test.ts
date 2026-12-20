import { describe, expect, it } from 'vitest';

import { isCampaignDraftEmpty, parseCampaignDraft, type CampaignDraft } from '@/lib/campaignDraft';

const emptyDraft: CampaignDraft = {
  kind: 'emergency',
  title: '',
  summary: '',
  description: '',
  location: '',
  category: '',
  organizer: '',
  imageUrl: '',
  beneficiaryInput: null,
  verifier: '',
  deadline: '2026-12-25',
  milestones: ['', ''],
  milestoneDueDates: ['', ''],
  stretchMilestones: [],
  additionalBeneficiaries: [],
  beneficiaryShare: '100',
};

describe('campaign drafts', () => {
  it('recognises the untouched form and avoids saving it', () => {
    expect(isCampaignDraftEmpty(emptyDraft)).toBe(true);
  });

  it('recognises when the story or milestones have content', () => {
    expect(isCampaignDraftEmpty({ ...emptyDraft, title: 'Clean water' })).toBe(false);
    expect(isCampaignDraftEmpty({ ...emptyDraft, milestones: ['50', ''] })).toBe(false);
  });

  it('round trips a valid local draft', () => {
    const draft = { ...emptyDraft, title: 'Flood relief', verifier: 'GABC' };
    expect(parseCampaignDraft(JSON.stringify(draft))).toEqual(draft);
  });

  it('migrates older drafts that predate newer form fields', () => {
    const older: Partial<CampaignDraft> = { ...emptyDraft };
    delete older.category;
    delete older.stretchMilestones;
    delete older.additionalBeneficiaries;
    delete older.beneficiaryShare;
    expect(parseCampaignDraft(JSON.stringify({ ...older, title: 'Flood relief' }))).toMatchObject({
      title: 'Flood relief',
      category: '',
      stretchMilestones: [],
      additionalBeneficiaries: [],
      beneficiaryShare: '100',
    });
  });

  it('rejects malformed or incompatible draft data', () => {
    expect(parseCampaignDraft(null)).toBeNull();
    expect(parseCampaignDraft('{bad')).toBeNull();
    expect(parseCampaignDraft(JSON.stringify({ ...emptyDraft, milestones: [1] }))).toBeNull();
  });
});
