'use client';

import { useEffect, useState } from 'react';

import {
  clearCampaignDraft,
  isCampaignDraftEmpty,
  readCampaignDraft,
  saveCampaignDraft,
  type CampaignDraft,
} from '@/lib/campaignDraft';

export type DraftStatus = 'idle' | 'saved' | 'unavailable' | 'restored';

export function useCampaignDraft(fields: CampaignDraft) {
  const [draftReady, setDraftReady] = useState(false);
  const [draftToRestore, setDraftToRestore] = useState<CampaignDraft | null>(null);
  const [draftStatus, setDraftStatus] = useState<DraftStatus>('idle');
  const {
    kind,
    title,
    summary,
    description,
    location,
    category,
    organizer,
    imageUrl,
    beneficiaryInput,
    verifier,
    deadline,
    milestones,
    milestoneDueDates,
    stretchMilestones,
    additionalBeneficiaries,
    beneficiaryShare,
  } = fields;

  useEffect(() => {
    setDraftToRestore(readCampaignDraft());
    setDraftReady(true);
  }, []);

  useEffect(() => {
    if (!draftReady || draftToRestore) return;
    const draft: CampaignDraft = {
      kind,
      title,
      summary,
      description,
      location,
      category,
      organizer,
      imageUrl,
      beneficiaryInput,
      verifier,
      deadline,
      milestones,
      milestoneDueDates,
      stretchMilestones,
      additionalBeneficiaries,
      beneficiaryShare,
    };
    if (isCampaignDraftEmpty(draft)) {
      clearCampaignDraft();
      // Reset the status after this render, as the effect lint rules require.
      const resetTimer = window.setTimeout(() => setDraftStatus('idle'), 0);
      return () => window.clearTimeout(resetTimer);
    }
    const timer = window.setTimeout(() => {
      setDraftStatus(saveCampaignDraft(draft) ? 'saved' : 'unavailable');
    }, 500);
    return () => window.clearTimeout(timer);
  }, [
    draftReady,
    draftToRestore,
    kind,
    title,
    summary,
    description,
    location,
    category,
    organizer,
    imageUrl,
    beneficiaryInput,
    verifier,
    deadline,
    milestones,
    milestoneDueDates,
    stretchMilestones,
    additionalBeneficiaries,
    beneficiaryShare,
  ]);

  return { draftToRestore, setDraftToRestore, draftStatus, setDraftStatus };
}
