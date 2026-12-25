export type ChannelKey = 'txgy' | 'xwgc' | 'other';

export type UploadChannel = ChannelKey | 'uploads';

export interface DonationRecord {
  id: string;
  name: string;
  project: string;
  foundation: string;
  amount: number | null;
  amount_unit?: string;
  effect: string | null;
  foundation_logo?: string;
  date: string;
  cert_no: string;
  image: string;
}

export interface DonationsPayload {
  version: number;
  updated?: string;
  count: number;
  total_amount: number;
  records: DonationRecord[];
}

export interface SponsorRecord {
  id: string;
  name: string;
  amount: number;
  date: string;
  message: string | null;
}

export interface SponsorsPayload {
  version: number;
  updated?: string;
  count: number;
  total_amount: number;
  sponsors: SponsorRecord[];
}

export type ProjectCategory = '东方术数' | 'Android' | 'AI 工具' | '开源组件';

export interface ProjectItem {
  id: string;
  name: string;
  url: string;
  domain: string;
  category: ProjectCategory;
  description: string;
  tags?: string[];
}

export interface AiDonationResult {
  name: string | null;
  project: string | null;
  foundation: string | null;
  amount: number | null;
  amount_text: string | null;
  amount_unit: string | null;
  date: string | null;
  effect: string | null;
  cert_no: string | null;
  channel: ChannelKey | null;
  confidence: number | null;
  notes: string | null;
}

export interface AiSponsorResult {
  name: string | null;
  amount: number | null;
  date: string | null;
  message: string | null;
  confidence: number | null;
  notes: string | null;
}

export type SponsorSortKey = 'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc';

export interface DonationFilterState {
  q: string;
  year: string;
  channel: '' | ChannelKey;
  foundation: string;
}

export interface SponsorFilterState {
  q: string;
  year: string;
  sort: SponsorSortKey;
}
