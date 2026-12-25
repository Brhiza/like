import { ArrowRight, Crown, HeartHandshake, MessageCircle, Sparkles, Users } from 'lucide-react';
import {
  OrangeAdaptiveColumns,
  OrangeAvatar,
  OrangeButton,
  OrangeCard,
  OrangeSectionHeader,
} from 'orange-ui-web';
import {
  fmtAmount,
  fmtCurrency,
  fmtShortDate,
  type DonationStats,
  type SponsorMeta,
  type SponsorStats,
} from '../lib/format.js';
import type { DonationRecord, SponsorRecord } from '../types/like.js';
import type { SupportTab } from './SupportModal.js';

interface OverviewSectionProps {
  donationStats: DonationStats;
  sponsorStats: SponsorStats;
  sponsorMetaMap: Map<string, SponsorMeta>;
  recentDonations: DonationRecord[];
  recentSponsors: SponsorRecord[];
  loadingDonations: boolean;
  loadingSponsors: boolean;
  onOpenSupport: (tab: SupportTab) => void;
  onGoDonations: () => void;
  onGoSponsors: () => void;
  onPreviewDonation: (record: DonationRecord) => void;
  onSelectSponsor: (record: SponsorRecord) => void;
}

export function OverviewSection({
  donationStats,
  sponsorStats,
  sponsorMetaMap,
  recentDonations,
  recentSponsors,
  loadingDonations,
  loadingSponsors,
  onOpenSupport,
  onGoDonations,
  onGoSponsors,
  onPreviewDonation,
  onSelectSponsor,
}: OverviewSectionProps) {
  return (
    <div className="flex flex-col gap-3 sm:gap-5">
      {/* 抬头卡与简洁自述 */}
      <OrangeCard className="flex flex-col gap-2.5 p-3.5 sm:gap-3.5 sm:p-5">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3.5">
            <img
              src="/assets/avatar.webp"
              alt="李柯"
              width={56}
              height={56}
              fetchPriority="high"
              className="h-10 w-10 shrink-0 rounded-full object-cover ring-1 ring-[var(--orange-card-border)] sm:h-14 sm:w-14"
            />
            <h1 className="truncate text-[18px] font-bold leading-tight text-[var(--orange-text-primary)] sm:text-[20px]">
              李柯
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <OrangeButton
              size="sm"
              onClick={() => onOpenSupport('reward')}
              className="h-8 gap-1 px-2.5 text-[12px] sm:h-[var(--orange-control-h-sm)] sm:gap-1.5 sm:px-3 sm:text-[13px]"
            >
              <HeartHandshake className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
              <span className="sm:hidden">赞赏</span>
              <span className="hidden sm:inline">赞赏支持</span>
            </OrangeButton>
            <OrangeButton
              size="sm"
              variant="secondary"
              onClick={() => onOpenSupport('charity')}
              className="h-8 gap-1 px-2.5 text-[12px] sm:h-[var(--orange-control-h-sm)] sm:gap-1.5 sm:px-3 sm:text-[13px]"
            >
              <Users className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
              一起捐
            </OrangeButton>
            <OrangeButton
              size="sm"
              variant="secondary"
              onClick={() => onOpenSupport('wechat')}
              className="h-8 gap-1 px-2.5 text-[12px] sm:h-[var(--orange-control-h-sm)] sm:gap-1.5 sm:px-3 sm:text-[13px]"
            >
              <MessageCircle className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
              微信
            </OrangeButton>
          </div>
        </div>

        <p className="border-t border-[var(--orange-divider)] pt-2.5 text-[12.5px] leading-relaxed text-[var(--orange-text-secondary)] sm:pt-3 sm:text-[13px]">
          我是李柯，做一些免费公开的个人项目，也持续支持国内公益（捐赠仅面向国内项目）。欢迎通过微信交流反馈或推荐公益项目。
        </p>
      </OrangeCard>

      {/* 2 项核心紧凑指标 */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
        <OrangeCard
          clickable
          onClick={onGoDonations}
          className="flex min-w-0 flex-col gap-1 px-3 py-2.5 sm:gap-1.5 sm:px-4 sm:py-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-[12px] font-medium text-[var(--orange-text-secondary)]">
              累计公益
            </span>
            {!loadingDonations && (
              <span className="like-num shrink-0 rounded-full bg-[var(--orange-button-gray-fill)] px-1.5 py-0.5 text-[10.5px] font-medium text-[var(--orange-text-secondary)] sm:px-2 sm:text-[11px]">
                {donationStats.count} 份
              </span>
            )}
          </div>
          <span className="like-num whitespace-nowrap text-[19px] font-bold leading-tight tracking-tight text-[var(--orange-text-primary)] sm:text-[24px]">
            {loadingDonations ? '—' : fmtCurrency(donationStats.totalAmount)}
          </span>
        </OrangeCard>

        <OrangeCard
          clickable
          onClick={onGoSponsors}
          className="flex min-w-0 flex-col gap-1 px-3 py-2.5 sm:gap-1.5 sm:px-4 sm:py-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-[12px] font-medium text-[var(--orange-text-secondary)]">
              累计赞赏
            </span>
            {!loadingSponsors && (
              <span className="like-num shrink-0 rounded-full bg-[var(--orange-button-gray-fill)] px-1.5 py-0.5 text-[10.5px] font-medium text-[var(--orange-text-secondary)] sm:px-2 sm:text-[11px]">
                {sponsorStats.count} 人次
              </span>
            )}
          </div>
          <span className="like-num whitespace-nowrap text-[19px] font-bold leading-tight tracking-tight text-[var(--orange-text-primary)] sm:text-[24px]">
            {loadingSponsors ? '—' : fmtCurrency(sponsorStats.totalAmount)}
          </span>
        </OrangeCard>
      </div>

      {/* 近期动态（外屏上下各 3 条一屏全览；Fold 6 & 桌面双栏各 5 条等高齐平） */}
      <OrangeAdaptiveColumns
        compactColumns={1}
        foldColumns={2}
        desktopColumns={2}
        ultrawideColumns={2}
        gap={12}
        alignToHinge
      >
        <div className="flex h-full min-w-0 flex-col gap-1.5 sm:gap-2">
          <OrangeSectionHeader
            title="近期公益"
            count={donationStats.count}
            action={
              <button
                type="button"
                onClick={onGoDonations}
                className="inline-flex items-center gap-1 rounded px-1 py-0.5 text-[12px] font-medium text-[var(--orange-action-link)] hover:underline"
              >
                全部
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            }
          />
          <OrangeCard className="flex-1 divide-y divide-[var(--orange-divider)] p-0">
            {recentDonations.length === 0 ? (
              <div className="px-4 py-6 text-center text-[13px] text-[var(--orange-text-tertiary)]">
                {loadingDonations ? '加载中…' : '暂无公益记录'}
              </div>
            ) : (
              recentDonations.map((rec) => (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => onPreviewDonation(rec)}
                  className="flex min-h-[48px] w-full items-center justify-between gap-2.5 px-3 py-2 text-left transition-colors first:rounded-t-[inherit] last:rounded-b-[inherit] hover:bg-[var(--orange-hover-subtle)] sm:min-h-[60px] sm:gap-3 sm:px-4 sm:py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13.5px] font-medium text-[var(--orange-text-primary)] sm:text-[14px]">
                      {rec.project}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[var(--orange-text-secondary)] sm:mt-1 sm:text-[12px]">
                      <span className="like-num shrink-0">{fmtShortDate(rec.date)}</span>
                      <span className="shrink-0 text-[var(--orange-text-tertiary)]">·</span>
                      <span className="truncate">{rec.foundation}</span>
                    </div>
                  </div>
                  <span className="like-num shrink-0 text-[14px] font-semibold text-[var(--orange-text-primary)] sm:text-[15px]">
                    {rec.amount != null ? `¥${fmtAmount(rec.amount)}` : '物资'}
                  </span>
                </button>
              ))
            )}
          </OrangeCard>
        </div>

        <div className="flex h-full min-w-0 flex-col gap-1.5 sm:gap-2">
          <OrangeSectionHeader
            title="近期赞赏"
            count={sponsorStats.count}
            action={
              <button
                type="button"
                onClick={onGoSponsors}
                className="inline-flex items-center gap-1 rounded px-1 py-0.5 text-[12px] font-medium text-[var(--orange-action-link)] hover:underline"
              >
                全部
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            }
          />
          <OrangeCard className="flex-1 divide-y divide-[var(--orange-divider)] p-0">
            {recentSponsors.length === 0 ? (
              <div className="px-4 py-6 text-center text-[13px] text-[var(--orange-text-tertiary)]">
                {loadingSponsors ? '加载中…' : '暂无赞赏记录'}
              </div>
            ) : (
              recentSponsors.map((sp) => {
                const tier = sponsorMetaMap.get(sp.id)?.tier ?? 'kind';
                return (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => onSelectSponsor(sp)}
                    className="flex min-h-[48px] w-full items-center justify-between gap-2.5 px-3 py-2 text-left transition-colors first:rounded-t-[inherit] last:rounded-b-[inherit] hover:bg-[var(--orange-hover-subtle)] sm:min-h-[60px] sm:gap-3 sm:px-4 sm:py-2.5"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5">
                      <OrangeAvatar name={sp.name} size="sm" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="truncate text-[13.5px] font-medium text-[var(--orange-text-primary)] sm:text-[14px]">
                            {sp.name}
                          </span>
                          {tier === 'hall' && (
                            <Crown className="h-3 w-3 shrink-0 text-[var(--like-gold)]" aria-hidden="true" />
                          )}
                          {tier === 'star' && (
                            <Sparkles className="h-3 w-3 shrink-0 text-[var(--orange-primary)]" aria-hidden="true" />
                          )}
                        </div>
                        {sp.message && (
                          <div className="mt-0.5 truncate text-[11px] text-[var(--orange-text-secondary)] sm:text-[12px]">
                            {sp.message}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end">
                      <span
                        className={`like-num text-[13.5px] font-semibold sm:text-[14px] ${
                          tier === 'hall' ? 'text-[var(--like-gold)]' : 'text-[var(--orange-primary)]'
                        }`}
                      >
                        ¥{fmtAmount(sp.amount)}
                      </span>
                      <span className="like-num text-[10.5px] text-[var(--orange-text-tertiary)] sm:text-[11px]">
                        {fmtShortDate(sp.date)}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </OrangeCard>
        </div>
      </OrangeAdaptiveColumns>
    </div>
  );
}
