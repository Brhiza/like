import { useMemo } from 'react';
import { Crown, HeartHandshake, RotateCcw, Sparkles } from 'lucide-react';
import {
  OrangeAdaptiveColumns,
  OrangeAvatar,
  OrangeButton,
  OrangeCard,
  OrangeEmptyState,
  OrangeSearchBar,
  OrangeSelect,
  OrangeSkeletonCard,
} from 'orange-ui-web';
import {
  filterAndSortSponsors,
  fmtAmount,
  fmtCurrency,
  fmtShortDate,
  type SponsorMeta,
  type SponsorStats,
  type TopSponsorItem,
} from '../lib/format.js';
import type { SponsorFilterState, SponsorRecord, SponsorSortKey } from '../types/like.js';

interface SponsorsSectionProps {
  sponsors: SponsorRecord[];
  stats: SponsorStats;
  metaMap: Map<string, SponsorMeta>;
  topSponsors: TopSponsorItem[];
  filter: SponsorFilterState;
  onFilterChange: (next: SponsorFilterState) => void;
  loading: boolean;
  error: string | null;
  onOpenReward: () => void;
  onSelectSponsor: (record: SponsorRecord) => void;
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
  metaMap,
  topSponsors,
  filter,
  onFilterChange,
  loading,
  error,
  onOpenReward,
  onSelectSponsor,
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

      {/* 特别鸣谢荣耀展区（筛选或搜索时隐藏，让结果优先露面） */}
      {!error && !loading && !hasActiveFilter && topSponsors.length > 0 && (
        <section className="flex flex-col gap-2">
          <div className="flex items-center gap-1.5 px-0.5 text-[13px] font-semibold text-[var(--like-gold)]">
            <Crown className="h-3.5 w-3.5" aria-hidden="true" />
            <span>特别鸣谢</span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-2.5">
            {topSponsors.map((item, idx) => {
              const featMeta = metaMap.get(item.featuredRecord.id);
              const isFirst = idx === 0;
              return (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => onSelectSponsor(item.featuredRecord)}
                  className={`orange-press-card like-sponsor-hall flex min-w-0 flex-col gap-2 rounded-[var(--orange-radius-card)] px-3 py-2.5 text-left transition-colors ${
                    isFirst ? 'col-span-2 sm:col-span-1' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="like-num inline-flex items-center gap-1 rounded-full bg-[var(--like-gold-accent)]/18 px-1.5 py-0.5 text-[10.5px] font-bold text-[var(--like-gold)]">
                      {isFirst && <Crown className="h-3 w-3" aria-hidden="true" />}
                      #{idx + 1}
                    </span>
                    <span className="like-mono text-[10.5px] text-[var(--orange-text-tertiary)]">
                      {item.count > 1 ? `累计 ${item.count} 次` : featMeta?.serialLabel ?? ''}
                    </span>
                  </div>
                  <div
                    className={`flex gap-2 ${
                      isFirst
                        ? 'items-center justify-between'
                        : 'flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-2'
                    }`}
                  >
                    <div className="flex w-full min-w-0 flex-1 items-center gap-2">
                      <div className="shrink-0 rounded-full ring-2 ring-[var(--like-gold-accent)]/75">
                        <OrangeAvatar name={item.name} size="sm" />
                      </div>
                      <span className="truncate text-[14px] font-bold text-[var(--orange-text-primary)]">
                        {item.name}
                      </span>
                    </div>
                    <span
                      className={`like-num shrink-0 font-bold text-[var(--like-gold)] ${
                        isFirst ? 'text-[15.5px]' : 'text-[15px] pl-10 sm:pl-0'
                      }`}
                    >
                      ¥{fmtAmount(item.totalAmount)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 筛选栏（外屏压缩为 2 行：搜索 / 年份+排序并排） */}
      <OrangeCard className="p-2.5 sm:p-3">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1fr)_130px_140px_auto]">
          <OrangeSearchBar
            value={filter.q}
            onChange={(q) => onFilterChange({ ...filter, q })}
            placeholder="输入昵称查找你的致谢卡…"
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
          {filtered.map((sp) => {
            const meta = metaMap.get(sp.id);
            const tier = meta?.tier ?? 'kind';
            const ringClass =
              tier === 'hall'
                ? 'ring-2 ring-[var(--like-gold-accent)]/60'
                : tier === 'star'
                  ? 'ring-2 ring-[var(--orange-primary)]/40'
                  : '';
            const badgeClass =
              tier === 'hall'
                ? 'bg-[var(--like-gold-accent)]/18 text-[var(--like-gold)]'
                : tier === 'star'
                  ? 'bg-[var(--orange-primary)]/14 text-[var(--orange-primary)]'
                  : 'bg-[var(--orange-primary)]/10 text-[var(--orange-primary)]';

            return (
              <button
                key={sp.id}
                type="button"
                onClick={() => onSelectSponsor(sp)}
                className={`orange-press-card like-sponsor-${tier} flex min-w-0 flex-col gap-2 rounded-[var(--orange-radius-card)] px-3 py-2.5 text-left transition-colors`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <div className={`shrink-0 rounded-full ${ringClass}`}>
                      <OrangeAvatar name={sp.name} size="sm" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate text-[14px] font-semibold text-[var(--orange-text-primary)]">
                          {sp.name}
                        </span>
                        {meta && meta.supportCount > 1 && (
                          <span className="like-num shrink-0 rounded-full bg-[var(--orange-primary)]/12 px-1.5 py-0 text-[10px] font-semibold leading-[16px] text-[var(--orange-primary)]">
                            ×{meta.supportCount}
                          </span>
                        )}
                      </div>
                      <div className="like-mono text-[10.5px] text-[var(--orange-text-secondary)]/85">
                        {meta?.serialLabel ? `${meta.serialLabel} · ` : ''}
                        {fmtShortDate(sp.date)}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`like-num inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[12.5px] font-bold ${badgeClass}`}
                  >
                    {tier === 'hall' && <Crown className="h-3 w-3" aria-hidden="true" />}
                    {tier === 'star' && <Sparkles className="h-3 w-3" aria-hidden="true" />}
                    ¥{fmtAmount(sp.amount)}
                  </span>
                </div>
                {sp.message && (
                  <p className="like-sponsor-quote w-full rounded-[8px] px-2.5 py-1.5 text-[12.5px] leading-relaxed text-[var(--orange-text-primary)]">
                    {sp.message}
                  </p>
                )}
              </button>
            );
          })}
        </OrangeAdaptiveColumns>
      )}
    </div>
  );
}
