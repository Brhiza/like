import { describe, expect, it } from 'vitest';
import {
  computeDonationStats,
  computeSponsorStats,
  filterAndSortSponsors,
  filterDonations,
  fmtAmount,
  fmtCurrency,
  fmtDate,
  fmtShortDate,
  groupDonationsByYear,
  inferChannel,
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
  { id: 's2', name: '李四', amount: 50, date: '2026-12-20', message: '感谢开源' },
  { id: 's3', name: '匿名', amount: 20, date: '2025-11-01', message: null },
];

describe('format helpers', () => {
  it('formats amounts and dates cleanly', () => {
    expect(fmtAmount(76808.9)).toBe('76,808.9');
    expect(fmtAmount(5000)).toBe('5,000');
    expect(fmtAmount(null)).toBe('—');
    expect(fmtCurrency(12.5)).toBe('¥12.5');
    expect(fmtDate('2026-07-07')).toBe('2026年7月7日');
    expect(fmtShortDate('2026-07-07')).toBe('2026.07.07');
  });

  it('infers donation channel from image path', () => {
    expect(inferChannel('images/txgy/2025-09-10.webp')).toBe('txgy');
    expect(inferChannel('images/xwgc/2026-05-26.webp')).toBe('xwgc');
    expect(inferChannel('images/other/2026-07-07.webp')).toBe('other');
    expect(inferChannel('images/uploads/foo.webp')).toBe('other');
  });
});

describe('donation stats & filters', () => {
  it('computes donation stats accurately', () => {
    const stats = computeDonationStats(sampleDonations);
    expect(stats.totalAmount).toBe(6200.5);
    expect(stats.count).toBe(4);
    expect(stats.projectCount).toBe(4);
    expect(stats.foundationCount).toBe(3);
    expect(stats.yearSpanText).toBe('2025–2026');
    expect(stats.years).toEqual(['2026', '2025']);
    expect(stats.yearSeries).toEqual([
      { year: '2025', amount: 200.5, count: 2 },
      { year: '2026', amount: 6000, count: 2 },
    ]);
    expect(stats.channelSeries.map((c) => c.channel)).toEqual(['txgy', 'xwgc', 'other']);
  });

  it('filters donations by year, channel, foundation and query', () => {
    expect(
      filterDonations(sampleDonations, { q: '', year: '2026', channel: '', foundation: '' }).map((r) => r.id),
    ).toEqual(['c2', 'c1']);
    expect(
      filterDonations(sampleDonations, { q: '', year: '', channel: 'txgy', foundation: '' }).map((r) => r.id),
    ).toEqual(['c3', 'c4']);
    expect(
      filterDonations(sampleDonations, { q: '图书', year: '', channel: '', foundation: '' }).map((r) => r.id),
    ).toEqual(['c4']);
  });

  it('groups donations by year descending with subtotals', () => {
    const groups = groupDonationsByYear(filterDonations(sampleDonations, { q: '', year: '', channel: '', foundation: '' }));
    expect(groups.map((g) => ({ year: g.year, total: g.totalAmount, count: g.items.length }))).toEqual([
      { year: '2026', total: 6000, count: 2 },
      { year: '2025', total: 200.5, count: 2 },
    ]);
  });
});

describe('sponsor stats & filters', () => {
  it('computes sponsor stats', () => {
    const stats = computeSponsorStats(sampleSponsors);
    expect(stats.totalAmount).toBe(75);
    expect(stats.count).toBe(3);
    expect(stats.latestDate).toBe('2026-12-25');
    expect(stats.years).toEqual(['2026', '2025']);
  });

  it('filters and sorts sponsors', () => {
    expect(filterAndSortSponsors(sampleSponsors, { q: '', year: '', sort: 'date-desc' }).map((s) => s.id)).toEqual([
      's1',
      's2',
      's3',
    ]);
    expect(filterAndSortSponsors(sampleSponsors, { q: '', year: '', sort: 'amount-desc' }).map((s) => s.id)).toEqual([
      's2',
      's3',
      's1',
    ]);
    expect(filterAndSortSponsors(sampleSponsors, { q: '开源', year: '2026', sort: 'date-desc' }).map((s) => s.id)).toEqual([
      's2',
    ]);
  });
});
