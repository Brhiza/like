import { useEffect, useRef, useState } from 'react';
import { Plus, Trash2, Upload } from 'lucide-react';
import {
  OrangeBannerTip,
  OrangeButton,
  OrangeDialog,
  OrangeFileDropzone,
  OrangeSelect,
  OrangeTag,
  OrangeTextField,
  useOrangeToast,
} from 'orange-ui-web';
import { CHANNEL_LABELS } from '../lib/format.js';
import { compressImage, fileToBase64 } from '../lib/image.js';
import type { ChannelKey } from '../types/like.js';
import { aiExtractDonation, saveDonationsBatch, uploadImage, type DonationInput } from './api.js';

interface DonationBatchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  foundations: string[];
  onSaved: () => Promise<void> | void;
}

interface BatchRow {
  rowId: number;
  file: File | null;
  previewUrl: string | null;
  status: string;
  statusTone: 'neutral' | 'primary' | 'success' | 'destructive';
  dirtyFields: Set<string>;
  name: string;
  project: string;
  foundation: string;
  channel: ChannelKey;
  amount: string;
  date: string;
  cert_no: string;
  effect: string;
}

const MAX_BATCH = 50;
const CHANNEL_OPTIONS = [
  { value: 'txgy', label: CHANNEL_LABELS.txgy },
  { value: 'xwgc', label: CHANNEL_LABELS.xwgc },
  { value: 'other', label: CHANNEL_LABELS.other },
];

export function DonationBatchDialog({
  open,
  onOpenChange,
  foundations,
  onSaved,
}: DonationBatchDialogProps) {
  const { showToast } = useOrangeToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [rows, setRows] = useState<BatchRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seqRef = useRef(1);
  const genRef = useRef(0);
  const rowsRef = useRef<BatchRow[]>([]);
  rowsRef.current = rows;

  const revokeAll = (list: BatchRow[]) => {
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

  const updateRow = (rowId: number, patch: Partial<BatchRow>) => {
    setRows((prev) => prev.map((r) => (r.rowId === rowId ? { ...r, ...patch } : r)));
  };

  const updateField = (
    rowId: number,
    field: keyof Pick<BatchRow, 'name' | 'project' | 'foundation' | 'channel' | 'amount' | 'date' | 'cert_no' | 'effect'>,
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
        file: null,
        previewUrl: null,
        status: '待填写',
        statusTone: 'neutral',
        dirtyFields: new Set(),
        name: '李柯',
        project: '',
        foundation: '',
        channel: 'xwgc',
        amount: '',
        date: new Date().toISOString().slice(0, 10),
        cert_no: '',
        effect: '',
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
    const newRows: BatchRow[] = picked.map((file) => ({
      rowId: seqRef.current++,
      file,
      previewUrl: URL.createObjectURL(file),
      status: '排队识别',
      statusTone: 'neutral',
      dirtyFields: new Set(),
      name: '李柯',
      project: '',
      foundation: '',
      channel: 'xwgc',
      amount: '',
      date: '',
      cert_no: '',
      effect: '',
    }));
    setRows((prev) => [...prev, ...newRows]);

    const currentGen = genRef.current;
    let cursor = 0;
    const worker = async () => {
      while (cursor < newRows.length && currentGen === genRef.current) {
        const target = newRows[cursor++];
        if (!target.file) continue;
        updateRow(target.rowId, { status: '识别中…', statusTone: 'primary' });
        try {
          const compressed = await compressImage(target.file, { maxDim: 1600, quality: 0.84 });
          const b64 = await fileToBase64(compressed.blob);
          const extracted = await aiExtractDonation(b64, compressed.mimeType);
          if (currentGen !== genRef.current) return;
          setRows((prev) =>
            prev.map((r) => {
              if (r.rowId !== target.rowId) return r;
              const next = { ...r };
              if (!r.dirtyFields.has('name') && extracted.name) next.name = extracted.name;
              if (!r.dirtyFields.has('project') && extracted.project) next.project = extracted.project;
              if (!r.dirtyFields.has('foundation') && extracted.foundation) next.foundation = extracted.foundation;
              if (!r.dirtyFields.has('channel') && extracted.channel) next.channel = extracted.channel;
              if (!r.dirtyFields.has('amount') && extracted.amount != null) next.amount = String(extracted.amount);
              if (!r.dirtyFields.has('date') && extracted.date && /^\d{4}-\d{2}-\d{2}$/.test(extracted.date)) {
                next.date = extracted.date;
              }
              if (!r.dirtyFields.has('cert_no') && extracted.cert_no) next.cert_no = extracted.cert_no;
              if (!r.dirtyFields.has('effect') && extracted.effect) next.effect = extracted.effect;
              next.status = '已识别';
              next.statusTone = 'success';
              return next;
            }),
          );
        } catch (err) {
          if (currentGen !== genRef.current) return;
          updateRow(target.rowId, {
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
      setError('请至少选择一张证书或手动添加一条');
      return;
    }
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const missing: string[] = [];
      if (!r.file) missing.push('图片');
      if (!r.name.trim()) missing.push('捐赠人');
      if (!r.project.trim()) missing.push('项目');
      if (!r.foundation.trim()) missing.push('基金会');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date.trim())) missing.push('日期');
      if (!r.cert_no.trim()) missing.push('证书号');
      if (missing.length > 0) {
        setError(`第 ${i + 1} 行缺失：${missing.join('、')}`);
        return;
      }
      if (r.amount.trim() !== '' && !Number.isFinite(Number(r.amount.trim()))) {
        setError(`第 ${i + 1} 行金额格式错误`);
        return;
      }
    }

    setSaving(true);
    try {
      const payload: DonationInput[] = [];
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        updateRow(r.rowId, { status: '上传图片…', statusTone: 'primary' });
        const compressed = await compressImage(r.file!, { maxDim: 1600, quality: 0.84 });
        const b64 = await fileToBase64(compressed.blob);
        const imagePath = await uploadImage({
          filename: `${r.date.trim()}.${compressed.ext}`,
          content_base64: b64,
          channel: r.channel,
        });
        updateRow(r.rowId, { status: '待入库', statusTone: 'success' });
        payload.push({
          id: r.cert_no.trim(),
          name: r.name.trim(),
          project: r.project.trim(),
          foundation: r.foundation.trim(),
          amount: r.amount.trim() === '' ? null : Number(r.amount.trim()),
          effect: r.effect.trim() || null,
          date: r.date.trim(),
          cert_no: r.cert_no.trim(),
          image: imagePath,
        });
      }
      const res = await saveDonationsBatch(payload);
      showToast(`已批量新增 ${res.added} 条公益记录`, 'success');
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
      title="批量导入公益"
      description="最多 50 张，自动 AI 识图"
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
            批量选择证书图片
          </OrangeButton>
        </div>

        {/* 平板/桌面端拖拽区 */}
        <div className="hidden sm:block">
          <OrangeFileDropzone
            accept="image/*"
            multiple
            label="批量选择证书图片"
            description="支持同时选中多张 PNG / JPG / WebP 证书"
            onFiles={handleFiles}
            className="p-4"
          />
        </div>

        <datalist id="like-batch-foundation-list">
          {foundations.map((f) => (
            <option key={f} value={f} />
          ))}
        </datalist>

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
                      className="h-10 w-8 rounded-[5px] object-cover md:h-16 md:w-12 md:rounded-[6px]"
                    />
                  ) : (
                    <div className="flex h-10 w-8 items-center justify-center rounded-[5px] bg-[var(--orange-input-surface)] text-[10px] text-[var(--orange-text-tertiary)] md:h-16 md:w-12 md:rounded-[6px] md:text-[11px]">
                      无图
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

              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 sm:gap-2">
                <OrangeTextField
                  size="xs"
                  placeholder="项目名 *"
                  value={row.project}
                  onChange={(v) => updateField(row.rowId, 'project', v)}
                  className="col-span-2 sm:col-span-1"
                />
                <OrangeTextField
                  size="xs"
                  placeholder="基金会 *"
                  list="like-batch-foundation-list"
                  value={row.foundation}
                  onChange={(v) => updateField(row.rowId, 'foundation', v)}
                />
                <OrangeSelect
                  size="sm"
                  value={row.channel}
                  onValueChange={(v) => updateField(row.rowId, 'channel', v)}
                  options={CHANNEL_OPTIONS}
                />
                <OrangeTextField
                  size="xs"
                  type="date"
                  value={row.date}
                  onChange={(v) => updateField(row.rowId, 'date', v)}
                />
                <OrangeTextField
                  size="xs"
                  type="number"
                  step="0.01"
                  placeholder="金额（可空）"
                  value={row.amount}
                  onChange={(v) => updateField(row.rowId, 'amount', v)}
                />
                <OrangeTextField
                  size="xs"
                  placeholder="证书编号 *"
                  value={row.cert_no}
                  onChange={(v) => updateField(row.rowId, 'cert_no', v)}
                  className="col-span-2 sm:col-span-1"
                />
                <OrangeTextField
                  size="xs"
                  placeholder="捐赠人 *"
                  value={row.name}
                  onChange={(v) => updateField(row.rowId, 'name', v)}
                />
                <OrangeTextField
                  size="xs"
                  placeholder="助力效应（选填）"
                  value={row.effect}
                  onChange={(v) => updateField(row.rowId, 'effect', v)}
                  className="sm:col-span-2"
                />
              </div>

              <div className="hidden items-start justify-end md:flex">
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
