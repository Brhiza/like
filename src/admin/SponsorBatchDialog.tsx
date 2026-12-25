import { useEffect, useRef, useState } from 'react';
import { Plus, Trash2, Upload } from 'lucide-react';
import {
  OrangeBannerTip,
  OrangeButton,
  OrangeDialog,
  OrangeFileDropzone,
  OrangeTag,
  OrangeTextField,
  useOrangeToast,
} from 'orange-ui-web';
import { compressImage, fileToBase64 } from '../lib/image.js';
import { aiExtractSponsor, saveSponsorsBatch, type SponsorInput } from './api.js';

interface SponsorBatchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => Promise<void> | void;
}

interface BatchSponsorRow {
  rowId: number;
  previewUrl: string | null;
  status: string;
  statusTone: 'neutral' | 'primary' | 'success' | 'destructive';
  dirtyFields: Set<string>;
  name: string;
  amount: string;
  date: string;
  message: string;
}

const MAX_BATCH = 50;

function sortBatchRows(list: BatchSponsorRow[]): BatchSponsorRow[] {
  return [...list].sort((a, b) => {
    const da = a.date || '';
    const db = b.date || '';
    if (!da && db) return 1;
    if (da && !db) return -1;
    if (da !== db) return db.localeCompare(da);
    return (Number(b.amount) || 0) - (Number(a.amount) || 0);
  });
}

export function SponsorBatchDialog({ open, onOpenChange, onSaved }: SponsorBatchDialogProps) {
  const { showToast } = useOrangeToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [rows, setRows] = useState<BatchSponsorRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seqRef = useRef(1);
  const genRef = useRef(0);
  const rowsRef = useRef<BatchSponsorRow[]>([]);
  rowsRef.current = rows;

  const revokeAll = (list: BatchSponsorRow[]) => {
    for (const r of list) {
      if (r.previewUrl) URL.revokeObjectURL(r.previewUrl);
    }
  };

  useEffect(() => {
    if (!open) {
      genRef.current += 1;
      revokeAll(rowsRef.current);
      setRows([]);
      setError(null);
      setSaving(false);
    }
  }, [open]);

  const updateRow = (rowId: number, patch: Partial<BatchSponsorRow>) => {
    setRows((prev) => prev.map((r) => (r.rowId === rowId ? { ...r, ...patch } : r)));
  };

  const updateField = (
    rowId: number,
    field: keyof Pick<BatchSponsorRow, 'name' | 'amount' | 'date' | 'message'>,
    value: string,
  ) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.rowId !== rowId) return r;
        const dirty = new Set(r.dirtyFields);
        dirty.add(field);
        return { ...r, [field]: value, dirtyFields: dirty };
      }),
    );
  };

  const addBlankRow = () => {
    if (rows.length >= MAX_BATCH) {
      setError(`单次最多 ${MAX_BATCH} 条`);
      return;
    }
    setRows((prev) => [
      ...prev,
      {
        rowId: seqRef.current++,
        previewUrl: null,
        status: '待填写',
        statusTone: 'neutral',
        dirtyFields: new Set(),
        name: '',
        amount: '',
        date: new Date().toISOString().slice(0, 10),
        message: '',
      },
    ]);
  };

  const removeRow = (rowId: number) => {
    setRows((prev) => {
      const target = prev.find((r) => r.rowId === rowId);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((r) => r.rowId !== rowId);
    });
  };

  const handleFiles = async (files: File[]) => {
    setError(null);
    const remain = MAX_BATCH - rows.length;
    if (remain <= 0) {
      setError(`单次最多 ${MAX_BATCH} 条`);
      return;
    }
    const picked = files.slice(0, remain);
    const items = picked.map((file) => ({
      file,
      row: {
        rowId: seqRef.current++,
        previewUrl: URL.createObjectURL(file),
        status: '排队识别',
        statusTone: 'neutral' as const,
        dirtyFields: new Set<string>(),
        name: '',
        amount: '',
        date: '',
        message: '',
      },
    }));
    setRows((prev) => [...prev, ...items.map((x) => x.row)]);

    const currentGen = genRef.current;
    let cursor = 0;
    const worker = async () => {
      while (cursor < items.length && currentGen === genRef.current) {
        const current = items[cursor++];
        updateRow(current.row.rowId, { status: '识别中…', statusTone: 'primary' });
        try {
          const compressed = await compressImage(current.file, { maxDim: 1600, quality: 0.84 });
          const b64 = await fileToBase64(compressed.blob);
          const extracted = await aiExtractSponsor(b64, compressed.mimeType);
          if (currentGen !== genRef.current) return;
          setRows((prev) =>
            sortBatchRows(
              prev.map((r) => {
                if (r.rowId !== current.row.rowId) return r;
                const next = { ...r };
                if (!r.dirtyFields.has('name') && extracted.name) next.name = extracted.name;
                if (!r.dirtyFields.has('amount') && extracted.amount != null) next.amount = String(extracted.amount);
                if (!r.dirtyFields.has('date') && extracted.date && /^\d{4}-\d{2}-\d{2}$/.test(extracted.date)) {
                  next.date = extracted.date;
                }
                if (!r.dirtyFields.has('message') && extracted.message) next.message = extracted.message;
                next.status = '已识别';
                next.statusTone = 'success';
                return next;
              }),
            ),
          );
        } catch (err) {
          if (currentGen !== genRef.current) return;
          updateRow(current.row.rowId, {
            status: err instanceof Error ? err.message.slice(0, 24) : '识别失败',
            statusTone: 'destructive',
          });
        }
      }
    };
    await Promise.all([worker(), worker()]);
  };

  const handleSave = async () => {
    setError(null);
    if (rows.length === 0) {
      setError('请至少添加一条赞赏');
      return;
    }
    const payload: SponsorInput[] = [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const missing: string[] = [];
      const amt = Number(r.amount.trim());
      if (r.amount.trim() === '' || !Number.isFinite(amt) || amt < 0) missing.push('金额');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date.trim())) missing.push('日期');
      if (missing.length > 0) {
        setError(`第 ${i + 1} 行缺失：${missing.join('、')}`);
        return;
      }
      payload.push({
        name: r.name.trim() || '匿名',
        amount: Number(amt.toFixed(2)),
        date: r.date.trim(),
        message: r.message.trim() || null,
      });
    }

    setSaving(true);
    try {
      const res = await saveSponsorsBatch(payload);
      showToast(`已批量新增 ${res.added} 条赞赏记录`, 'success');
      onOpenChange(false);
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <OrangeDialog
      open={open}
      onOpenChange={(next) => {
        if (!saving) onOpenChange(next);
      }}
      size="xl"
      title="批量导入赞赏"
      description="最多 50 张，自动 AI 识图（不入库）"
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <OrangeButton variant="secondary" size="sm" disabled={saving} onClick={addBlankRow} className="shrink-0 gap-1">
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            空行
          </OrangeButton>
          <div className="flex shrink-0 gap-2">
            <OrangeButton variant="secondary" size="sm" disabled={saving} onClick={() => onOpenChange(false)}>
              取消
            </OrangeButton>
            <OrangeButton size="sm" loading={saving} onClick={handleSave}>
              保存（{rows.length}）
            </OrangeButton>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-2.5">
        {error && <OrangeBannerTip tone="destructive" title={error} />}

        {/* 手机端紧凑选图按钮条 */}
        <div className="sm:hidden">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            onChange={(e) => {
              const files = e.target.files ? Array.from(e.target.files) : [];
              if (files.length > 0) void handleFiles(files);
              e.currentTarget.value = '';
            }}
          />
          <OrangeButton
            size="sm"
            variant="secondary"
            disabled={saving}
            onClick={() => fileInputRef.current?.click()}
            className="w-full gap-1.5"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            批量选择赞赏截图
          </OrangeButton>
        </div>

        {/* 平板/桌面端拖拽区 */}
        <div className="hidden sm:block">
          <OrangeFileDropzone
            accept="image/*"
            multiple
            label="批量选择赞赏截图"
            description="识别完成后自动按日期降序排列"
            onFiles={handleFiles}
            className="p-4"
          />
        </div>

        <div className="flex flex-col gap-2">
          {rows.map((row, idx) => (
            <div
              key={row.rowId}
              className="flex flex-col gap-2 rounded-[12px] border border-[var(--orange-card-border)] bg-[var(--orange-card-surface)] p-2.5 md:grid md:grid-cols-[64px_minmax(0,1fr)_auto] md:gap-2.5"
            >
              {/* 手机端顶部横条：缩略图 + 状态 + 删除 */}
              <div className="flex items-center justify-between gap-2 md:flex-col md:items-start md:justify-start">
                <div className="flex items-center gap-2 md:flex-col md:items-start">
                  {row.previewUrl ? (
                    <img
                      src={row.previewUrl}
                      alt={`第 ${idx + 1} 张`}
                      className="h-9 w-9 rounded-[6px] object-cover md:h-14 md:w-14 md:rounded-[8px]"
                    />
                  ) : (
                    <div className="flex h-9 w-9 items-center justify-center rounded-[6px] bg-[var(--orange-input-surface)] text-[10px] text-[var(--orange-text-tertiary)] md:h-14 md:w-14 md:rounded-[8px] md:text-[11px]">
                      手动
                    </div>
                  )}
                  <OrangeTag tone={row.statusTone} size="sm">
                    {row.status}
                  </OrangeTag>
                </div>
                <button
                  type="button"
                  aria-label={`移除第 ${idx + 1} 行`}
                  disabled={saving}
                  onClick={() => removeRow(row.rowId)}
                  className="orange-press-button inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--orange-text-secondary)] hover:bg-[var(--orange-destructive)]/12 hover:text-[var(--orange-destructive)] md:hidden"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2">
                <OrangeTextField
                  size="xs"
                  placeholder="昵称（默认匿名）"
                  value={row.name}
                  onChange={(v) => updateField(row.rowId, 'name', v)}
                />
                <OrangeTextField
                  size="xs"
                  type="number"
                  step="0.01"
                  placeholder="金额 *"
                  value={row.amount}
                  onChange={(v) => updateField(row.rowId, 'amount', v)}
                />
                <OrangeTextField
                  size="xs"
                  type="date"
                  value={row.date}
                  onChange={(v) => updateField(row.rowId, 'date', v)}
                />
                <OrangeTextField
                  size="xs"
                  placeholder="留言（选填）"
                  value={row.message}
                  onChange={(v) => updateField(row.rowId, 'message', v)}
                />
              </div>

              <div className="hidden items-center justify-end md:flex">
                <button
                  type="button"
                  aria-label={`移除第 ${idx + 1} 行`}
                  disabled={saving}
                  onClick={() => removeRow(row.rowId)}
                  className="orange-press-button inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--orange-text-secondary)] hover:bg-[var(--orange-destructive)]/12 hover:text-[var(--orange-destructive)]"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </OrangeDialog>
  );
}
