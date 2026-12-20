import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import type { CampaignDetail } from '@/lib/api';
import { config } from '@/lib/config';
import type { SponsorPoolData } from '@/lib/stellar/balance';

import { SponsorPoolPanel } from './SponsorPoolPanel';

const ADDRESS = 'GVERIFIER1234567890ABCDEF1234567890ABCDEF1234567890A';
const SPONSOR = 'GSPONSOR1234567890ABCDEF1234567890ABCDEF1234567890ABCD';
const UNIT = 10n ** BigInt(config.tokenDecimals);

const activeCampaign: CampaignDetail = {
  id: 'storybook-sponsor',
  kind: 'emergency',
  status: 'active',
  creator: ADDRESS,
  beneficiary: ADDRESS,
  verifier: ADDRESS,
  goal: String(1000n * UNIT),
  raised: String(200n * UNIT),
  released: '0',
  milestones: [],
  milestonesReleased: 0,
  deadline: '2027-01-01T00:00:00Z',
  metadataUri: '',
  createdAt: '2026-12-01T00:00:00Z',
  donorCount: 3,
  metadata: null,
};

const activePool: SponsorPoolData = {
  sponsor: SPONSOR,
  campaignId: activeCampaign.id,
  ratioBps: 5000,
  cap: 500n * UNIT,
  deposited: 500n * UNIT,
  remaining: 320n * UNIT,
  matched: 180n * UNIT,
};

const ownPool: SponsorPoolData = { ...activePool, sponsor: ADDRESS };

const meta: Meta<typeof SponsorPoolPanel> = {
  title: 'Campaign/SponsorPoolPanel',
  component: SponsorPoolPanel,
  args: { campaign: activeCampaign, initialPool: null },
  parameters: {
    docs: {
      description: {
        component:
          'Offline wallet, API and contract fixtures. Use the Theme toolbar to view every state in light or dark mode.',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

/** No pool yet: a connected wallet can start one. */
export const NoPool: Story = {};

/** Another wallet holds an active pool; the connected wallet can add a new one. */
export const ActivePool: Story = {
  args: { initialPool: activePool },
  parameters: { sponsorPool: activePool },
};

/** The connected wallet is the sponsor of an active pool. */
export const SponsorView: Story = {
  args: { initialPool: ownPool },
  parameters: { sponsorPool: ownPool },
};

/** The campaign has ended, so the sponsor can return unused funds. */
export const ReturnablePool: Story = {
  args: {
    campaign: { ...activeCampaign, status: 'expired' },
    initialPool: ownPool,
  },
  parameters: { sponsorPool: ownPool },
};
