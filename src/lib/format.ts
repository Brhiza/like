import type {
  DonationRecord,
  SponsorFilterState,
  SponsorRecord,
} from '../types/like.js';

export type SponsorTier = 'hall' | 'star' | 'warm' | 'kind';

export interface SponsorMeta {
  serial: number;
  serialLabel: string;
  tier: SponsorTier;
  supportCount: number;
  cumulativeAmount: number;
}

export interface TopSponsorItem {
  name: string;
  totalAmount: number;
  count: number;
  latestDate: string;
  featuredRecord: SponsorRecord;
}

export function getSponsorTier(amount: number): SponsorTier {
  const num = Number(amount) || 0;
  if (num >= 1000) return 'hall';
  if (num >= 100) return 'star';
  if (num >= 20) return 'warm';
  return 'kind';
}

export function buildSponsorMetaMap(sponsors: SponsorRecord[]): Map<string, SponsorMeta> {
  const asc = [...sponsors].sort((a, b) => {
    const da = a.date || '';
    const db = b.date || '';
    if (da !== db) return da.localeCompare(db);
    return String(a.id || '').localeCompare(String(b.id || ''));
  });

  const nameAgg = new Map<string, { count: number; total: number }>();
  for (const s of asc) {
    const name = (s.name || '').trim();
    if (!name || name === '匿名') continue;
    const prev = nameAgg.get(name) ?? { count: 0, total: 0 };
    prev.count += 1;
    prev.total += Number.isFinite(Number(s.amount)) ? Number(s.amount) : 0;
    nameAgg.set(name, prev);
  }

  const map = new Map<string, SponsorMeta>();
  asc.forEach((s, idx) => {
    const serial = idx + 1;
    const amt = Number.isFinite(Number(s.amount)) ? Number(s.amount) : 0;
    const name = (s.name || '').trim();
    const isNamed = Boolean(name && name !== '匿名');
    const agg = isNamed ? nameAgg.get(name) : undefined;
    map.set(s.id, {
      serial,
      serialLabel: `No.${String(serial).padStart(3, '0')}`,
      tier: getSponsorTier(amt),
      supportCount: agg ? agg.count : 1,
      cumulativeAmount: Number((agg ? agg.total : amt).toFixed(2)),
    });
  });

  return map;
}

export function computeTopSponsors(sponsors: SponsorRecord[], limit = 3): TopSponsorItem[] {
  const buckets = new Map<string, TopSponsorItem>();
  for (const s of sponsors) {
    const name = (s.name || '').trim();
    if (!name || name === '匿名') continue;
    const amt = Number.isFinite(Number(s.amount)) ? Number(s.amount) : 0;
    const date = s.date || '';
    const existing = buckets.get(name);
    if (!existing) {
      buckets.set(name, {
        name,
        totalAmount: amt,
        count: 1,
        latestDate: date,
        featuredRecord: s,
      });
    } else {
      existing.totalAmount += amt;
      existing.count += 1;
      if (date > existing.latestDate) existing.latestDate = date;
      const featAmt = Number.isFinite(Number(existing.featuredRecord.amount))
        ? Number(existing.featuredRecord.amount)
        : 0;
      if (amt > featAmt || (amt === featAmt && date > (existing.featuredRecord.date || ''))) {
        existing.featuredRecord = s;
      }
    }
  }

  return [...buckets.values()]
    .map((item) => ({ ...item, totalAmount: Number(item.totalAmount.toFixed(2)) }))
    .sort((a, b) => {
      if (b.totalAmount !== a.totalAmount) return b.totalAmount - a.totalAmount;
      return b.latestDate.localeCompare(a.latestDate);
    })
    .slice(0, limit);
}

export function fmtAmount(n: number | null | undefined, options?: { fixed?: boolean }): string {
  if (n == null || !Number.isFinite(Number(n))) return '—';
  const num = Number(n);
  const rounded = Math.round(num * 100) / 100;
  const isInt = Math.abs(rounded - Math.round(rounded)) < 1e-9;
  const minDigits = options?.fixed || !isInt ? 2 : 0;
  return rounded.toLocaleString('zh-CN', {
    minimumFractionDigits: minDigits,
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
}

export function computeDonationStats(records: DonationRecord[]): DonationStats {
  let totalAmount = 0;
  for (const r of records) {
    const amt = r.amount != null && Number.isFinite(Number(r.amount)) ? Number(r.amount) : 0;
    totalAmount += amt;
  }
  return {
    totalAmount: Number(totalAmount.toFixed(2)),
    count: records.length,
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
