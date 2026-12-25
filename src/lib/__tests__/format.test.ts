import { describe, expect, it } from 'vitest';
import {
  buildSponsorMetaMap,
  computeDonationStats,
  computeSponsorStats,
  computeTopSponsors,
  filterAndSortSponsors,
  fmtAmount,
  fmtCurrency,
  fmtDate,
  fmtShortDate,
  getSponsorTier,
  groupDonationsByYear,
} from '../format.js';
import type { DonationRecord, SponsorRecord } from '../../types/like.js';

const sampleDonations: DonationRecord[] = [
  {
    id: 'c1',
    name: '李柯',
    project: '希望工程1+1助学行动',
    foundation: '中国青少年发展基金会',
    amount: 5000,
    effect: null,
    date: '2026-05-26',
    cert_no: 'c1',
    image: 'images/xwgc/2026-05-26.webp',
  },
  {
    id: 'c2',
    name: '李柯',
    project: '备灾救灾 赈济解困',
    foundation: '中国红十字基金会',
    amount: 1000,
    effect: '物资26天',
    date: '2026-07-07',
    cert_no: 'c2',
    image: 'images/other/2026-07-07.webp',
  },
  {
    id: 'c3',
    name: '李柯',
    project: '困境儿童关怀',
    foundation: '腾讯公益慈善基金会',
    amount: 200.5,
    effect: null,
    date: '2025-09-10',
    cert_no: 'c3',
    image: 'images/txgy/2025-09-10.webp',
  },
  {
    id: 'c4',
    name: '李柯',
    project: '乡村书屋',
    foundation: '腾讯公益慈善基金会',
    amount: null,
    effect: '图书 10 册',
    date: '2025-03-01',
    cert_no: 'c4',
    image: 'images/txgy/2025-03-01.webp',
  },
];

const sampleSponsors: SponsorRecord[] = [
  { id: 's1', name: '张三', amount: 5, date: '2026-12-25', message: '支持一下' },
  { id: 's2', name: '李四', amount: 150, date: '2026-12-20', message: '感谢开源' },
  { id: 's3', name: '匿名', amount: 20, date: '2025-11-01', message: null },
  { id: 's4', name: '匿名', amount: 30, date: '2025-11-02', message: null },
  { id: 's5', name: '李四', amount: 900, date: '2025-10-01', message: '一直支持' },
  { id: 's6', name: '王五', amount: 1200, date: '2026-01-05', message: null },
];

describe('format helpers', () => {
  it('formats amounts and dates cleanly', () => {
    expect(fmtAmount(76808.9)).toBe('76,808.90');
    expect(fmtAmount(5000)).toBe('5,000');
    expect(fmtAmount(null)).toBe('—');
    expect(fmtCurrency(12.5)).toBe('¥12.50');
    expect(fmtDate('2026-07-07')).toBe('2026年7月7日');
    expect(fmtShortDate('2026-07-07')).toBe('2026.07.07');
  });

  it('classifies sponsor tiers accurately', () => {
    expect(getSponsorTier(1000)).toBe('hall');
    expect(getSponsorTier(10000)).toBe('hall');
    expect(getSponsorTier(100)).toBe('star');
    expect(getSponsorTier(999.99)).toBe('star');
    expect(getSponsorTier(20)).toBe('warm');
    expect(getSponsorTier(99)).toBe('warm');
    expect(getSponsorTier(5)).toBe('kind');
  });
});

describe('donation stats & grouping', () => {
  it('computes donation stats accurately', () => {
    const stats = computeDonationStats(sampleDonations);
    expect(stats.totalAmount).toBe(6200.5);
    expect(stats.count).toBe(4);
  });

  it('groups donations by year descending with subtotals', () => {
    const groups = groupDonationsByYear(sampleDonations);
    expect(groups.map((g) => ({ year: g.year, total: g.totalAmount, count: g.items.length }))).toEqual([
      { year: '2026', total: 6000, count: 2 },
      { year: '2025', total: 200.5, count: 2 },
    ]);
  });
});

describe('sponsor stats, meta & filters', () => {
  it('computes sponsor stats', () => {
    const stats = computeSponsorStats(sampleSponsors.slice(0, 3));
    expect(stats.totalAmount).toBe(175);
    expect(stats.count).toBe(3);
    expect(stats.latestDate).toBe('2026-12-25');
    expect(stats.years).toEqual(['2026', '2025']);
  });

  it('assigns permanent serial numbers and merges named repeat supporters only', () => {
    const map = buildSponsorMetaMap(sampleSponsors);
    expect(map.get('s5')?.serialLabel).toBe('No.001');
    expect(map.get('s5')?.supportCount).toBe(2);
    expect(map.get('s5')?.cumulativeAmount).toBe(1050);
    expect(map.get('s2')?.supportCount).toBe(2);
    expect(map.get('s2')?.tier).toBe('star');
    expect(map.get('s3')?.supportCount).toBe(1);
    expect(map.get('s3')?.cumulativeAmount).toBe(20);
    expect(map.get('s4')?.supportCount).toBe(1);
    expect(map.get('s4')?.cumulativeAmount).toBe(30);
    expect(map.get('s1')?.serialLabel).toBe('No.006');
    expect(map.get('s6')?.tier).toBe('hall');
  });

  it('computes top named sponsors sorted by cumulative total', () => {
    const top = computeTopSponsors(sampleSponsors, 3);
    expect(top.map((t) => ({ name: t.name, total: t.totalAmount, count: t.count, feat: t.featuredRecord.id }))).toEqual([
      { name: '王五', total: 1200, count: 1, feat: 's6' },
      { name: '李四', total: 1050, count: 2, feat: 's5' },
      { name: '张三', total: 5, count: 1, feat: 's1' },
    ]);
  });

  it('filters and sorts sponsors', () => {
    const first3 = sampleSponsors.slice(0, 3);
    expect(filterAndSortSponsors(first3, { q: '', year: '', sort: 'date-desc' }).map((s) => s.id)).toEqual([
      's1',
      's2',
      's3',
    ]);
    expect(filterAndSortSponsors(first3, { q: '', year: '', sort: 'amount-desc' }).map((s) => s.id)).toEqual([
      's2',
      's3',
      's1',
    ]);
    expect(filterAndSortSponsors(first3, { q: '开源', year: '2026', sort: 'date-desc' }).map((s) => s.id)).toEqual([
      's2',
    ]);
  });
});
