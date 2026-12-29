import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react';
import { ChevronLeft, ChevronRight, Crown, Shuffle, Sparkles } from 'lucide-react';
import { OrangeAvatar, OrangeCard, OrangeSectionHeader } from 'orange-ui-web';
import { assetUrl, fmtAmount, fmtShortDate, type SponsorMeta } from '../lib/format.js';
import {
  LANE_STAGGER_PX,
  buildWallLanes,
  pickRandomScrollLeft,
  type WallItem,
} from '../lib/wall.js';
import type { DonationRecord, SponsorRecord } from '../types/like.js';

interface DanmakuWallProps {
  donations: DonationRecord[];
  sponsors: SponsorRecord[];
  sponsorMetaMap: Map<string, SponsorMeta>;
  loadingDonations: boolean;
  loadingSponsors: boolean;
  laneCount?: number;
  onPreviewDonation: (record: DonationRecord) => void;
  onSelectSponsor: (record: SponsorRecord) => void;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function DanmakuWall({
  donations,
  sponsors,
  sponsorMetaMap,
  loadingDonations,
  loadingSponsors,
  laneCount = 5,
  onPreviewDonation,
  onSelectSponsor,
}: DanmakuWallProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const initializedRef = useRef(false);
  const suppressClickRef = useRef(false);
  const dragRef = useRef({
    active: false,
    dragging: false,
    pointerId: -1,
    startX: 0,
    startScrollLeft: 0,
  });

  const [isDragging, setIsDragging] = useState(false);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const isLoadingAll = loadingDonations && loadingSponsors;
  const bothSettled = !loadingDonations && !loadingSponsors;
  const totalCount = donations.length + sponsors.length;

  // 只在数据就绪（数量变化）或轨道数变化时构建一次随机排布，避免交互时跳动
  const dCount = donations.length;
  const sCount = sponsors.length;
  const lanes = useMemo(() => {
    if (!bothSettled && dCount === 0 && sCount === 0) return [];
    return buildWallLanes(donations, sponsors, sponsorMetaMap, laneCount);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bothSettled, dCount, sCount, laneCount]);

  const syncScrollState = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const moreStart = el.scrollLeft > 4;
    const moreEnd = el.scrollLeft < el.scrollWidth - el.clientWidth - 4;
    setCanLeft(moreStart);
    setCanRight(moreEnd);
    el.classList.toggle('more-start', moreStart);
    el.classList.toggle('more-end', moreEnd);
  }, []);

  // 数据全部加载后瞬间随机定位到中间某处
  useEffect(() => {
    if (initializedRef.current || !bothSettled || lanes.length === 0) return;
    const el = scrollerRef.current;
    if (!el) return;
    const raf = window.requestAnimationFrame(() => {
      const target = pickRandomScrollLeft(el.scrollWidth, el.clientWidth);
      el.scrollLeft = target;
      initializedRef.current = true;
      syncScrollState();
    });
    return () => window.cancelAnimationFrame(raf);
  }, [bothSettled, lanes, syncScrollState]);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    syncScrollState();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => syncScrollState());
    ro.observe(el);
    return () => ro.disconnect();
  }, [lanes, syncScrollState]);

  const handleShuffleSpot = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const next = pickRandomScrollLeft(el.scrollWidth, el.clientWidth, el.scrollLeft);
    el.scrollTo({
      left: next,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }, []);

  const handleNudge = useCallback((dir: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const step = Math.max(240, Math.round(el.clientWidth * 0.72));
    el.scrollBy({
      left: dir * step,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }, []);

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    dragRef.current = {
      active: true,
      dragging: false,
      pointerId: e.pointerId,
      startX: e.clientX,
      startScrollLeft: e.currentTarget.scrollLeft,
    };
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    if (!drag.dragging && Math.abs(dx) > 6) {
      drag.dragging = true;
      setIsDragging(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore capture issues
      }
    }
    if (drag.dragging) {
      e.currentTarget.scrollLeft = drag.startScrollLeft - dx;
    }
  };

  const finishDrag = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    if (drag.dragging) {
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore release issues
      }
      setIsDragging(false);
    }
    drag.active = false;
    drag.dragging = false;
    drag.pointerId = -1;
  };

  const handleClickCapture = (e: MouseEvent<HTMLDivElement>) => {
    if (suppressClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
      suppressClickRef.current = false;
    }
  };

  const handleDragStart = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  const renderItem = (item: WallItem) => {
    if (item.kind === 'donation') {
      const rec = item.record;
      return (
        <button
          key={item.key}
          type="button"
          onClick={() => onPreviewDonation(rec)}
          className="like-wall-item flex h-[50px] w-fit max-w-[288px] shrink-0 items-center gap-2 rounded-[13px] border border-[var(--orange-card-border)] bg-[var(--orange-input-surface)]/80 px-2 py-1.5 text-left transition-colors hover:border-[var(--orange-primary)]/45 hover:bg-[var(--orange-hover-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--orange-primary)] focus-visible:-outline-offset-2"
        >
          <img
            src={assetUrl(rec.image)}
            alt=""
            loading="lazy"
            decoding="async"
            draggable={false}
            width={26}
            height={36}
            className="like-cert-thumb h-[36px] w-[26px] shrink-0 rounded-[4px] border border-[var(--orange-card-border)] bg-[var(--orange-card-surface)] object-cover"
          />
          <div className="min-w-0 max-w-[144px]">
            <div className="truncate text-[12.5px] font-medium leading-tight text-[var(--orange-text-primary)]">
              {rec.project}
            </div>
            <div className="mt-0.5 truncate text-[10.5px] leading-tight text-[var(--orange-text-secondary)]">
              <span className="like-num">{fmtShortDate(rec.date)}</span>
              <span className="mx-1 text-[var(--orange-text-tertiary)]">·</span>
              <span>{rec.foundation}</span>
            </div>
          </div>
          <span className="like-num ml-1 shrink-0 text-[12.5px] font-semibold text-[var(--orange-text-primary)]">
            {rec.amount != null ? `¥${fmtAmount(rec.amount)}` : '物资'}
          </span>
        </button>
      );
    }

    const sp = item.record;
    const tier = item.meta?.tier ?? 'kind';
    const hasMessage = Boolean(sp.message && sp.message.trim());
    const tierClass =
      tier === 'hall'
        ? 'like-sponsor-hall'
        : tier === 'star'
          ? 'like-sponsor-star'
          : tier === 'warm'
            ? 'like-sponsor-warm'
            : 'like-sponsor-kind';

    return (
      <button
        key={item.key}
        type="button"
        onClick={() => onSelectSponsor(sp)}
        className={`like-wall-item flex h-[50px] w-fit shrink-0 items-center gap-2 rounded-full py-1.5 pl-1.5 pr-3.5 text-left transition-[filter,border-color] focus-visible:outline-2 focus-visible:outline-[var(--orange-primary)] focus-visible:-outline-offset-2 ${
          hasMessage ? 'max-w-[310px]' : 'max-w-[216px]'
        } ${tierClass}`}
      >
        <OrangeAvatar name={sp.name} size="sm" />
        <div className="flex min-w-0 flex-col justify-center">
          <div className="flex min-w-0 items-center gap-1">
            <span className="max-w-[96px] truncate text-[12.5px] font-medium leading-tight text-[var(--orange-text-primary)]">
              {sp.name}
            </span>
            {tier === 'hall' && (
              <Crown className="h-3 w-3 shrink-0 text-[var(--like-gold)]" aria-hidden="true" />
            )}
            {tier === 'star' && (
              <Sparkles className="h-3 w-3 shrink-0 text-[var(--orange-primary)]" aria-hidden="true" />
            )}
            <span
              className={`like-num ml-0.5 shrink-0 text-[12.5px] font-semibold leading-tight ${
                tier === 'hall' ? 'text-[var(--like-gold)]' : 'text-[var(--orange-primary)]'
              }`}
            >
              ¥{fmtAmount(sp.amount)}
            </span>
          </div>
          {hasMessage ? (
            <div className="mt-0.5 max-w-[216px] truncate text-[10.5px] leading-tight text-[var(--orange-text-secondary)]">
              {sp.message}
            </div>
          ) : (
            <div className="like-num mt-0.5 text-[10.5px] leading-tight text-[var(--orange-text-tertiary)]">
              {fmtShortDate(sp.date)}
            </div>
          )}
        </div>
      </button>
    );
  };

  // 占位高度匹配：laneCount * 50 + (laneCount - 1) * 8 + py-2.5(20) + 滚动条缓冲(10)
  const placeholderHeight = laneCount * 50 + Math.max(0, laneCount - 1) * 8 + 30;

  return (
    <section className="flex min-w-0 flex-col gap-1.5 sm:gap-2">
      <OrangeSectionHeader
        title="公益与赞赏"
        count={totalCount > 0 ? totalCount : undefined}
        action={
          <button
            type="button"
            disabled={!bothSettled || totalCount === 0}
            onClick={handleShuffleSpot}
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[12px] font-medium text-[var(--orange-action-link)] transition-opacity hover:underline disabled:opacity-40"
          >
            <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
            换一处
          </button>
        }
      />

      <OrangeCard className="group/wall relative overflow-hidden p-0">
        {isLoadingAll || (!bothSettled && totalCount === 0) ? (
          <div
            style={{ height: placeholderHeight }}
            className="flex items-center justify-center text-[13px] text-[var(--orange-text-tertiary)]"
          >
            加载中…
          </div>
        ) : totalCount === 0 ? (
          <div
            style={{ height: Math.min(160, placeholderHeight) }}
            className="flex items-center justify-center text-[13px] text-[var(--orange-text-tertiary)]"
          >
            暂无记录
          </div>
        ) : (
          <>
            <div
              ref={scrollerRef}
              onScroll={syncScrollState}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={finishDrag}
              onPointerCancel={finishDrag}
              onClickCapture={handleClickCapture}
              onDragStart={handleDragStart}
              aria-label="公益与赞赏横向长卷"
              className={`like-wall-scroller select-none px-2.5 pb-2 pt-2.5 ${
                isDragging ? 'cursor-grabbing' : 'sm:cursor-grab'
              }`}
            >
              <div className="flex w-max flex-col gap-2">
                {lanes.map((lane, laneIdx) => (
                  <div
                    key={laneIdx}
                    style={{
                      paddingLeft: LANE_STAGGER_PX[laneIdx % LANE_STAGGER_PX.length],
                    }}
                    className="flex w-max items-center gap-[10px]"
                  >
                    {lane.map(renderItem)}
                  </div>
                ))}
              </div>
            </div>

            {canLeft && (
              <button
                type="button"
                aria-label="向左滑动长卷"
                onClick={() => handleNudge(-1)}
                className="absolute left-2 top-1/2 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--orange-card-border)] bg-[var(--orange-card-surface)]/92 text-[var(--orange-text-primary)] opacity-0 shadow-sm backdrop-blur-sm transition-opacity hover:bg-[var(--orange-hover-subtle)] focus-visible:opacity-100 group-hover/wall:opacity-100 sm:flex"
              >
                <ChevronLeft className="h-4.5 w-4.5" aria-hidden="true" />
              </button>
            )}

            {canRight && (
              <button
                type="button"
                aria-label="向右滑动长卷"
                onClick={() => handleNudge(1)}
                className="absolute right-2 top-1/2 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--orange-card-border)] bg-[var(--orange-card-surface)]/92 text-[var(--orange-text-primary)] opacity-0 shadow-sm backdrop-blur-sm transition-opacity hover:bg-[var(--orange-hover-subtle)] focus-visible:opacity-100 group-hover/wall:opacity-100 sm:flex"
              >
                <ChevronRight className="h-4.5 w-4.5" aria-hidden="true" />
              </button>
            )}
          </>
        )}
      </OrangeCard>
    </section>
  );
}
