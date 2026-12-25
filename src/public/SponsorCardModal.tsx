import { useState } from 'react';
import { Crown, Download, Heart, Sparkles, Star } from 'lucide-react';
import {
  OrangeAvatar,
  OrangeButton,
  OrangeDialog,
  useOrangeToast,
} from 'orange-ui-web';
import {
  fmtCurrency,
  fmtDate,
  type SponsorMeta,
  type SponsorTier,
} from '../lib/format.js';
import type { SponsorRecord } from '../types/like.js';

interface SponsorCardModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sponsor: SponsorRecord | null;
  meta: SponsorMeta | null;
}

const TIER_LABEL: Record<SponsorTier, string> = {
  hall: '殿堂鸣谢',
  star: '星光鸣谢',
  warm: '暖心鸣谢',
  kind: '心意鸣谢',
};

function TierIcon({ tier, className }: { tier: SponsorTier; className?: string }) {
  if (tier === 'hall') return <Crown className={className} aria-hidden="true" />;
  if (tier === 'star') return <Sparkles className={className} aria-hidden="true" />;
  if (tier === 'warm') return <Star className={className} aria-hidden="true" />;
  return <Heart className={className} aria-hidden="true" />;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const lines: string[] = [];
  for (const para of text.split(/\r?\n/)) {
    let cur = '';
    for (const ch of Array.from(para)) {
      const next = cur + ch;
      if (cur && ctx.measureText(next).width > maxWidth) {
        lines.push(cur);
        cur = ch;
      } else {
        cur = next;
      }
    }
    if (cur || para === '') lines.push(cur);
  }
  return lines.slice(0, 6);
}

function renderCardToBlob(sponsor: SponsorRecord, meta: SponsorMeta): Promise<Blob> {
  const W = 960;
  const pad = 56;
  const cardX = 36;
  const cardY = 36;
  const cardW = W - cardX * 2;
  const innerW = cardW - pad * 2;

  const isDark =
    typeof document !== 'undefined' &&
    document.documentElement.dataset.orangeTheme === 'dark';

  const palette = {
    hall: isDark
      ? { bgTop: '#2D2518', bgBot: '#1B1A17', border: '#9E7B3A', accent: '#F0C674', pillBg: 'rgba(229,184,105,0.18)', ink: '#F7F5F2', sub: '#B8B2A8' }
      : { bgTop: '#FFF6E0', bgBot: '#FFFFFF', border: '#E4C06E', accent: '#9A6300', pillBg: 'rgba(217,155,38,0.16)', ink: '#1B1917', sub: '#6E6659' },
    star: isDark
      ? { bgTop: '#2B201A', bgBot: '#1D1D1E', border: '#8F5330', accent: '#F0A271', pillBg: 'rgba(224,122,60,0.18)', ink: '#F7F5F2', sub: '#B6B2AE' }
      : { bgTop: '#FFF1E8', bgBot: '#FFFFFF', border: '#ECC0A3', accent: '#C65D21', pillBg: 'rgba(224,122,60,0.12)', ink: '#1B1917', sub: '#6C645E' },
    warm: isDark
      ? { bgTop: '#232020', bgBot: '#1B1B1C', border: '#4A3A30', accent: '#F0A271', pillBg: 'rgba(224,122,60,0.15)', ink: '#F7F5F2', sub: '#B2B2B5' }
      : { bgTop: '#FFFAF6', bgBot: '#FFFFFF', border: '#EAD8CB', accent: '#C65D21', pillBg: 'rgba(224,122,60,0.10)', ink: '#1B1917', sub: '#6E6A67' },
    kind: isDark
      ? { bgTop: '#202022', bgBot: '#1A1A1B', border: '#38383C', accent: '#F0A271', pillBg: 'rgba(255,255,255,0.08)', ink: '#F7F5F2', sub: '#B2B2B5' }
      : { bgTop: '#FAF9F8', bgBot: '#FFFFFF', border: '#E4E2DF', accent: '#C65D21', pillBg: 'rgba(224,122,60,0.10)', ink: '#1B1917', sub: '#6E6A67' },
  }[meta.tier];

  const fontStack = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
  const monoStack = 'ui-monospace, SFMono-Regular, Menlo, monospace';

  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) return Promise.reject(new Error('浏览器不支持生成纪念卡'));

  mctx.font = `500 28px ${fontStack}`;
  const msgLines = sponsor.message ? wrapTextLines(mctx, `“${sponsor.message}”`, innerW - 64) : [];
  const msgBlockH = msgLines.length > 0 ? msgLines.length * 42 + 44 : 0;
  const multiBlockH = meta.supportCount > 1 ? 58 : 0;
  const cardH = 470 + multiBlockH + (msgBlockH > 0 ? msgBlockH + 28 : 0);
  const H = cardH + cardY * 2;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.reject(new Error('浏览器不支持生成纪念卡'));

  // Outer soft background
  ctx.fillStyle = isDark ? '#0D0D0E' : '#F4F1ED';
  ctx.fillRect(0, 0, W, H);

  // Card body with subtle gradient
  const grad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
  grad.addColorStop(0, palette.bgTop);
  grad.addColorStop(0.75, palette.bgBot);
  grad.addColorStop(1, palette.bgBot);
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 36);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = palette.border;
  ctx.stroke();

  // Top bar: tier label (left) + permanent serial (right)
  const topY = cardY + 62;
  ctx.fillStyle = palette.accent;
  ctx.font = `600 26px ${fontStack}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(TIER_LABEL[meta.tier], cardX + pad, topY);

  ctx.fillStyle = palette.sub;
  ctx.font = `600 24px ${monoStack}`;
  ctx.textAlign = 'right';
  ctx.fillText(meta.serialLabel, cardX + cardW - pad, topY);

  // Hairline divider below top bar
  ctx.strokeStyle = palette.border;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cardX + pad, cardY + 98);
  ctx.lineTo(cardX + cardW - pad, cardY + 98);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Center name / amount / date
  const cx = W / 2;
  let y = cardY + 186;

  ctx.fillStyle = palette.ink;
  ctx.font = `700 44px ${fontStack}`;
  ctx.textAlign = 'center';
  const nameText = sponsor.name.length > 16 ? `${sponsor.name.slice(0, 15)}…` : sponsor.name;
  ctx.fillText(nameText, cx, y);

  y += 74;
  ctx.fillStyle = palette.accent;
  ctx.font = `700 62px ${fontStack}`;
  ctx.fillText(fmtCurrency(sponsor.amount), cx, y);

  y += 56;
  ctx.fillStyle = palette.sub;
  ctx.font = `500 26px ${fontStack}`;
  ctx.fillText(fmtDate(sponsor.date), cx, y);

  if (meta.supportCount > 1) {
    y += 54;
    const pillText = `累计支持 ${meta.supportCount} 次 · 共 ${fmtCurrency(meta.cumulativeAmount)}`;
    ctx.font = `600 22px ${fontStack}`;
    const pillW = Math.min(innerW, ctx.measureText(pillText).width + 44);
    drawRoundedRect(ctx, cx - pillW / 2, y - 22, pillW, 44, 22);
    ctx.fillStyle = palette.pillBg;
    ctx.fill();
    ctx.fillStyle = palette.accent;
    ctx.fillText(pillText, cx, y);
  }

  if (msgLines.length > 0) {
    y += 54;
    const boxX = cardX + pad;
    drawRoundedRect(ctx, boxX, y, innerW, msgBlockH, 20);
    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(27,25,23,0.04)';
    ctx.fill();
    ctx.fillStyle = palette.accent;
    drawRoundedRect(ctx, boxX, y + 14, 5, msgBlockH - 28, 3);
    ctx.fill();

    ctx.fillStyle = palette.ink;
    ctx.font = `500 28px ${fontStack}`;
    ctx.textAlign = 'center';
    msgLines.forEach((line, i) => {
      ctx.fillText(line, cx, y + 40 + i * 42);
    });
  }

  // Footer
  const footLineY = cardY + cardH - 86;
  ctx.strokeStyle = palette.border;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cardX + pad, footLineY);
  ctx.lineTo(cardX + cardW - pad, footLineY);
  ctx.stroke();
  ctx.globalAlpha = 1;

  const footTextY = cardY + cardH - 46;
  ctx.font = `500 22px ${fontStack}`;
  ctx.fillStyle = palette.sub;
  ctx.textAlign = 'left';
  ctx.fillText('感谢你的支持 · 李柯', cardX + pad, footTextY);
  ctx.font = `600 22px ${monoStack}`;
  ctx.textAlign = 'right';
  ctx.fillText('lk.sydf.cc', cardX + cardW - pad, footTextY);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('生成图片失败'));
      },
      'image/png',
    );
  });
}

export function SponsorCardModal({
  open,
  onOpenChange,
  sponsor,
  meta,
}: SponsorCardModalProps) {
  const { showToast } = useOrangeToast();
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!sponsor || !meta) return;
    setSaving(true);
    try {
      const blob = await renderCardToBlob(sponsor, meta);
      const url = URL.createObjectURL(blob);
      const safeName = (sponsor.name || '匿名').replace(/[\\/:*?"<>|]/g, '_');
      const a = document.createElement('a');
      a.href = url;
      a.download = `致谢卡-${meta.serialLabel}-${safeName}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('纪念卡已保存', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '保存失败', 'destructive');
    } finally {
      setSaving(false);
    }
  };

  const tier = meta?.tier ?? 'kind';
  const accentColor = tier === 'hall' ? 'text-[var(--like-gold)]' : 'text-[var(--orange-primary)]';
  const ringClass =
    tier === 'hall'
      ? 'ring-2 ring-[var(--like-gold-accent)]/60'
      : tier === 'star'
        ? 'ring-2 ring-[var(--orange-primary)]/40'
        : 'ring-1 ring-[var(--orange-card-border)]';

  return (
    <OrangeDialog
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      title="致谢留念"
      footer={
        <div className="flex w-full justify-end gap-2">
          <OrangeButton
            variant="secondary"
            size="sm"
            onClick={() => onOpenChange(false)}
          >
            关闭
          </OrangeButton>
          <OrangeButton
            size="sm"
            loading={saving}
            disabled={!sponsor || !meta}
            onClick={handleSave}
            className="gap-1.5"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            保存纪念卡
          </OrangeButton>
        </div>
      }
    >
      {sponsor && meta && (
        <div className={`like-sponsor-${tier} flex flex-col rounded-[18px] p-4 sm:p-5`}>
          <div className="flex items-center justify-between gap-2 border-b border-[var(--orange-divider)] pb-2.5">
            <span className={`inline-flex items-center gap-1.5 text-[12.5px] font-semibold ${accentColor}`}>
              <TierIcon tier={tier} className="h-3.5 w-3.5" />
              {TIER_LABEL[tier]}
            </span>
            <span className="like-mono text-[12px] font-medium text-[var(--orange-text-tertiary)]">
              {meta.serialLabel}
            </span>
          </div>

          <div className="flex flex-col items-center gap-1.5 py-5 text-center">
            <div className={`rounded-full p-0.5 ${ringClass}`}>
              <OrangeAvatar name={sponsor.name} size={52} />
            </div>
            <div className="mt-1 text-[19px] font-bold leading-snug text-[var(--orange-text-primary)]">
              {sponsor.name}
            </div>
            <div className={`like-num text-[28px] font-bold leading-tight tracking-tight ${accentColor}`}>
              {fmtCurrency(sponsor.amount)}
            </div>
            <div className="like-num text-[12.5px] text-[var(--orange-text-secondary)]">
              {fmtDate(sponsor.date)}
            </div>
            {meta.supportCount > 1 && (
              <span
                className={`like-num mt-1.5 inline-flex items-center rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${
                  tier === 'hall'
                    ? 'bg-[var(--like-gold-accent)]/15 text-[var(--like-gold)]'
                    : 'bg-[var(--orange-primary)]/12 text-[var(--orange-primary)]'
                }`}
              >
                累计支持 {meta.supportCount} 次 · 共 {fmtCurrency(meta.cumulativeAmount)}
              </span>
            )}
          </div>

          {sponsor.message && (
            <p className="like-sponsor-quote mb-4 rounded-[10px] px-3.5 py-2.5 text-center text-[13.5px] leading-relaxed text-[var(--orange-text-primary)]">
              “{sponsor.message}”
            </p>
          )}

          <div className="flex items-center justify-between gap-2 border-t border-[var(--orange-divider)] pt-2.5 text-[11.5px] text-[var(--orange-text-tertiary)]">
            <span>感谢你的支持 · 李柯</span>
            <span className="like-mono">lk.sydf.cc</span>
          </div>
        </div>
      )}
    </OrangeDialog>
  );
}
