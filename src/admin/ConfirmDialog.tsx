import { OrangeButton, OrangeDialog } from 'orange-ui-web';

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = '确认删除',
  busy = false,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <OrangeDialog
      open={open}
      onOpenChange={(next) => {
        if (!busy) onOpenChange(next);
      }}
      size="sm"
      title={title}
      description={description}
      footer={
        <div className="flex justify-end gap-2">
          <OrangeButton
            variant="secondary"
            size="sm"
            disabled={busy}
            onClick={() => onOpenChange(false)}
          >
            取消
          </OrangeButton>
          <OrangeButton
            variant="destructive"
            size="sm"
            loading={busy}
            onClick={onConfirm}
          >
            {confirmLabel}
          </OrangeButton>
        </div>
      }
    >
      <div className="px-6 py-1 text-[13px] text-[var(--orange-text-secondary)]">
        此操作将直接提交至 GitHub 仓库，触发 Cloudflare Pages 重新构建。
      </div>
    </OrangeDialog>
  );
}
