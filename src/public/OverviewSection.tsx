import { ArrowRight, HeartHandshake, Mail, Users } from 'lucide-react';
import {
  OrangeAdaptiveColumns,
  OrangeAvatar,
  OrangeBarChart,
  OrangeButton,
  OrangeCard,
  OrangeDonutChart,
  OrangeMetricCard,
  OrangeSectionHeader,
  OrangeTag,
} from 'orange-ui-web';
import {
  CHANNEL_LABELS,
  fmtAmount,
  fmtCurrency,
  fmtShortDate,
  inferChannel,
  type DonationStats,
  type SponsorStats,
} from '../lib/format.js';
import type { ChannelKey, DonationRecord, SponsorRecord } from '../types/like.js';
import type { SupportTab } from './SupportModal.js';

interface OverviewSectionProps {
  donationStats: DonationStats;
  sponsorStats: SponsorStats;
  recentDonations: DonationRecord[];
  recentSponsors: SponsorRecord[];
  loadingDonations: boolean;
  loadingSponsors: boolean;
  onOpenSupport: (tab: SupportTab) => void;
  onSelectDonationYear: (year: string) => void;
  onSelectDonationChannel: (channel: ChannelKey) => void;
  onGoDonations: () => void;
  onGoSponsors: () => void;
  onPreviewDonation: (record: DonationRecord) => void;
}

const CHANNEL_TONE = {
  txgy: 'warning',
  xwgc: 'success',
  other: 'primary',
} as const;

export function OverviewSection({
  donationStats,
  sponsorStats,
  recentDonations,
  recentSponsors,
  loadingDonations,
  loadingSponsors,
  onOpenSupport,
  onSelectDonationYear,
  onSelectDonationChannel,
  onGoDonations,
  onGoSponsors,
  onPreviewDonation,
}: OverviewSectionProps) {
  const yearBarData = donationStats.yearSeries.map((item) => ({
    id: item.year,
    label: item.year,
    value: Math.round(item.amount),
  }));

  const channelDonutData = donationStats.channelSeries.map((item) => ({
    id: item.channel,
    label: item.label,
    value: Math.round(item.amount),
    color: item.color,
  }));

  return (
    <div className="flex flex-col gap-5">
      {/* 精简抬头卡 */}
      <OrangeCard className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex min-w-0 items-center gap-3.5">
          <img
            src="/assets/avatar.webp"
            alt="李柯"
            width={56}
            height={56}
            fetchPriority="high"
            className="h-14 w-14 shrink-0 rounded-full object-cover ring-1 ring-[var(--orange-card-border)]"
          />
          <div className="min-w-0">
            <h1 className="text-[20px] font-bold leading-tight text-[var(--orange-text-primary)]">
              李柯
            </h1>
            <p className="mt-1 text-[13px] text-[var(--orange-text-secondary)]">
              公益档案 · 免费开源项目
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <OrangeButton size="sm" onClick={() => onOpenSupport('reward')} className="gap-1.5">
            <HeartHandshake className="h-4 w-4" aria-hidden="true" />
            赞赏支持
          </OrangeButton>
          <OrangeButton
            size="sm"
            variant="secondary"
            onClick={() => onOpenSupport('charity')}
            className="gap-1.5"
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            一起捐
          </OrangeButton>
          <a
            href="mailto:brhiza@qq.com"
            aria-label="发送邮件联系李柯"
            title="brhiza@qq.com"
            className="orange-press-button inline-flex h-[var(--orange-control-h-sm)] w-[var(--orange-control-h-sm)] items-center justify-center rounded-[11px] bg-[var(--orange-button-gray-fill)] text-[var(--orange-text-secondary)] hover:text-[var(--orange-text-primary)]"
          >
            <Mail className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </OrangeCard>

      {/* 4 项核心指标 */}
      <OrangeAdaptiveColumns compactColumns={2} foldColumns={2} desktopColumns={4} ultrawideColumns={4} gap={12}>
        <OrangeMetricCard
          label="累计公益"
          value={loadingDonations ? '—' : fmtCurrency(donationStats.totalAmount)}
          delta={loadingDonations ? undefined : `${donationStats.count} 份证书`}
          clickable
          onClick={onGoDonations}
        />
        <OrangeMetricCard
          label="累计赞赏"
          value={loadingSponsors ? '—' : fmtCurrency(sponsorStats.totalAmount)}
          delta={loadingSponsors ? undefined : `${sponsorStats.count} 人次`}
          clickable
          onClick={onGoSponsors}
        />
        <OrangeMetricCard
          label="覆盖项目"
          value={loadingDonations ? '—' : String(donationStats.projectCount)}
          delta={loadingDonations ? undefined : `${donationStats.foundationCount} 家基金会`}
        />
        <OrangeMetricCard
          label="坚持周期"
          value={loadingDonations ? '—' : donationStats.yearSpanText}
          delta={loadingDonations ? undefined : `${donationStats.years.length} 个年度`}
        />
      </OrangeAdaptiveColumns>

      {/* 双栏统计图 */}
      <OrangeAdaptiveColumns
        compactColumns={1}
        foldColumns={2}
        desktopColumns={2}
        ultrawideColumns={2}
        gap={12}
        alignToHinge
      >
        <div className="flex h-full min-w-0 flex-col gap-2">
          <OrangeSectionHeader title="年度公益金额" count="点击年份筛选" />
          <OrangeBarChart
            data={yearBarData}
            unit=" 元"
            height={176}
            aria-label="年度公益捐赠金额柱状图"
            onSelect={(datum) => onSelectDonationYear(datum.id)}
            className="flex-1"
          />
        </div>
        <div className="flex h-full min-w-0 flex-col gap-2">
          <OrangeSectionHeader title="公益渠道分布" count="点击渠道筛选" />
          <OrangeDonutChart
            data={channelDonutData}
            centerValue={loadingDonations ? '—' : String(donationStats.count)}
            centerLabel="份证书"
            size={140}
            aria-label="公益捐赠渠道占比环形图"
            onSelect={(seg) => onSelectDonationChannel(seg.id as ChannelKey)}
            className="flex-1 items-center"
          />
        </div>
      </OrangeAdaptiveColumns>

      {/* 最新动态双栏速览（各 5 条，等高齐平） */}
      <OrangeAdaptiveColumns
        compactColumns={1}
        foldColumns={2}
        desktopColumns={2}
        ultrawideColumns={2}
        gap={12}
        alignToHinge
      >
        <div className="flex h-full min-w-0 flex-col gap-2">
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
              <div className="px-4 py-8 text-center text-[13px] text-[var(--orange-text-tertiary)]">
                {loadingDonations ? '加载中…' : '暂无公益记录'}
              </div>
            ) : (
              recentDonations.map((rec) => {
                const ch = inferChannel(rec.image);
                return (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => onPreviewDonation(rec)}
                    className="flex min-h-[60px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors first:rounded-t-[inherit] last:rounded-b-[inherit] hover:bg-[var(--orange-hover-subtle)]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-[14px] font-medium text-[var(--orange-text-primary)]">
                          {rec.project}
                        </span>
                        <OrangeTag tone={CHANNEL_TONE[ch]} size="sm">
                          {CHANNEL_LABELS[ch]}
                        </OrangeTag>
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-[12px] text-[var(--orange-text-secondary)]">
                        <span className="like-num shrink-0">{fmtShortDate(rec.date)}</span>
                        <span className="truncate">{rec.foundation}</span>
                      </div>
                    </div>
                    <span className="like-num shrink-0 text-[15px] font-semibold text-[var(--orange-text-primary)]">
                      {rec.amount != null ? `¥${fmtAmount(rec.amount)}` : '物资'}
                    </span>
                  </button>
                );
              })
            )}
          </OrangeCard>
        </div>

        <div className="flex h-full min-w-0 flex-col gap-2">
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
              <div className="px-4 py-8 text-center text-[13px] text-[var(--orange-text-tertiary)]">
                {loadingSponsors ? '加载中…' : '暂无赞赏记录'}
              </div>
            ) : (
              recentSponsors.map((sp) => (
                <div key={sp.id} className="flex min-h-[60px] items-center justify-between gap-3 px-4 py-2.5">
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <OrangeAvatar name={sp.name} size="sm" />
                    <div className="min-w-0">
                      <div className="truncate text-[14px] font-medium text-[var(--orange-text-primary)]">
                        {sp.name}
                      </div>
                      {sp.message && (
                        <div className="mt-0.5 truncate text-[12px] text-[var(--orange-text-secondary)]">
                          {sp.message}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end">
                    <span className="like-num text-[14px] font-semibold text-[var(--orange-primary)]">
                      ¥{fmtAmount(sp.amount)}
                    </span>
                    <span className="like-num text-[11px] text-[var(--orange-text-tertiary)]">
                      {fmtShortDate(sp.date)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </OrangeCard>
        </div>
      </OrangeAdaptiveColumns>
    </div>
  );
}
