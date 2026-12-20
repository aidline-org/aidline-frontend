import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, mocked } from 'storybook/test';

import { api, ApiError, type CampaignDetail } from '@/lib/api';
import { config } from '@/lib/config';

import { VerifierPanel } from './VerifierPanel';

const ADDRESS = 'GVERIFIER1234567890ABCDEF1234567890ABCDEF1234567890A';
const UNIT = 10n ** BigInt(config.tokenDecimals);

const milestone = {
  index: 0,
  amount: String(300n * UNIT),
  released: false,
  releasedAt: null,
  txHash: null,
  proofUri: null,
  proof: null,
};

const baseCampaign: CampaignDetail = {
  id: 'storybook-verify',
  kind: 'emergency',
  status: 'active',
  creator: 'GCREATOR1234567890ABCDEF1234567890ABCDEF1234567890A',
  beneficiary: 'GBENEFICIARY1234567890ABCDEF1234567890ABCDEF12345678',
  verifier: ADDRESS,
  goal: String(500n * UNIT),
  raised: String(100n * UNIT),
  released: '0',
  milestones: [milestone],
  milestonesReleased: 0,
  deadline: '2027-01-01T00:00:00Z',
  metadataUri: '',
  createdAt: '2026-12-01T00:00:00Z',
  donorCount: 2,
  metadata: null,
};

const readyCampaign: CampaignDetail = {
  ...baseCampaign,
  raised: String(600n * UNIT),
};

const meta: Meta<typeof VerifierPanel> = {
  title: 'Campaign/VerifierPanel',
  component: VerifierPanel,
  args: { campaign: baseCampaign },
  decorators: [
    (Story, context) => {
      mocked(api.uploadProof).mockRejectedValue(
        new ApiError(500, 'The proof could not be uploaded. Try again.'),
      );
      return <Story />;
    },
  ],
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

/** Escrow holds less than the next milestone, so the form is hidden. */
export const NotFunded: Story = {};

/** Escrow covers the next milestone and the verifier can publish evidence. */
export const ReadyToRelease: Story = {
  args: { campaign: readyCampaign },
};

/** A note and a valid photo enable the release action without uploading. */
export const FilesSelected: Story = {
  args: { campaign: readyCampaign },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByLabelText('What did you verify?'), 'Checked the delivery.');
    await userEvent.upload(
      canvas.getByLabelText('Photos or documents'),
      new File(['proof'], 'photo.jpg', { type: 'image/jpeg' }),
    );
    await expect(await canvas.findByText('photo.jpg')).toBeVisible();
    await expect(
      canvas.getByRole('button', { name: /^Publish evidence and release/ }),
    ).toBeEnabled();
  },
};

/** A failed proof upload shows the error and keeps the form. */
export const UploadError: Story = {
  args: { campaign: readyCampaign },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByLabelText('What did you verify?'), 'Checked the delivery.');
    await userEvent.upload(
      canvas.getByLabelText('Photos or documents'),
      new File(['proof'], 'photo.jpg', { type: 'image/jpeg' }),
    );
    await userEvent.click(canvas.getByRole('button', { name: /^Publish evidence and release/ }));
    await expect(await canvas.findByRole('alert')).toHaveTextContent(
      'The proof could not be uploaded. Try again.',
    );
  },
};
