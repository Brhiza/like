import type { ReactNode } from 'react';
import { Crown } from 'lucide-react';
import { OrangeAvatar } from 'orange-ui-web';
import { fmtAmount, type SponsorMeta, type TopSponsorItem } from '../lib/format.js';
import type { SponsorRecord } from '../types/like.js';

interface TopSponsorsStripProps {
  topSponsors: TopSponsorItem[];
  metaMap: Map<string, SponsorMeta>;
  onSelectSponsor: (record: SponsorRecord) => void;
  action?: ReactNode;
}

export function TopSponsorsStrip({
  topSponsors,
  metaMap,
  onSelectSponsor,
  action,
}: TopSponsorsStripProps) {
  if (topSponsors.length === 0) return null;

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2 px-0.5">
        <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[var(--like-gold)]">
          <Crown className="h-3.5 w-3.5" aria-hidden="true" />
          <span>特别鸣谢</span>
        </div>
        {action}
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
                <span className="like-mono text-[10.5px] text-[var(--orange-text-secondary)]/85">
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
                    isFirst ? 'text-[15.5px]' : 'pl-10 text-[15px] sm:pl-0'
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
  );
}
