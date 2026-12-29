import { describe, expect, it } from 'vitest';
import type { DonationRecord, SponsorRecord } from '../../types/like.js';
import { buildSponsorMetaMap } from '../format.js';
import { LANE_STAGGER_PX, WALL_ITEM_GAP_PX, buildWallLanes, pickRandomScrollLeft } from '../wall.js';

function createRng(seed = 42): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function makeSampleData() {
  const donations: DonationRecord[] = Array.from({ length: 109 }, (_, i) => ({
    id: `d${i}`,
    name: '李柯',
    project: `公益项目编号${i}`,
    foundation: i % 2 === 0 ? '中国红十字基金会' : '中国青少年发展基金会',
    amount: i % 9 === 0 ? null : 100 + i * 10,
    effect: null,
    date: `2025-0${(i % 9) + 1}-1${i % 9}`,
    cert_no: `CERT${i}`,
    image: `images/other/2025-01-0${(i % 9) + 1}.webp`,
  }));

  const sponsors: SponsorRecord[] = Array.from({ length: 115 }, (_, i) => ({
    id: `s${i}`,
    name: i % 4 === 0 ? '匿名' : `友友${i}`,
    amount: i === 0 ? 1000 : i % 5 === 0 ? 100 : 20,
    date: `2026-0${(i % 9) + 1}-1${i % 9}`,
    message: i < 35 ? `感谢支持第${i}条暖心留言` : null,
  }));

  return { donations, sponsors, metaMap: buildSponsorMetaMap(sponsors) };
}

describe('buildWallLanes', () => {
  it('includes every record exactly once and balances lane widths', () => {
    const { donations, sponsors, metaMap } = makeSampleData();
    const lanes = buildWallLanes(donations, sponsors, metaMap, 5, createRng(7));

    expect(lanes).toHaveLength(5);
    const flat = lanes.flat();
    expect(flat).toHaveLength(224);

    const keys = new Set(flat.map((x) => x.key));
    expect(keys.size).toBe(224);

    const widths = lanes.map(
      (lane, idx) =>
        LANE_STAGGER_PX[idx % LANE_STAGGER_PX.length] +
        lane.reduce((sum, item) => sum + item.estWidth + WALL_ITEM_GAP_PX, 0),
    );
    const diff = Math.max(...widths) - Math.min(...widths);
    // 最大单卡宽 310 + 间距 10 + 错位余量
    expect(diff).toBeLessThanOrEqual(420);
  });

  it('distributes sponsored messages evenly across wall segments', () => {
    const { donations, sponsors, metaMap } = makeSampleData();
    const lanes = buildWallLanes(donations, sponsors, metaMap, 5, createRng(13));
    const bucketMsgCounts = [0, 0, 0, 0];

    for (const lane of lanes) {
      lane.forEach((item, idx) => {
        if (item.kind === 'sponsor' && item.record.message) {
          const bucket = Math.min(3, Math.floor((idx / lane.length) * 4));
          bucketMsgCounts[bucket] += 1;
        }
      });
    }

    for (const count of bucketMsgCounts) {
      expect(count).toBeGreaterThanOrEqual(4);
    }
  });

  it('handles empty data safely', () => {
    const lanes = buildWallLanes([], [], new Map(), 4, createRng(1));
    expect(lanes).toHaveLength(4);
    expect(lanes.every((lane) => lane.length === 0)).toBe(true);
  });
});

describe('pickRandomScrollLeft', () => {
  it('returns 0 when content fits inside viewport', () => {
    expect(pickRandomScrollLeft(800, 1000)).toBe(0);
    expect(pickRandomScrollLeft(1000, 1000)).toBe(0);
  });

  it('picks values strictly inside [12%, 84%] range', () => {
    const rng = createRng(99);
    const scrollWidth = 10000;
    const clientWidth = 1000;
    const maxScroll = 9000;
    for (let i = 0; i < 40; i++) {
      const val = pickRandomScrollLeft(scrollWidth, clientWidth, undefined, rng);
      expect(val).toBeGreaterThanOrEqual(Math.floor(maxScroll * 0.12));
      expect(val).toBeLessThanOrEqual(Math.ceil(maxScroll * 0.84));
    }
  });

  it('moves away from currentLeft when shuffling', () => {
    const scrollWidth = 10000;
    const clientWidth = 1000;
    const current = 4500;
    const next = pickRandomScrollLeft(scrollWidth, clientWidth, current, createRng(2026));
    expect(next).not.toBe(current);
    expect(Math.abs(next - current)).toBeGreaterThanOrEqual(1000);
  });
});
