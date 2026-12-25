import { useMemo } from 'react';
import {
  OrangeAdaptiveColumns,
  OrangeEmptyState,
  OrangeSectionHeader,
  OrangeSkeletonCard,
  OrangeTag,
} from 'orange-ui-web';
import {
  CHANNEL_LABELS,
  assetUrl,
  fmtAmount,
  fmtCurrency,
  fmtShortDate,
  groupDonationsByYear,
  inferChannel,
} from '../lib/format.js';
import type { DonationRecord } from '../types/like.js';

interface DonationsSectionProps {
  records: DonationRecord[];
  loading: boolean;
  error: string | null;
  onPreviewList: (items: DonationRecord[], index: number) => void;
}

const CHANNEL_TONE = {
  txgy: 'warning',
  xwgc: 'success',
  other: 'primary',
} as const;

export function DonationsSection({
  records,
  loading,
  error,
  onPreviewList,
}: DonationsSectionProps) {
  const sorted = useMemo(
    () =>
      [...records].sort((a, b) => {
        if (a.date !== b.date) return (b.date || '').localeCompare(a.date || '');
        return String(b.cert_no || '').localeCompare(String(a.cert_no || ''));
      }),
    [records],
  );
  const groups = useMemo(() => groupDonationsByYear(sorted), [sorted]);
  const totalAmount = useMemo(
    () =>
      sorted.reduce(
        (sum, r) => sum + (r.amount != null && Number.isFinite(Number(r.amount)) ? Number(r.amount) : 0),
        0,
      ),
    [sorted],
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h1 className="text-[20px] font-bold text-[var(--orange-text-primary)]">公益记录</h1>
        <div className="like-num text-[13px] text-[var(--orange-text-secondary)]">
          {sorted.length} 笔 · 合计 {fmtCurrency(totalAmount)}
        </div>
      </div>

      {error && <OrangeEmptyState title="加载失败" description={error} />}

      {!error && loading && (
        <OrangeAdaptiveColumns compactColumns={1} foldColumns={2} desktopColumns={3} ultrawideColumns={3} gap={12}>
          <OrangeSkeletonCard />
          <OrangeSkeletonCard />
          <OrangeSkeletonCard />
        </OrangeAdaptiveColumns>
      )}

      {!error && !loading && sorted.length === 0 && (
        <OrangeEmptyState title="暂无公益记录" />
      )}

      {!error &&
        !loading &&
        groups.map((group) => (
          <section key={group.year} className="flex flex-col gap-2.5">
            <OrangeSectionHeader
              title={`${group.year} 年`}
              count={`${group.items.length} 笔 · ¥${fmtAmount(group.totalAmount)}`}
            />
            <OrangeAdaptiveColumns
              compactColumns={1}
              foldColumns={2}
              desktopColumns={3}
              ultrawideColumns={3}
              gap={12}
              alignToHinge
              className="items-start"
            >
              {group.items.map((rec) => {
                const ch = inferChannel(rec.image);
                const flatIdx = sorted.findIndex((item) => item.id === rec.id);
                return (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => onPreviewList(sorted, Math.max(0, flatIdx))}
                    className="orange-press-card flex min-w-0 flex-col gap-2.5 rounded-[var(--orange-radius-card)] border border-[var(--orange-card-border)] bg-[var(--orange-card-surface)] p-3.5 text-left transition-colors hover:bg-[var(--orange-card-hover)]/35"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span className="like-num shrink-0 text-[12px] text-[var(--orange-text-secondary)]">
                          {fmtShortDate(rec.date)}
                        </span>
                        <OrangeTag tone={CHANNEL_TONE[ch]} size="sm">
                          {CHANNEL_LABELS[ch]}
                        </OrangeTag>
                      </div>
                      <span className="like-num shrink-0 text-[16px] font-bold text-[var(--orange-text-primary)]">
                        {rec.amount != null ? `¥${fmtAmount(rec.amount)}` : '物资'}
                      </span>
                    </div>

                    <div className="min-w-0">
                      <h3 className="text-[15px] font-semibold leading-snug text-[var(--orange-text-primary)]">
                        {rec.project}
                      </h3>
                      <div className="mt-1 text-[12px] text-[var(--orange-text-secondary)]">
                        {rec.foundation}
                      </div>
                      {rec.effect && (
                        <div className="mt-2 rounded-[10px] bg-[var(--orange-input-surface)] px-2.5 py-1.5 text-[12px] leading-snug text-[var(--orange-text-secondary)]">
                          {rec.effect}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2.5 border-t border-[var(--orange-divider)] pt-2">
                      <span className="like-mono min-w-0 truncate text-[10px] leading-none text-[var(--orange-text-tertiary)]/80">
                        {rec.cert_no}
                      </span>
                      <img
                        src={assetUrl(rec.image)}
                        alt={`${rec.project} 捐赠证书`}
                        loading="lazy"
                        width={30}
                        height={40}
                        className="h-[40px] w-[30px] shrink-0 rounded-[5px] border border-[var(--orange-card-border)] bg-[var(--orange-input-surface)] object-cover"
                      />
                    </div>
                  </button>
                );
              })}
            </OrangeAdaptiveColumns>
          </section>
        ))}
    </div>
  );
}
