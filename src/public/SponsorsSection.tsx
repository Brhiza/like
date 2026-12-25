import { useMemo } from 'react';
import { HeartHandshake, RotateCcw } from 'lucide-react';
import {
  OrangeAdaptiveColumns,
  OrangeAvatar,
  OrangeButton,
  OrangeCard,
  OrangeEmptyState,
  OrangeSearchBar,
  OrangeSelect,
  OrangeSkeletonCard,
  OrangeTag,
} from 'orange-ui-web';
import {
  filterAndSortSponsors,
  fmtAmount,
  fmtCurrency,
  fmtShortDate,
  type SponsorStats,
} from '../lib/format.js';
import type { SponsorFilterState, SponsorRecord, SponsorSortKey } from '../types/like.js';

interface SponsorsSectionProps {
  sponsors: SponsorRecord[];
  stats: SponsorStats;
  filter: SponsorFilterState;
  onFilterChange: (next: SponsorFilterState) => void;
  loading: boolean;
  error: string | null;
  onOpenReward: () => void;
}

const SORT_OPTIONS: Array<{ value: SponsorSortKey; label: string }> = [
  { value: 'date-desc', label: '日期 新→旧' },
  { value: 'date-asc', label: '日期 旧→新' },
  { value: 'amount-desc', label: '金额 高→低' },
  { value: 'amount-asc', label: '金额 低→高' },
];

export function SponsorsSection({
  sponsors,
  stats,
  filter,
  onFilterChange,
  loading,
  error,
  onOpenReward,
}: SponsorsSectionProps) {
  const filtered = useMemo(() => filterAndSortSponsors(sponsors, filter), [sponsors, filter]);
  const filteredTotal = useMemo(
    () => filtered.reduce((sum, s) => sum + (Number.isFinite(Number(s.amount)) ? Number(s.amount) : 0), 0),
    [filtered],
  );
  const hasActiveFilter = Boolean(filter.q || filter.year);

  const yearOptions = useMemo(
    () => [{ value: '', label: '全部年份' }, ...stats.years.map((y) => ({ value: y, label: `${y} 年` }))],
    [stats.years],
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-[20px] font-bold text-[var(--orange-text-primary)]">赞赏名单</h1>
          <OrangeButton size="sm" variant="tonal" onClick={onOpenReward} className="shrink-0 gap-1.5">
            <HeartHandshake className="h-4 w-4" aria-hidden="true" />
            微信赞赏
          </OrangeButton>
        </div>
        <div className="like-num text-[12.5px] text-[var(--orange-text-secondary)]">
          {filtered.length} 人次 · 合计 {fmtCurrency(filteredTotal)}
          {stats.latestDate ? ` · 最近 ${fmtShortDate(stats.latestDate)}` : ''}
        </div>
      </div>

      {/* 筛选栏（外屏压缩为 2 行：搜索 / 年份+排序并排） */}
      <OrangeCard className="p-2.5 sm:p-3">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1fr)_130px_140px_auto]">
          <OrangeSearchBar
            value={filter.q}
            onChange={(q) => onFilterChange({ ...filter, q })}
            placeholder="搜索姓名或留言…"
            aria-label="搜索赞赏记录"
            size="sm"
            className="col-span-2 sm:col-span-1"
          />
          <OrangeSelect
            aria-label="按年份筛选"
            size="sm"
            value={filter.year}
            onValueChange={(year) => onFilterChange({ ...filter, year })}
            options={yearOptions}
          />
          <OrangeSelect
            aria-label="排序方式"
            size="sm"
            value={filter.sort}
            onValueChange={(sort) => onFilterChange({ ...filter, sort: sort as SponsorSortKey })}
            options={SORT_OPTIONS}
          />
          {hasActiveFilter && (
            <OrangeButton
              size="sm"
              variant="secondary"
              onClick={() => onFilterChange({ ...filter, q: '', year: '' })}
              className="col-span-2 gap-1.5 sm:col-span-1"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              重置
            </OrangeButton>
          )}
        </div>
      </OrangeCard>

      {error && <OrangeEmptyState title="加载失败" description={error} />}

      {!error && loading && (
        <OrangeAdaptiveColumns compactColumns={1} foldColumns={2} desktopColumns={3} ultrawideColumns={4} gap={12}>
          <OrangeSkeletonCard />
          <OrangeSkeletonCard />
          <OrangeSkeletonCard />
        </OrangeAdaptiveColumns>
      )}

      {!error && !loading && filtered.length === 0 && (
        <OrangeEmptyState
          title="暂无赞赏记录"
          description={hasActiveFilter ? '尝试调整搜索或年份' : undefined}
        />
      )}

      {!error && !loading && filtered.length > 0 && (
        <OrangeAdaptiveColumns
          compactColumns={1}
          foldColumns={2}
          desktopColumns={3}
          ultrawideColumns={4}
          gap={10}
          alignToHinge
          masonry
          getItemWeight={(idx) => {
            const msg = filtered[idx]?.message;
            return msg ? 1.65 + Math.min(2.2, msg.length / 26) : 1;
          }}
        >
          {filtered.map((sp) => (
            <OrangeCard key={sp.id} className="flex min-w-0 flex-col gap-2 px-3 py-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <OrangeAvatar name={sp.name} size="sm" />
                  <div className="min-w-0">
                    <div className="truncate text-[14px] font-semibold text-[var(--orange-text-primary)]">
                      {sp.name}
                    </div>
                    <div className="like-num text-[11px] text-[var(--orange-text-tertiary)]">
                      {fmtShortDate(sp.date)}
                    </div>
                  </div>
                </div>
                <OrangeTag tone="primary" size="md" className="like-num">
                  ¥{fmtAmount(sp.amount)}
                </OrangeTag>
              </div>
              {sp.message && (
                <p className="rounded-[8px] bg-[var(--orange-input-surface)] px-2.5 py-1.5 text-[12.5px] leading-relaxed text-[var(--orange-text-primary)]">
                  {sp.message}
                </p>
              )}
            </OrangeCard>
          ))}
        </OrangeAdaptiveColumns>
      )}
    </div>
  );
}
