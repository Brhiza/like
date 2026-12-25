import { useState } from 'react';
import { Maximize2 } from 'lucide-react';
import {
  OrangeButton,
  OrangeDialog,
  OrangeImageViewer,
  OrangeSegmentedTabs,
  OrangeSheet,
  useOrangeWindow,
} from 'orange-ui-web';

export type SupportTab = 'reward' | 'charity' | 'wechat';

interface SupportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tab: SupportTab;
  onTabChange: (tab: SupportTab) => void;
}

export const SUPPORT_META: Record<
  SupportTab,
  { label: string; title: string; image: string; note: string; shortNote: string }
> = {
  reward: {
    label: '赞赏',
    title: '微信赞赏',
    image: '/assets/qr-reward.png',
    note: '微信扫一扫 · 赞赏后可录入鸣谢名单',
    shortNote: '微信扫码 · 录入鸣谢名单',
  },
  charity: {
    label: '一起捐',
    title: '希望工程一起捐',
    image: '/assets/qr-charity.png',
    note: '微信扫一扫 · 加入希望工程一起捐团队',
    shortNote: '微信扫码 · 加入公益团队',
  },
  wechat: {
    label: '微信',
    title: '添加我的微信',
    image: '/assets/qr-wechat.png',
    note: '交流项目反馈与国内公益线索',
    shortNote: '反馈建议 · 推荐公益',
  },
};

export const SUPPORT_TAB_OPTIONS: Array<{ value: SupportTab; label: string }> = [
  { value: 'reward', label: '赞赏' },
  { value: 'charity', label: '一起捐' },
  { value: 'wechat', label: '微信' },
];

export function SupportModal({ open, onOpenChange, tab, onTabChange }: SupportModalProps) {
  const win = useOrangeWindow();
  const [viewerOpen, setViewerOpen] = useState(false);
  const current = SUPPORT_META[tab];

  const body = (
    <div className="flex flex-col items-center gap-3.5">
      <OrangeSegmentedTabs
        aria-label="选择支持方式"
        value={tab}
        onValueChange={(v) => onTabChange(v as SupportTab)}
        options={SUPPORT_TAB_OPTIONS}
        size="sm"
        accentSelected
      />
      <div className="flex w-full flex-col items-center gap-2.5 rounded-[16px] border border-[var(--orange-card-border)] bg-[var(--orange-card-surface)] p-4">
        <button
          type="button"
          onClick={() => setViewerOpen(true)}
          aria-label={`放大查看${current.title}二维码`}
          className="orange-press-card group relative flex aspect-square w-full max-w-[228px] items-center justify-center overflow-hidden rounded-[12px] bg-white p-2.5 shadow-sm"
        >
          <img
            src={current.image}
            alt={`${current.title}二维码`}
            fetchPriority="low"
            className="h-full w-full object-contain"
          />
        </button>
        <div className="flex flex-col items-center gap-1 text-center">
          <div className="text-[15px] font-semibold text-[var(--orange-text-primary)]">
            {current.title}
          </div>
          <p className="text-[12px] text-[var(--orange-text-secondary)]">{current.note}</p>
        </div>
        <OrangeButton
          size="sm"
          variant="secondary"
          onClick={() => setViewerOpen(true)}
          className="gap-1.5"
        >
          <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
          放大扫码
        </OrangeButton>
      </div>
    </div>
  );

  return (
    <>
      {win.formFactor === 'phone' ? (
        <OrangeSheet
          open={open}
          onOpenChange={onOpenChange}
          side="bottom"
          title="支持与联系"
        >
          <div className="pt-3">{body}</div>
        </OrangeSheet>
      ) : (
        <OrangeDialog
          open={open}
          onOpenChange={onOpenChange}
          size="sm"
          title="支持与联系"
          hingeStrategy="auto"
        >
          {body}
        </OrangeDialog>
      )}

      <OrangeImageViewer
        open={viewerOpen}
        onOpenChange={setViewerOpen}
        items={[
          {
            id: tab,
            src: current.image,
            alt: `${current.title}二维码`,
            caption: current.note,
          },
        ]}
      />
    </>
  );
}
