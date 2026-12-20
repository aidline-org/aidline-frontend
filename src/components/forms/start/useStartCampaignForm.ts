'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { useWallet } from '@/components/wallet/WalletProvider';
import type { CachedUpload, CampaignKind, Verifier } from '@/lib/api';
import { clearCampaignDraft } from '@/lib/campaignDraft';
import { config } from '@/lib/config';
import { defaultDeadline, minimumDeadline } from '@/lib/deadline';
import { isTokenAllowed } from '@/lib/stellar/balance';
import { campaignMetadata, milestoneGoal, parsedMilestones } from '@/lib/startCampaignForm';
import { useTx } from '@/lib/useTx';

import type { StoryField } from './StoryFieldset';
import { submitCampaign } from './submitCampaign';
import { useCampaignDraft } from './useCampaignDraft';
import { useCoverUpload } from './useCoverUpload';

export function useStartCampaignForm({
  verifiers,
  categories = [],
  initialValues,
}: {
  verifiers: Verifier[];
  categories?: string[];
  initialValues?: { kind?: CampaignKind; title?: string; location?: string };
}) {
  const router = useRouter();
  const { address, state: wallet, connect, sign } = useWallet();
  const { state, run, busy } = useTx();

  const [kind, setKind] = useState<CampaignKind>(initialValues?.kind ?? 'emergency');
  const [title, setTitle] = useState(initialValues?.title ?? '');
  const [summary, setSummary] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState(initialValues?.location ?? '');
  const [category, setCategory] = useState('');
  const [organizer, setOrganizer] = useState('');
  const [preview, setPreview] = useState(false);
  // null until edited, so it follows the connected wallet by default.
  const [beneficiaryInput, setBeneficiary] = useState<string | null>(null);
  const [beneficiaryShare, setBeneficiaryShare] = useState('100');
  const [additionalBeneficiaries, setAdditionalBeneficiaries] = useState<
    { address: string; share: string }[]
  >([]);
  const [verifier, setVerifier] = useState(verifiers[0]?.address ?? '');
  const [minDate] = useState(() => minimumDeadline());
  const [deadline, setDeadline] = useState(() => defaultDeadline());
  const [milestones, setMilestones] = useState(['', '']);
  const [milestoneDueDates, setMilestoneDueDates] = useState(['', '']);
  const [stretchMilestones, setStretchMilestones] = useState<string[]>([]);
  const [selectedToken, setSelectedToken] = useState(config.tokenId);
  const [allowedTokens, setAllowedTokens] = useState<string[]>(
    config.tokenId ? [config.tokenId] : [],
  );

  useEffect(() => {
    let cancelled = false;
    const known = (() => {
      if (typeof window === 'undefined') return [] as string[];
      try {
        const raw = window.localStorage.getItem('aidline.allowed-tokens');
        const parsed = raw ? (JSON.parse(raw) as unknown) : [];
        return Array.isArray(parsed)
          ? parsed.filter((v): v is string => typeof v === 'string')
          : [];
      } catch {
        return [] as string[];
      }
    })();
    const candidates = Array.from(new Set([config.tokenId, ...known].filter(Boolean)));
    void Promise.all(candidates.map(async (t) => ({ t, allowed: await isTokenAllowed(t) }))).then(
      (rows) => {
        if (cancelled) return;
        const allowed = rows.filter((r) => r.allowed === true).map((r) => r.t);
        const next = allowed.length > 0 ? allowed : config.tokenId ? [config.tokenId] : [];
        setAllowedTokens(next);
        setSelectedToken((current) => (next.includes(current) ? current : (next[0] ?? '')));
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const uploadedMetadata = useRef<CachedUpload<string, null> | null>(null);

  const clearMetadata = () => {
    uploadedMetadata.current = null;
  };

  const cover = useCoverUpload({ setErrors, clearMetadata });
  const { draftToRestore, setDraftToRestore, draftStatus, setDraftStatus } = useCampaignDraft({
    kind,
    title,
    summary,
    description,
    location,
    category,
    organizer,
    imageUrl: cover.imageUrl,
    beneficiaryInput,
    verifier,
    deadline,
    milestones,
    milestoneDueDates,
    stretchMilestones,
    additionalBeneficiaries,
    beneficiaryShare,
  });

  const beneficiary = beneficiaryInput ?? address ?? '';
  const metadata = campaignMetadata({
    title,
    summary,
    description,
    location,
    category,
    organizer,
    imageUrl: cover.imageUrl,
  });
  const metadataKey = JSON.stringify(metadata);
  const amounts = parsedMilestones(milestones);
  const stretchAmounts = parsedMilestones(stretchMilestones);
  const goal = milestoneGoal([...amounts, ...stretchAmounts]);

  const restoreDraft = () => {
    if (!draftToRestore) return;
    const draft = draftToRestore;
    setKind(draft.kind);
    setTitle(draft.title);
    setSummary(draft.summary);
    setDescription(draft.description);
    setLocation(draft.location);
    setCategory(categories.includes(draft.category) ? draft.category : '');
    setOrganizer(draft.organizer);
    cover.setImageUrl(draft.imageUrl);
    setBeneficiary(draft.beneficiaryInput);
    setVerifier(
      verifiers.some((item) => item.address === draft.verifier)
        ? draft.verifier
        : (verifiers[0]?.address ?? ''),
    );
    setDeadline(draft.deadline);
    setMilestones(draft.milestones);
    setMilestoneDueDates(draft.milestoneDueDates);
    setStretchMilestones(draft.stretchMilestones);
    setAdditionalBeneficiaries(draft.additionalBeneficiaries);
    setBeneficiaryShare(draft.beneficiaryShare);
    clearMetadata();
    setDraftToRestore(null);
    setDraftStatus('restored');
    setAnnouncement('Campaign draft restored.');
  };

  const discardDraft = () => {
    clearCampaignDraft();
    setDraftToRestore(null);
    setDraftStatus('idle');
    setAnnouncement('Saved campaign draft discarded.');
  };

  const changeStoryField = (field: StoryField, value: string) => {
    if (field === 'title') setTitle(value);
    else if (field === 'summary') setSummary(value);
    else if (field === 'location') setLocation(value);
    else if (field === 'category') setCategory(value);
    else if (field === 'organizer') setOrganizer(value);
    else setDescription(value);
    clearMetadata();
  };

  const changeMilestone = (index: number, value: string) =>
    setMilestones((ms) => ms.map((x, j) => (j === index ? value : x)));
  const changeDueDate = (index: number, value: string) =>
    setMilestoneDueDates((ds) => ds.map((x, j) => (j === index ? value : x)));
  const removeMilestone = (index: number) => {
    setMilestones((ms) => ms.filter((_, j) => j !== index));
    setMilestoneDueDates((ds) => ds.filter((_, j) => j !== index));
  };
  const addMilestone = () => {
    if (milestones.length + stretchMilestones.length < 20) {
      setMilestones((ms) => [...ms, '']);
      setMilestoneDueDates((ds) => [...ds, '']);
    }
  };
  const changeStretchMilestone = (index: number, value: string) =>
    setStretchMilestones((ms) => ms.map((x, j) => (j === index ? value : x)));
  const addStretchMilestone = () => {
    if (milestones.length + stretchMilestones.length < 20) {
      setStretchMilestones((ms) => [...ms, '']);
    }
  };
  const removeStretchMilestone = (index: number) =>
    setStretchMilestones((ms) => ms.filter((_, j) => j !== index));
  const changeAdditionalBeneficiary = (index: number, field: 'address' | 'share', value: string) =>
    setAdditionalBeneficiaries((items) =>
      items.map((item, j) => (j === index ? { ...item, [field]: value } : item)),
    );
  const addBeneficiary = () => {
    if (additionalBeneficiaries.length < 9) {
      setAdditionalBeneficiaries((items) => [...items, { address: '', share: '' }]);
    }
  };
  const removeBeneficiary = (index: number) =>
    setAdditionalBeneficiaries((items) => items.filter((_, j) => j !== index));

  const submit = () =>
    submitCampaign({
      address,
      uploading: cover.uploading,
      title,
      summary,
      description,
      location,
      beneficiary,
      beneficiaries: [
        { address: beneficiary, share: beneficiaryShare },
        ...additionalBeneficiaries,
      ],
      verifier,
      kind,
      token: selectedToken,
      deadline,
      amounts,
      stretchAmounts,
      milestoneDueDates,
      coverFile: cover.coverFile,
      minDate,
      metadata,
      metadataKey,
      uploadedMetadata,
      startRateLimit: cover.startRateLimit,
      setErrors,
      setFormError,
      setAnnouncement,
      run,
      sign,
      router,
    });

  return {
    address,
    wallet,
    connect,
    txState: state,
    busy,
    kind,
    setKind,
    title,
    summary,
    description,
    location,
    category,
    organizer,
    preview,
    setPreview,
    beneficiary,
    setBeneficiary,
    beneficiaryShare,
    setBeneficiaryShare,
    additionalBeneficiaries,
    changeAdditionalBeneficiary,
    addBeneficiary,
    removeBeneficiary,
    verifier,
    setVerifier,
    minDate,
    deadline,
    setDeadline,
    milestones,
    milestoneDueDates,
    stretchMilestones,
    selectedToken,
    setSelectedToken,
    allowedTokens,
    errors,
    formError,
    announcement,
    goal,
    cover,
    draftToRestore,
    draftStatus,
    restoreDraft,
    discardDraft,
    changeStoryField,
    changeMilestone,
    changeDueDate,
    removeMilestone,
    addMilestone,
    changeStretchMilestone,
    addStretchMilestone,
    removeStretchMilestone,
    submit,
  };
}
