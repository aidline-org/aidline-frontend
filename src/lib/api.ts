import { config } from './config';

export type CampaignKind = 'emergency' | 'climate';
export type CampaignStatus = 'active' | 'completed' | 'cancelled' | 'expired';
export type CampaignSort = 'newest' | 'ending_soon' | 'most_funded';

export interface CampaignMetadata {
  title: string;
  summary: string;
  location: string;
  organizer: string | null;
  category: string | null;
  imageUrl: string | null;
  description?: string;
}

export interface Campaign {
  id: string;
  kind: CampaignKind;
  status: CampaignStatus;
  creator: string;
  beneficiary: string;
  verifier: string;
  goal: string;
  raised: string;
  released: string;
  refunded?: string;
  milestones: string[];
  milestonesReleased: number;
  deadline: string;
  metadataUri: string;
  createdAt: string;
  donorCount: number;
  metadata: CampaignMetadata | null;
}

export interface ProofFile {
  name: string;
  type: string;
  url: string;
  thumbnailUrl?: string | null;
}

export interface Proof {
  id: string;
  note: string;
  files: ProofFile[];
}

/** A verifier's rejection of a milestone, with the contract reason code. */
export interface MilestoneRejection {
  /** Contract `RejectionReason` code (1 to 4). */
  reason: number;
  /** Off-chain note or document URI from the verifier, if any. */
  detailsUri: string | null;
  rejectedAt?: string | null;
  txHash?: string | null;
}

export interface Milestone {
  index: number;
  amount: string;
  dueDate?: string | null;
  released: boolean;
  releasedAt: string | null;
  txHash: string | null;
  proofUri: string | null;
  proof: Proof | null;
  fee?: string | null;
  /** Set by the API when a verifier has rejected this milestone. */
  rejected?: boolean;
  /** Reason and details of the rejection, when the API has them. */
  rejection?: MilestoneRejection | null;
}

export interface EmergencyAdvance {
  amount: string;
  releasedAt: string | null;
  txHash: string | null;
}

export interface CampaignDetail extends Omit<Campaign, 'milestones'> {
  milestones: Milestone[];
  emergencyAdvance?: EmergencyAdvance | null;
  sponsor?: string | null;
  minDonation?: string | null;
  /** Set by the API when the creator has called update_metadata at least once. */
  metadataUpdatedAt?: string | null;
  /** Original deadline before any extension; set by the API when extend_deadline was called. */
  originalDeadline?: string | null;
}

export interface Donation {
  donor: string;
  amount: string;
  txHash: string;
  createdAt: string;
}

export interface DonationReceipt {
  donor: string;
  amount: string;
  txHash: string;
  createdAt: string;
  campaignId: string;
  donation?: (Donation & { campaignId?: string }) | null;
  campaignTitle?: string | null;
  campaignStatus?: CampaignStatus;
  kind?: CampaignKind;
  raised?: string;
  released?: string;
  refunded?: string;
  beneficiary?: string;
  campaign?: CampaignDetail | null;
  [key: string]: unknown;
}

export interface Release {
  campaignId: string;
  campaignTitle: string | null;
  location: string | null;
  organizer: string | null;
  kind: CampaignKind;
  index: number;
  amount: string;
  releasedAt: string;
  txHash: string;
  verifier: string;
  verifierName: string | null;
  proofUri: string;
  proof: Proof | null;
}

export interface GdacsAlert {
  id: string;
  eventType: string;
  country: string;
  severity: string;
}

export type ActivityEventType = 'donation' | 'release' | 'refund';

export interface ActivityEvent {
  id: string;
  type: ActivityEventType;
  campaignId: string;
  campaignTitle: string | null;
  amount: string | null;
  createdAt: string;
}

export interface Stats {
  campaigns: number;
  activeCampaigns: number;
  totalDonated: string;
  totalReleased: string;
  totalRefunded: string;
  donors: number;
  verifiers: number;
  milestonesVerified: number;
}

export interface Verifier {
  address: string;
  orgName: string | null;
  website: string | null;
  country: string | null;
  description: string | null;
}

export interface VerifierApplication {
  address: string;
  orgName: string;
  website?: string | null;
  country: string;
  description: string;
  createdAt?: string;
  status?: string;
}

export interface Health {
  stale?: boolean;
  status?: string;
}

export interface AdminChange {
  address: string;
  at?: string | null;
  txHash?: string | null;
}

export interface AdminInfo {
  admins: string[];
  history?: AdminChange[];
  changes?: AdminChange[];
}

export interface WebhookDelivery {
  ok: boolean;
  status?: number | null;
  at?: string | null;
  error?: string | null;
}

export interface CampaignWebhook {
  id: string;
  url: string;
  lastDelivery?: WebhookDelivery | null;
}

/** One daily snapshot from GET /stats/history. Amounts are stroop strings. */
export interface StatsHistoryPoint {
  snapshotDate: string;
  campaigns: number;
  activeCampaigns: number;
  totalDonated: string;
  totalReleased: string;
  totalRefunded: string;
  donors: number;
  verifiers: number;
  milestonesVerified: number;
}

export interface DonorHistory {
  address: string;
  totalDonated: string;
  campaignsSupported: number;
  donations: (Donation & {
    campaignId: string;
    campaignTitle: string | null;
    kind: CampaignKind;
    goal: string;
    raised: string;
    released: string;
  })[];
  refunds: { campaignId: string; amount: string; txHash: string; createdAt: string }[];
}

export interface DonorPosition {
  given: bigint;
  refunded: bigint;
}

export function donorPosition(history: DonorHistory, campaignId: string): DonorPosition {
  const given = history.donations
    .filter((d) => d.campaignId === campaignId)
    .reduce((sum, d) => sum + BigInt(d.amount), 0n);
  const refunded = history.refunds
    .filter((r) => r.campaignId === campaignId)
    .reduce((sum, r) => sum + BigInt(r.amount), 0n);
  return { given, refunded };
}

export interface SponsorMatch {
  donor: string;
  donation: string;
  matched: string;
  txHash: string;
  createdAt: string;
}

export interface Refund {
  donor: string;
  amount: string;
  txHash: string;
  createdAt: string;
}

export interface Pledge {
  donor: string;
  amount: string;
  createdAt: string;
}

export interface CachedUpload<K, I> {
  key: K;
  input: I;
  uri: string;
}

export function reuseUpload<K, I>(
  cached: CachedUpload<K, I> | null,
  key: K,
  input: I,
): string | null {
  if (!cached || cached.key !== key || cached.input !== input) return null;
  return cached.uri;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public issues: { path: string; message: string }[] = [],
    public requestId?: string,
    public retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function parseRetryAfter(header: string | null | undefined): number | null {
  if (!header) return null;
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.ceil(seconds);
  const date = Date.parse(header);
  if (!Number.isNaN(date)) return Math.max(0, Math.ceil((date - Date.now()) / 1000));
  return null;
}

export function rateLimitWaitMessage(seconds: number): string {
  return `Too many requests. Try again in ${seconds} second${seconds === 1 ? '' : 's'}.`;
}

/**
 * Reads give up after this long so a slow or sleeping API cannot hold a page open; the page
 * renders its "unavailable" state instead. Writes have no limit because proof uploads can be large.
 */
export const READ_TIMEOUT_MS = 8000;

export const MAX_RETRY_AFTER_MS = 3000;

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const read = !init?.method || init.method === 'GET';
  const attempt = async () => {
    const res = await fetch(`${config.apiUrl}${path}`, {
      // #139: Public reads are revalidated every 30 seconds. Pages change slowly,
      // and router.refresh() after a transaction bypasses the cache for fresh data.
      next: { revalidate: 30 },
      ...(read && { signal: AbortSignal.timeout(READ_TIMEOUT_MS) }),
      ...init,
    });
    const body = await res.json().catch(() => null);
    return { res, body };
  };
  let { res, body } = await attempt();
  if (read && res.status === 503) {
    const retryAfter = parseRetryAfter(res.headers?.get?.('Retry-After'));
    const delayMs = Math.min((retryAfter ?? 1) * 1000, MAX_RETRY_AFTER_MS);
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    ({ res, body } = await attempt());
  }
  if (!res.ok) {
    const requestId =
      (typeof body?.requestId === 'string' ? body.requestId : undefined) ??
      (typeof body?.request_id === 'string' ? body.request_id : undefined) ??
      res.headers?.get?.('X-Request-Id') ??
      undefined;
    const retryAfterSeconds =
      res.status === 429 ? (parseRetryAfter(res.headers?.get?.('Retry-After')) ?? 60) : undefined;
    const message =
      res.status === 429
        ? rateLimitWaitMessage(retryAfterSeconds ?? 60)
        : (body?.message ?? res.statusText);
    throw new ApiError(res.status, message, body?.issues ?? [], requestId, retryAfterSeconds);
  }
  return body as T;
}

function query(params: Record<string, string | number | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') q.set(k, String(v));
  const s = q.toString();
  return s ? `?${s}` : '';
}

/** Public URL of a campaign's donation, release and refund CSV export. */
export function campaignCsvUrl(id: string): string {
  return `${config.apiUrl}/campaigns/${encodeURIComponent(id)}/export.csv`;
}

export const api = {
  stats: () => request<Stats>('/stats'),
  campaigns: (
    params: {
      kind?: CampaignKind;
      status?: CampaignStatus;
      q?: string;
      sort?: CampaignSort;
      category?: string;
      limit?: number;
      offset?: number;
    } = {},
  ) => request<{ items: Campaign[]; total: number }>(`/campaigns${query(params)}`),
  categories: () => request<{ items: string[] }>('/categories'),
  verifierCampaigns: (address: string) =>
    request<{ items: Campaign[] }>(`/verifiers/${encodeURIComponent(address)}/campaigns`),
  campaign: (id: string) => request<CampaignDetail>(`/campaigns/${encodeURIComponent(id)}`),
  donations: (
    id: string,
    limitOrParams: number | { limit?: number; offset?: number } = 20,
    offset?: number,
  ) => {
    const params =
      typeof limitOrParams === 'number' ? { limit: limitOrParams, offset } : limitOrParams;
    return request<{ items: Donation[]; total?: number }>(
      `/campaigns/${encodeURIComponent(id)}/donations${query(params)}`,
    );
  },
  releases: (limit = 6) => request<{ items: Release[] }>(`/releases${query({ limit })}`),
  alerts: () => request<{ items: GdacsAlert[] }>('/alerts'),
  activityStreamUrl: (campaignId?: string) => `${config.apiUrl}/events${query({ campaignId })}`,
  verifiers: () => request<{ items: Verifier[] }>('/verifiers'),
  verifier: (address: string) =>
    request<Verifier & { active: boolean }>(`/verifiers/${encodeURIComponent(address)}`),
  donor: (address: string) => request<DonorHistory>(`/donors/${encodeURIComponent(address)}`),
  receipt: (txHash: string) => request<DonationReceipt>(`/receipts/${encodeURIComponent(txHash)}`),
  donation: (txHash: string) =>
    request<DonationReceipt>(`/donations/${encodeURIComponent(txHash)}`),

  createMetadata: (body: {
    title: string;
    summary: string;
    description: string;
    location: string;
    organizer?: string;
    category?: string;
    imageUrl?: string;
  }) =>
    request<{ id: string; uri: string }>('/metadata', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
  uploadProof: (form: FormData) =>
    request<{ id: string; uri: string; files: ProofFile[] }>('/proofs', {
      method: 'POST',
      body: form,
    }),
  uploadCover: (form: FormData) =>
    request<{ id?: string; uri?: string; url?: string; files?: ProofFile[] }>('/covers', {
      method: 'POST',
      body: form,
    }),
  applyAsVerifier: (body: {
    address: string;
    orgName: string;
    website?: string;
    country: string;
    description: string;
  }) =>
    request<{ address: string; status: string }>('/verifiers/applications', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
  verifierApplications: () => request<{ items: VerifierApplication[] }>('/verifiers/applications'),
  statsHistory: () => request<{ items: StatsHistoryPoint[] }>('/stats/history'),
  health: () => request<Health>('/health'),
  admin: () => request<AdminInfo>('/admin'),
  webhooks: (id: string) =>
    request<{ items: CampaignWebhook[] }>(`/campaigns/${encodeURIComponent(id)}/webhooks`),
  addWebhook: (id: string, url: string) =>
    request<CampaignWebhook>(`/campaigns/${encodeURIComponent(id)}/webhooks`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ url }),
    }),
  removeWebhook: (id: string, webhookId: string) =>
    request<void>(
      `/campaigns/${encodeURIComponent(id)}/webhooks/${encodeURIComponent(webhookId)}`,
      { method: 'DELETE' },
    ),
  sponsorMatches: (
    id: string,
    limitOrParams: number | { limit?: number; offset?: number } = 20,
    offset?: number,
  ) => {
    const params =
      typeof limitOrParams === 'number' ? { limit: limitOrParams, offset } : limitOrParams;
    return request<{ items: SponsorMatch[] }>(
      `/campaigns/${encodeURIComponent(id)}/sponsor-pool${query(params)}`,
    );
  },
  refunds: (
    id: string,
    limitOrParams: number | { limit?: number; offset?: number } = 20,
    offset?: number,
  ) => {
    const params =
      typeof limitOrParams === 'number' ? { limit: limitOrParams, offset } : limitOrParams;
    return request<{ items: Refund[] }>(
      `/campaigns/${encodeURIComponent(id)}/refunds${query(params)}`,
    );
  },
  pledges: (
    id: string,
    limitOrParams: number | { limit?: number; offset?: number } = 20,
    offset?: number,
  ) => {
    const params =
      typeof limitOrParams === 'number' ? { limit: limitOrParams, offset } : limitOrParams;
    return request<{ items: Pledge[] }>(
      `/campaigns/${encodeURIComponent(id)}/pledges${query(params)}`,
    );
  },
};
