import { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Crown,
  HeartHandshake,
  Maximize2,
  MessageCircle,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  OrangeAdaptiveColumns,
  OrangeAvatar,
  OrangeButton,
  OrangeCard,
  OrangeSectionHeader,
  OrangeSegmentedTabs,
  OrangeTag,
  useOrangeWindow,
  type OrangeMediaItem,
} from 'orange-ui-web';
import { PROJECTS } from '../data/projects.js';
import {
  assetUrl,
  fmtAmount,
  fmtCurrency,
  fmtShortDate,
  type DonationStats,
  type SponsorMeta,
  type SponsorStats,
  type TopSponsorItem,
} from '../lib/format.js';
import type { DonationRecord, SponsorRecord } from '../types/like.js';
import { SUPPORT_META, SUPPORT_TAB_OPTIONS, type SupportTab } from './SupportModal.js';
import { TopSponsorsStrip } from './TopSponsorsStrip.js';

interface OverviewSectionProps {
  donationStats: DonationStats;
  sponsorStats: SponsorStats;
  sponsorMetaMap: Map<string, SponsorMeta>;
  topSponsors: TopSponsorItem[];
  recentDonations: DonationRecord[];
  recentSponsors: SponsorRecord[];
  loadingDonations: boolean;
  loadingSponsors: boolean;
  onOpenSupport: (tab: SupportTab) => void;
  onGoDonations: () => void;
  onGoSponsors: () => void;
  onGoProjects: () => void;
  onPreviewDonation: (record: DonationRecord) => void;
  onPreviewImage: (item: OrangeMediaItem) => void;
  onSelectSponsor: (record: SponsorRecord) => void;
}

export function OverviewSection({
  donationStats,
  sponsorStats,
  sponsorMetaMap,
  topSponsors,
  recentDonations,
  recentSponsors,
  loadingDonations,
  loadingSponsors,
  onOpenSupport,
  onGoDonations,
  onGoSponsors,
  onGoProjects,
  onPreviewDonation,
  onPreviewImage,
  onSelectSponsor,
}: OverviewSectionProps) {
  const win = useOrangeWindow();
  const isPhone = win.formFactor === 'phone';
  const isFold = win.formFactor === 'fold-inner';

  const [qrTab, setQrTab] = useState<SupportTab>('reward');
  const currentQr = SUPPORT_META[qrTab];

  const renderRecentLists = (showThumb: boolean, showSerial: boolean) => (
    <OrangeAdaptiveColumns
      compactColumns={1}
      foldColumns={2}
      desktopColumns={2}
      ultrawideColumns={2}
      gap={isPhone || isFold ? 12 : 16}
      breakpointMode="window"
      equalHeight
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
        <OrangeCard className="flex flex-1 flex-col divide-y divide-[var(--orange-divider)] p-0">
          {recentDonations.length === 0 ? (
            <div className="flex flex-1 items-center justify-center px-4 py-6 text-center text-[13px] text-[var(--orange-text-tertiary)]">
              {loadingDonations ? '加载中…' : '暂无公益记录'}
            </div>
          ) : (
            recentDonations.map((rec) => (
              <button
                key={rec.id}
                type="button"
                onClick={() => onPreviewDonation(rec)}
                className="flex min-h-[48px] w-full flex-1 items-center justify-between gap-2.5 px-3 py-2 text-left transition-colors first:rounded-t-[inherit] last:rounded-b-[inherit] hover:bg-[var(--orange-hover-subtle)] sm:min-h-[58px] sm:gap-3 sm:px-4 sm:py-2.5"
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  {showThumb && (
                    <img
                      src={assetUrl(rec.image)}
                      alt=""
                      loading="lazy"
                      width={28}
                      height={38}
                      className="like-cert-thumb h-[38px] w-[28px] shrink-0 rounded-[4px] border border-[var(--orange-card-border)] bg-[var(--orange-input-surface)] object-cover"
                    />
                  )}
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
        <OrangeCard className="flex flex-1 flex-col divide-y divide-[var(--orange-divider)] p-0">
          {recentSponsors.length === 0 ? (
            <div className="flex flex-1 items-center justify-center px-4 py-6 text-center text-[13px] text-[var(--orange-text-tertiary)]">
              {loadingSponsors ? '加载中…' : '暂无赞赏记录'}
            </div>
          ) : (
            recentSponsors.map((sp) => {
              const meta = sponsorMetaMap.get(sp.id);
              const tier = meta?.tier ?? 'kind';
              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => onSelectSponsor(sp)}
                  className="flex min-h-[48px] w-full flex-1 items-center justify-between gap-3 px-3 py-2 text-left transition-colors first:rounded-t-[inherit] last:rounded-b-[inherit] hover:bg-[var(--orange-hover-subtle)] sm:min-h-[58px] sm:gap-3.5 sm:px-4 sm:py-2.5"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5">
                    <OrangeAvatar name={sp.name} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate text-[13.5px] font-medium text-[var(--orange-text-primary)] sm:text-[14px]">
                          {sp.name}
                        </span>
                        {tier === 'hall' && (
                          <Crown className="h-3 w-3 shrink-0 text-[var(--like-gold)]" aria-hidden="true" />
                        )}
                        {tier === 'star' && (
                          <Sparkles className="h-3 w-3 shrink-0 text-[var(--orange-primary)]" aria-hidden="true" />
                        )}
                        {showSerial && meta?.serialLabel && (
                          <span className="like-mono shrink-0 text-[10.5px] text-[var(--orange-text-secondary)]/85">
                            {meta.serialLabel}
                          </span>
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
  );

  const renderProjectsGrid = (colsClass: string) => (
    <section className="flex flex-col gap-2">
      <OrangeSectionHeader
        title="个人项目"
        count={PROJECTS.length}
        action={
          <button
            type="button"
            onClick={onGoProjects}
            className="inline-flex items-center gap-1 rounded px-1 py-0.5 text-[12px] font-medium text-[var(--orange-action-link)] hover:underline"
          >
            全部
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        }
      />
      <div className={`grid gap-3 ${colsClass}`}>
        {PROJECTS.map((item) => (
          <a
            key={item.id}
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="orange-press-card group flex h-full min-w-0 flex-col justify-between gap-2.5 rounded-[var(--orange-radius-card)] border border-[var(--orange-card-border)] bg-[var(--orange-card-surface)] p-3.5 transition-colors hover:bg-[var(--orange-card-hover)]/35"
          >
            <div className="flex flex-col gap-1.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-[14.5px] font-semibold text-[var(--orange-text-primary)]">
                    {item.name}
                  </div>
                  <div className="like-mono truncate text-[11px] text-[var(--orange-text-tertiary)]">
                    {item.domain}
                  </div>
                </div>
                <ArrowUpRight
                  className="h-4 w-4 shrink-0 text-[var(--orange-text-tertiary)] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[var(--orange-primary)]"
                  aria-hidden="true"
                />
              </div>
              <p className="line-clamp-2 text-[12.5px] leading-relaxed text-[var(--orange-text-secondary)]">
                {item.description}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <OrangeTag tone="primary" size="sm">
                {item.category}
              </OrangeTag>
            </div>
          </a>
        ))}
      </div>
    </section>
  );

  // 1. 手机外屏：严格保持一屏极简（抬头 + 3 按钮 + 2 指标 + 近期 3+3）
  if (isPhone) {
    return (
      <div className="flex flex-col gap-3">
        <OrangeCard className="flex flex-col gap-2.5 p-3.5">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <img
                src="/assets/avatar.webp"
                alt="李柯"
                width={40}
                height={40}
                fetchPriority="high"
                className="h-10 w-10 shrink-0 rounded-full object-cover ring-1 ring-[var(--orange-card-border)]"
              />
              <h1 className="truncate text-[18px] font-bold leading-tight text-[var(--orange-text-primary)]">
                李柯
              </h1>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <OrangeButton
                size="sm"
                onClick={() => onOpenSupport('reward')}
                className="h-8 gap-1 px-2.5 text-[12px]"
              >
                <HeartHandshake className="h-3.5 w-3.5" aria-hidden="true" />
                赞赏
              </OrangeButton>
              <OrangeButton
                size="sm"
                variant="secondary"
                onClick={() => onOpenSupport('charity')}
                className="h-8 gap-1 px-2.5 text-[12px]"
              >
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                一起捐
              </OrangeButton>
              <OrangeButton
                size="sm"
                variant="secondary"
                onClick={() => onOpenSupport('wechat')}
                className="h-8 gap-1 px-2.5 text-[12px]"
              >
                <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                微信
              </OrangeButton>
            </div>
          </div>

          <p className="border-t border-[var(--orange-divider)] pt-2.5 text-[12.5px] leading-relaxed text-[var(--orange-text-secondary)]">
            做一些免费公开的个人项目，持续支持国内公益（仅限国内）。欢迎微信交流反馈或推荐项目。
          </p>
        </OrangeCard>

        <div className="grid grid-cols-2 gap-2.5">
          <OrangeCard
            clickable
            onClick={onGoDonations}
            className="flex min-w-0 flex-col gap-1 px-3 py-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-[12px] font-medium text-[var(--orange-text-secondary)]">
                累计公益
              </span>
              {!loadingDonations && (
                <span className="like-num shrink-0 rounded-full bg-[var(--orange-button-gray-fill)] px-1.5 py-0.5 text-[10.5px] font-medium text-[var(--orange-text-secondary)]">
                  {donationStats.count} 份
                </span>
              )}
            </div>
            <span className="like-num whitespace-nowrap text-[19px] font-bold leading-tight tracking-tight text-[var(--orange-text-primary)]">
              {loadingDonations ? '—' : fmtCurrency(donationStats.totalAmount)}
            </span>
          </OrangeCard>

          <OrangeCard
            clickable
            onClick={onGoSponsors}
            className="flex min-w-0 flex-col gap-1 px-3 py-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-[12px] font-medium text-[var(--orange-text-secondary)]">
                累计赞赏
              </span>
              {!loadingSponsors && (
                <span className="like-num shrink-0 rounded-full bg-[var(--orange-button-gray-fill)] px-1.5 py-0.5 text-[10.5px] font-medium text-[var(--orange-text-secondary)]">
                  {sponsorStats.count} 人次
                </span>
              )}
            </div>
            <span className="like-num whitespace-nowrap text-[19px] font-bold leading-tight tracking-tight text-[var(--orange-primary)]">
              {loadingSponsors ? '—' : fmtCurrency(sponsorStats.totalAmount)}
            </span>
          </OrangeCard>
        </div>

        {renderRecentLists(false, false)}
      </div>
    );
  }

  // 2. 折叠屏展开态：铰链对称 Bento（左档案 + 右双指标）+ 近期 4+4 + 特别鸣谢 3 列 + 项目 2×3
  if (isFold) {
    return (
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 items-stretch gap-3">
          <OrangeCard className="flex h-full min-w-0 flex-col justify-between gap-3 p-4">
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center gap-3">
                <img
                  src="/assets/avatar.webp"
                  alt="李柯"
                  width={48}
                  height={48}
                  fetchPriority="high"
                  className="h-12 w-12 shrink-0 rounded-full object-cover ring-1 ring-[var(--orange-card-border)]"
                />
                <h1 className="truncate text-[19px] font-bold leading-tight text-[var(--orange-text-primary)]">
                  李柯
                </h1>
              </div>
              <p className="text-[12.5px] leading-relaxed text-[var(--orange-text-secondary)]">
                做一些免费公开的个人项目，持续支持国内公益（仅限国内）。欢迎微信交流反馈或推荐项目。
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <OrangeButton size="sm" onClick={() => onOpenSupport('reward')} className="gap-1">
                <HeartHandshake className="h-3.5 w-3.5" aria-hidden="true" />
                赞赏
              </OrangeButton>
              <OrangeButton
                size="sm"
                variant="secondary"
                onClick={() => onOpenSupport('charity')}
                className="gap-1"
              >
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                一起捐
              </OrangeButton>
              <OrangeButton
                size="sm"
                variant="secondary"
                onClick={() => onOpenSupport('wechat')}
                className="gap-1"
              >
                <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                微信
              </OrangeButton>
            </div>
          </OrangeCard>

          <div className="grid grid-rows-2 gap-3">
            <OrangeCard
              clickable
              onClick={onGoDonations}
              className="flex h-full min-w-0 flex-col justify-center gap-1.5 px-4 py-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-medium text-[var(--orange-text-secondary)]">
                  累计公益
                </span>
                {!loadingDonations && (
                  <span className="like-num rounded-full bg-[var(--orange-button-gray-fill)] px-2 py-0.5 text-[11px] font-medium text-[var(--orange-text-secondary)]">
                    {donationStats.count} 份
                  </span>
                )}
              </div>
              <span className="like-num whitespace-nowrap text-[24px] font-bold leading-tight tracking-tight text-[var(--orange-text-primary)]">
                {loadingDonations ? '—' : fmtCurrency(donationStats.totalAmount)}
              </span>
            </OrangeCard>

            <OrangeCard
              clickable
              onClick={onGoSponsors}
              className="flex h-full min-w-0 flex-col justify-center gap-1.5 px-4 py-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-medium text-[var(--orange-text-secondary)]">
                  累计赞赏
                </span>
                {!loadingSponsors && (
                  <span className="like-num rounded-full bg-[var(--orange-button-gray-fill)] px-2 py-0.5 text-[11px] font-medium text-[var(--orange-text-secondary)]">
                    {sponsorStats.count} 人次
                  </span>
                )}
              </div>
              <span className="like-num whitespace-nowrap text-[24px] font-bold leading-tight tracking-tight text-[var(--orange-primary)]">
                {loadingSponsors ? '—' : fmtCurrency(sponsorStats.totalAmount)}
              </span>
            </OrangeCard>
          </div>
        </div>

        {renderRecentLists(true, false)}

        {!loadingSponsors && topSponsors.length > 0 && (
          <TopSponsorsStrip
            topSponsors={topSponsors}
            metaMap={sponsorMetaMap}
            onSelectSponsor={onSelectSponsor}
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
        )}

        {renderProjectsGrid('grid-cols-2')}
      </div>
    );
  }

  // 3. 电脑/宽屏：饱满 Bento 仪表盘（Hero 档案双指标 + 扫码直达 + 特别鸣谢 + 近期 5+5 + 项目 3×2）
  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 items-stretch gap-4 min-[1040px]:grid-cols-[minmax(0,1fr)_328px]">
        <OrangeCard className="flex h-full min-w-0 flex-col justify-between gap-4 p-5">
          <div className="flex items-start gap-4">
            <img
              src="/assets/avatar.webp"
              alt="李柯"
              width={56}
              height={56}
              fetchPriority="high"
              className="h-14 w-14 shrink-0 rounded-full object-cover ring-1 ring-[var(--orange-card-border)]"
            />
            <div className="min-w-0 flex-1">
              <h1 className="text-[22px] font-bold leading-tight text-[var(--orange-text-primary)]">
                李柯
              </h1>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-[var(--orange-text-secondary)]">
                做一些免费公开的个人项目，持续支持国内公益（仅限国内）。欢迎扫码交流反馈或推荐项目。
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onGoDonations}
              className="orange-press-card group flex min-w-0 flex-col gap-1 rounded-[14px] border border-[var(--orange-card-border)] bg-[var(--orange-input-surface)]/65 px-4 py-3 text-left transition-colors hover:border-[var(--orange-primary)]/40 hover:bg-[var(--orange-hover-subtle)]"
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-[12.5px] font-medium text-[var(--orange-text-secondary)]">
                  累计公益
                </span>
                <ArrowUpRight
                  className="h-4 w-4 shrink-0 text-[var(--orange-text-tertiary)] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[var(--orange-primary)]"
                  aria-hidden="true"
                />
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                <span className="like-num whitespace-nowrap text-[24px] font-bold leading-tight tracking-tight text-[var(--orange-text-primary)]">
                  {loadingDonations ? '—' : fmtCurrency(donationStats.totalAmount)}
                </span>
                {!loadingDonations && (
                  <span className="like-num text-[11.5px] font-medium text-[var(--orange-text-tertiary)]">
                    {donationStats.count} 份证书
                  </span>
                )}
              </div>
            </button>

            <button
              type="button"
              onClick={onGoSponsors}
              className="orange-press-card group flex min-w-0 flex-col gap-1 rounded-[14px] border border-[var(--orange-card-border)] bg-[var(--orange-input-surface)]/65 px-4 py-3 text-left transition-colors hover:border-[var(--orange-primary)]/40 hover:bg-[var(--orange-hover-subtle)]"
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-[12.5px] font-medium text-[var(--orange-text-secondary)]">
                  累计赞赏
                </span>
                <ArrowUpRight
                  className="h-4 w-4 shrink-0 text-[var(--orange-text-tertiary)] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[var(--orange-primary)]"
                  aria-hidden="true"
                />
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                <span className="like-num whitespace-nowrap text-[24px] font-bold leading-tight tracking-tight text-[var(--orange-primary)]">
                  {loadingSponsors ? '—' : fmtCurrency(sponsorStats.totalAmount)}
                </span>
                {!loadingSponsors && (
                  <span className="like-num text-[11.5px] font-medium text-[var(--orange-text-tertiary)]">
                    {sponsorStats.count} 人次
                  </span>
                )}
              </div>
            </button>
          </div>
        </OrangeCard>

        <OrangeCard className="flex h-full min-w-0 flex-col justify-between gap-3 p-4">
          <OrangeSegmentedTabs
            aria-label="选择支持二维码"
            value={qrTab}
            onValueChange={(v) => setQrTab(v as SupportTab)}
            options={SUPPORT_TAB_OPTIONS}
            size="sm"
            accentSelected
            className="w-full"
          />
          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={() =>
                onPreviewImage({
                  id: qrTab,
                  src: currentQr.image,
                  alt: `${currentQr.title}二维码`,
                  caption: currentQr.note,
                })
              }
              aria-label={`放大查看${currentQr.title}二维码`}
              className="orange-press-card flex h-[104px] w-[104px] shrink-0 items-center justify-center overflow-hidden rounded-[12px] border border-[var(--orange-card-border)] bg-white p-1.5 shadow-xs"
            >
              <img
                src={currentQr.image}
                alt={`${currentQr.title}二维码`}
                className="h-full w-full object-contain"
              />
            </button>
            <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
              <div className="text-[14.5px] font-semibold text-[var(--orange-text-primary)]">
                {currentQr.title}
              </div>
              <p className="text-[12px] leading-snug text-[var(--orange-text-secondary)]">
                {currentQr.shortNote}
              </p>
              <OrangeButton
                size="xs"
                variant="secondary"
                onClick={() =>
                  onPreviewImage({
                    id: qrTab,
                    src: currentQr.image,
                    alt: `${currentQr.title}二维码`,
                    caption: currentQr.note,
                  })
                }
                className="mt-1 gap-1"
              >
                <Maximize2 className="h-3 w-3" aria-hidden="true" />
                放大扫码
              </OrangeButton>
            </div>
          </div>
        </OrangeCard>
      </div>

      {!loadingSponsors && topSponsors.length > 0 && (
        <TopSponsorsStrip
          topSponsors={topSponsors}
          metaMap={sponsorMetaMap}
          onSelectSponsor={onSelectSponsor}
          action={
            <button
              type="button"
              onClick={onGoSponsors}
              className="inline-flex items-center gap-1 rounded px-1 py-0.5 text-[12px] font-medium text-[var(--orange-action-link)] hover:underline"
            >
              全部 {sponsorStats.count} 人次
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          }
        />
      )}

      {renderRecentLists(true, true)}

      {renderProjectsGrid('grid-cols-2 min-[1040px]:grid-cols-3')}
    </div>
  );
}
