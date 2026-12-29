import type { DonationRecord, SponsorRecord } from '../types/like.js';
import type { SponsorMeta } from './format.js';

export const LANE_STAGGER_PX = [0, 48, 96, 24, 72, 36, 84] as const;
export const WALL_ITEM_GAP_PX = 10;

export type WallItem =
  | {
      kind: 'donation';
      key: string;
      record: DonationRecord;
      estWidth: number;
    }
  | {
      kind: 'sponsor';
      key: string;
      record: SponsorRecord;
      meta?: SponsorMeta;
      estWidth: number;
    };

function estimateTextWidth(text: string, cjkPx = 12.5, asciiPx = 7.2): number {
  let width = 0;
  for (const ch of text) {
    width += ch.charCodeAt(0) > 127 ? cjkPx : asciiPx;
  }
  return width;
}

export function shuffleArray<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

export function estimateDonationWidth(rec: DonationRecord): number {
  const titleW = Math.min(144, estimateTextWidth(rec.project || '', 12.5, 7));
  const subW = Math.min(144, estimateTextWidth(`${rec.date || ''} · ${rec.foundation || ''}`, 10.5, 6));
  const amtText = rec.amount != null ? `¥${rec.amount}` : '物资';
  const amtW = Math.max(36, estimateTextWidth(amtText, 12.5, 7.6));
  // 缩略图 26 + 间距/内边距 ~38 + 金额间距 ~14
  return Math.min(288, Math.max(208, Math.round(78 + Math.max(titleW, subW) + amtW)));
}

export function estimateSponsorWidth(rec: SponsorRecord): number {
  const nameW = Math.min(96, estimateTextWidth(rec.name || '匿名', 12.5, 7));
  const amtW = Math.max(32, estimateTextWidth(`¥${rec.amount}`, 12.5, 7.6));
  const topW = nameW + 18 + amtW;
  const hasMessage = Boolean(rec.message && rec.message.trim());
  if (!hasMessage) {
    return Math.min(210, Math.max(138, Math.round(62 + Math.max(topW, 64))));
  }
  const msgW = Math.min(216, estimateTextWidth(rec.message!.trim(), 10.5, 6.2));
  return Math.min(310, Math.max(196, Math.round(66 + Math.max(topW, msgW))));
}

function spreadMessagesEvenly(
  withMsg: SponsorRecord[],
  withoutMsg: SponsorRecord[],
): SponsorRecord[] {
  if (withMsg.length === 0) return withoutMsg;
  if (withoutMsg.length === 0) return withMsg;
  const total = withMsg.length + withoutMsg.length;
  const result: SponsorRecord[] = [];
  let mIdx = 0;
  let nIdx = 0;
  for (let i = 0; i < total; i++) {
    const targetMsg = Math.floor(((i + 1) * withMsg.length) / total);
    if (mIdx < withMsg.length && (mIdx < targetMsg || nIdx >= withoutMsg.length)) {
      result.push(withMsg[mIdx++]);
    } else {
      result.push(withoutMsg[nIdx++]);
    }
  }
  return result;
}

export function buildWallLanes(
  donations: readonly DonationRecord[],
  sponsors: readonly SponsorRecord[],
  sponsorMetaMap: Map<string, SponsorMeta>,
  laneCount: number,
  rng: () => number = Math.random,
): WallItem[][] {
  const safeLanes = Math.max(1, Math.floor(laneCount));
  const lanes: WallItem[][] = Array.from({ length: safeLanes }, () => []);
  if (donations.length === 0 && sponsors.length === 0) return lanes;

  const shuffledDonations = shuffleArray(donations, rng);
  const withMsg: SponsorRecord[] = [];
  const withoutMsg: SponsorRecord[] = [];
  for (const sp of sponsors) {
    if (sp.message && sp.message.trim()) withMsg.push(sp);
    else withoutMsg.push(sp);
  }
  const sponsorStream = spreadMessagesEvenly(
    shuffleArray(withMsg, rng),
    shuffleArray(withoutMsg, rng),
  );

  // 按总量比例交错合并公益与赞赏，并加轻微随机抖动避免机械周期
  const merged: WallItem[] = [];
  const dLen = shuffledDonations.length;
  const sLen = sponsorStream.length;
  let dIdx = 0;
  let sIdx = 0;
  while (dIdx < dLen || sIdx < sLen) {
    let pickDonation: boolean;
    if (dIdx >= dLen) {
      pickDonation = false;
    } else if (sIdx >= sLen) {
      pickDonation = true;
    } else {
      const dProg = dIdx / dLen;
      const sProg = sIdx / sLen;
      const jitter = (rng() - 0.5) * 0.03;
      pickDonation = dProg + jitter <= sProg;
    }

    if (pickDonation) {
      const rec = shuffledDonations[dIdx++];
      merged.push({
        kind: 'donation',
        key: `d_${rec.id}`,
        record: rec,
        estWidth: estimateDonationWidth(rec),
      });
    } else {
      const rec = sponsorStream[sIdx++];
      merged.push({
        kind: 'sponsor',
        key: `s_${rec.id}`,
        record: rec,
        meta: sponsorMetaMap.get(rec.id),
        estWidth: estimateSponsorWidth(rec),
      });
    }
  }

  const laneWidths = Array.from(
    { length: safeLanes },
    (_, i) => LANE_STAGGER_PX[i % LANE_STAGGER_PX.length],
  );
  for (const item of merged) {
    let minW = laneWidths[0];
    for (let i = 1; i < safeLanes; i++) {
      if (laneWidths[i] < minW) minW = laneWidths[i];
    }
    // 在与最短行差值不超过 84px 的候选行里，优先选上一张类型不同的行，避免同类型扎堆
    let chosenIdx = -1;
    let chosenW = Infinity;
    for (let i = 0; i < safeLanes; i++) {
      if (laneWidths[i] - minW > 84) continue;
      const prev = lanes[i][lanes[i].length - 1];
      if (!prev || prev.kind !== item.kind) {
        if (laneWidths[i] < chosenW) {
          chosenW = laneWidths[i];
          chosenIdx = i;
        }
      }
    }
    if (chosenIdx < 0) {
      chosenIdx = laneWidths.indexOf(minW);
    }
    lanes[chosenIdx].push(item);
    laneWidths[chosenIdx] += item.estWidth + WALL_ITEM_GAP_PX;
  }

  return lanes;
}

export function pickRandomScrollLeft(
  scrollWidth: number,
  clientWidth: number,
  currentLeft?: number,
  rng: () => number = Math.random,
): number {
  const maxScroll = Math.max(0, scrollWidth - clientWidth);
  if (maxScroll <= 0) return 0;

  const minTarget = maxScroll * 0.12;
  const maxTarget = maxScroll * 0.84;
  const span = Math.max(0, maxTarget - minTarget);
  const minDelta =
    currentLeft != null ? Math.min(clientWidth * 1.2, maxScroll * 0.25) : 0;

  let bestCandidate = Math.round(minTarget + rng() * span);
  if (currentLeft == null || minDelta <= 0) return bestCandidate;

  let bestDist = Math.abs(bestCandidate - currentLeft);
  if (bestDist >= minDelta) return bestCandidate;

  for (let i = 0; i < 5; i++) {
    const candidate = Math.round(minTarget + rng() * span);
    const dist = Math.abs(candidate - currentLeft);
    if (dist >= minDelta) return candidate;
    if (dist > bestDist) {
      bestDist = dist;
      bestCandidate = candidate;
    }
  }

  return bestCandidate;
}
