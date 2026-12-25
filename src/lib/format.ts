import type {
  ChannelKey,
  DonationRecord,
  SponsorFilterState,
  SponsorRecord,
} from '../types/like.js';

export const CHANNEL_LABELS: Record<ChannelKey, string> = {
  txgy: '腾讯公益',
  xwgc: '希望工程',
  other: '其他渠道',
};

export function inferChannel(imagePath?: string | null): ChannelKey {
  if (!imagePath) return 'other';
  if (imagePath.includes('/txgy/')) return 'txgy';
  if (imagePath.includes('/xwgc/')) return 'xwgc';
  return 'other';
}

export function fmtAmount(n: number | null | undefined, options?: { fixed?: boolean }): string {
  if (n == null || !Number.isFinite(Number(n))) return '—';
  const num = Number(n);
  return num.toLocaleString('zh-CN', {
    minimumFractionDigits: options?.fixed ? 2 : 0,
    maximumFractionDigits: 2,
  });
}

export function fmtCurrency(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(Number(n))) return '—';
  return `¥${fmtAmount(n)}`;
}

export function fmtDate(s?: string | null): string {
  if (!s) return '—';
  const match = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!match) return s;
  return `${match[1]}年${parseInt(match[2], 10)}月${parseInt(match[3], 10)}日`;
}

export function fmtShortDate(s?: string | null): string {
  if (!s) return '—';
  const match = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!match) return s;
  return `${match[1]}.${match[2].padStart(2, '0')}.${match[3].padStart(2, '0')}`;
}

export function fmtIsoTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day} ${hh}:${mm}`;
}

export function assetUrl(relPath: string): string {
  if (!relPath) return '';
  if (/^(https?:|data:|blob:)/.test(relPath)) return relPath;
  return relPath.startsWith('/') ? relPath : `/${relPath}`;
}

export interface DonationStats {
  totalAmount: number;
  count: number;
  projectCount: number;
  foundationCount: number;
  years: string[];
  yearSpanText: string;
  latestDate: string | null;
}

export function computeDonationStats(records: DonationRecord[]): DonationStats {
  let totalAmount = 0;
  const projectSet = new Set<string>();
  const foundationSet = new Set<string>();
  const yearSet = new Set<string>();

  let latestDate: string | null = null;
  for (const r of records) {
    const amt = r.amount != null && Number.isFinite(Number(r.amount)) ? Number(r.amount) : 0;
    totalAmount += amt;
    if (r.project) projectSet.add(r.project);
    if (r.foundation) foundationSet.add(r.foundation);
    if (r.date && (!latestDate || r.date > latestDate)) latestDate = r.date;

    const year = r.date?.slice(0, 4);
    if (year && /^\d{4}$/.test(year)) yearSet.add(year);
  }

  const yearsAsc = [...yearSet].sort((a, b) => a.localeCompare(b));
  const yearSpanText =
    yearsAsc.length === 0
      ? '—'
      : yearsAsc.length === 1
        ? yearsAsc[0]
        : `${yearsAsc[0]}–${yearsAsc[yearsAsc.length - 1]}`;

  return {
    totalAmount: Number(totalAmount.toFixed(2)),
    count: records.length,
    projectCount: projectSet.size,
    foundationCount: foundationSet.size,
    years: [...yearsAsc].reverse(),
    yearSpanText,
    latestDate,
  };
}

export interface SponsorStats {
  totalAmount: number;
  count: number;
  latestDate: string | null;
  years: string[];
}

export function computeSponsorStats(sponsors: SponsorRecord[]): SponsorStats {
  let totalAmount = 0;
  let latestDate: string | null = null;
  const yearSet = new Set<string>();

  for (const s of sponsors) {
    const amt = Number.isFinite(Number(s.amount)) ? Number(s.amount) : 0;
    totalAmount += amt;
    if (s.date && (!latestDate || s.date > latestDate)) latestDate = s.date;
    const year = s.date?.slice(0, 4);
    if (year && /^\d{4}$/.test(year)) yearSet.add(year);
  }

  const yearsAsc = [...yearSet].sort((a, b) => a.localeCompare(b));
  return {
    totalAmount: Number(totalAmount.toFixed(2)),
    count: sponsors.length,
    latestDate,
    years: [...yearsAsc].reverse(),
  };
}

export function groupDonationsByYear(
  records: DonationRecord[],
): Array<{ year: string; items: DonationRecord[]; totalAmount: number }> {
  const groups = new Map<string, { items: DonationRecord[]; totalAmount: number }>();
  for (const r of records) {
    const year = r.date?.slice(0, 4) || '未知';
    const entry = groups.get(year) ?? { items: [], totalAmount: 0 };
    entry.items.push(r);
    entry.totalAmount += r.amount != null && Number.isFinite(Number(r.amount)) ? Number(r.amount) : 0;
    groups.set(year, entry);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([year, entry]) => ({
      year,
      items: entry.items,
      totalAmount: Number(entry.totalAmount.toFixed(2)),
    }));
}

export function filterAndSortSponsors(
  sponsors: SponsorRecord[],
  filter: SponsorFilterState,
): SponsorRecord[] {
  const q = filter.q.trim().toLowerCase();
  const filtered = sponsors.filter((s) => {
    if (filter.year && !s.date?.startsWith(filter.year)) return false;
    if (q) {
      const hay = [s.name, s.message, s.date].filter(Boolean).join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    switch (filter.sort) {
      case 'date-asc':
        if (a.date !== b.date) return (a.date || '').localeCompare(b.date || '');
        return (Number(b.amount) || 0) - (Number(a.amount) || 0);
      case 'amount-desc':
        if (Number(b.amount) !== Number(a.amount)) return (Number(b.amount) || 0) - (Number(a.amount) || 0);
        return (b.date || '').localeCompare(a.date || '');
      case 'amount-asc':
        if (Number(a.amount) !== Number(b.amount)) return (Number(a.amount) || 0) - (Number(b.amount) || 0);
        return (b.date || '').localeCompare(a.date || '');
      case 'date-desc':
      default:
        if (a.date !== b.date) return (b.date || '').localeCompare(a.date || '');
        return (Number(b.amount) || 0) - (Number(a.amount) || 0);
    }
  });

  return filtered;
}
