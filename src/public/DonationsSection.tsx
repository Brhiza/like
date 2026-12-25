import { useMemo } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  OrangeAdaptiveColumns,
  OrangeButton,
  OrangeCard,
  OrangeEmptyState,
  OrangeSearchBar,
  OrangeSectionHeader,
  OrangeSelect,
  OrangeSkeletonCard,
  OrangeTag,
} from 'orange-ui-web';
import {
  CHANNEL_LABELS,
  assetUrl,
  filterDonations,
  fmtAmount,
  fmtCurrency,
  fmtShortDate,
  groupDonationsByYear,
  inferChannel,
  type DonationStats,
} from '../lib/format.js';
import type { ChannelKey, DonationFilterState, DonationRecord } from '../types/like.js';

interface DonationsSectionProps {
  records: DonationRecord[];
  stats: DonationStats;
  filter: DonationFilterState;
  onFilterChange: (next: DonationFilterState) => void;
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
  stats,
  filter,
  onFilterChange,
  loading,
  error,
  onPreviewList,
}: DonationsSectionProps) {
  const filtered = useMemo(() => filterDonations(records, filter), [records, filter]);
  const groups = useMemo(() => groupDonationsByYear(filtered), [filtered]);
  const filteredTotal = useMemo(
    () =>
      filtered.reduce(
        (sum, r) => sum + (r.amount != null && Number.isFinite(Number(r.amount)) ? Number(r.amount) : 0),
        0,
      ),
    [filtered],
  );

  const hasActiveFilter = Boolean(filter.q || filter.year || filter.channel || filter.foundation);

  const yearOptions = useMemo(
    () => [{ value: '', label: '全部年份' }, ...stats.years.map((y) => ({ value: y, label: `${y} 年` }))],
    [stats.years],
  );

  const channelOptions = useMemo(
    () => [
      { value: '', label: '全部渠道' },
      { value: 'txgy', label: CHANNEL_LABELS.txgy },
      { value: 'xwgc', label: CHANNEL_LABELS.xwgc },
      { value: 'other', label: CHANNEL_LABELS.other },
    ],
    [],
  );

  const foundationOptions = useMemo(
    () => [
      { value: '', label: '全部基金会' },
      ...stats.foundations.map((f) => ({ value: f, label: f })),
    ],
    [stats.foundations],
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h1 className="text-[20px] font-bold text-[var(--orange-text-primary)]">公益记录</h1>
        <div className="like-num text-[13px] text-[var(--orange-text-secondary)]">
          {filtered.length} 笔 · 合计 {fmtCurrency(filteredTotal)}
        </div>
      </div>

      {/* 筛选栏（外屏压缩为 3 行：搜索 / 年份+渠道并排 / 基金会） */}
      <OrangeCard className="p-3 sm:p-3.5">
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-[minmax(0,1.6fr)_130px_130px_minmax(0,1fr)_auto]">
          <OrangeSearchBar
            value={filter.q}
            onChange={(q) => onFilterChange({ ...filter, q })}
            placeholder="搜索项目、基金会、证书号…"
            aria-label="搜索公益记录"
            size="sm"
            className="col-span-2 lg:col-span-1"
          />
          <OrangeSelect
            aria-label="按年份筛选"
            size="sm"
            value={filter.year}
            onValueChange={(year) => onFilterChange({ ...filter, year })}
            options={yearOptions}
          />
          <OrangeSelect
            aria-label="按渠道筛选"
            size="sm"
            value={filter.channel}
            onValueChange={(channel) =>
              onFilterChange({ ...filter, channel: channel as '' | ChannelKey })
            }
            options={channelOptions}
          />
          <OrangeSelect
            aria-label="按基金会筛选"
            size="sm"
            value={filter.foundation}
            onValueChange={(foundation) => onFilterChange({ ...filter, foundation })}
            options={foundationOptions}
            searchable={foundationOptions.length > 6}
            className={hasActiveFilter ? 'col-span-1 lg:col-span-1' : 'col-span-2 lg:col-span-1'}
          />
          {hasActiveFilter && (
            <OrangeButton
              size="sm"
              variant="secondary"
              onClick={() => onFilterChange({ q: '', year: '', channel: '', foundation: '' })}
              className="gap-1.5"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              重置
            </OrangeButton>
          )}
        </div>
      </OrangeCard>

      {error && <OrangeEmptyState title="加载失败" description={error} />}

      {!error && loading && (
        <OrangeAdaptiveColumns compactColumns={1} foldColumns={2} desktopColumns={3} ultrawideColumns={3} gap={12}>
          <OrangeSkeletonCard />
          <OrangeSkeletonCard />
          <OrangeSkeletonCard />
        </OrangeAdaptiveColumns>
      )}

      {!error && !loading && filtered.length === 0 && (
        <OrangeEmptyState
          title="无匹配记录"
          description="尝试调整筛选条件"
          action={
            hasActiveFilter ? (
              <OrangeButton
                size="sm"
                variant="secondary"
                onClick={() => onFilterChange({ q: '', year: '', channel: '', foundation: '' })}
              >
                清除筛选
              </OrangeButton>
            ) : undefined
          }
        />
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
                const flatIdx = filtered.findIndex((item) => item.id === rec.id);
                return (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => onPreviewList(filtered, Math.max(0, flatIdx))}
                    className="orange-press-card flex min-w-0 flex-col gap-2.5 rounded-[var(--orange-radius-card)] border border-[var(--orange-card-border)] bg-[var(--orange-card-surface)] p-3.5 text-left transition-colors hover:bg-[var(--orange-card-hover)]/35"
                  >
                    {/* 顶栏：日期 + 渠道 + 金额 */}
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

                    {/* 中栏：项目 + 基金会 + 可选助力效应 */}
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

                    {/* 底栏：证书缩略图 + 证书号 */}
                    <div className="flex items-center justify-between gap-3 border-t border-[var(--orange-divider)] pt-2.5">
                      <span className="like-mono min-w-0 truncate text-[11px] text-[var(--orange-text-tertiary)]">
                        {rec.cert_no}
                      </span>
                      <img
                        src={assetUrl(rec.image)}
                        alt={`${rec.project} 捐赠证书`}
                        loading="lazy"
                        width={40}
                        height={54}
                        className="h-[52px] w-[38px] shrink-0 rounded-[6px] border border-[var(--orange-card-border)] bg-[var(--orange-input-surface)] object-cover"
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
