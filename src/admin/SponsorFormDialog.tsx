import { useEffect, useRef, useState, type ClipboardEvent } from 'react';
import { Sparkles, Upload } from 'lucide-react';
import {
  OrangeBannerTip,
  OrangeButton,
  OrangeDialog,
  OrangeField,
  OrangeFileDropzone,
  OrangeTextField,
  useOrangeToast,
} from 'orange-ui-web';
import {
  compressImage,
  extractClipboardImage,
  fileToBase64,
  fmtSize,
} from '../lib/image.js';
import type { SponsorRecord } from '../types/like.js';
import { aiExtractSponsor, saveSponsor } from './api.js';

interface SponsorFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: SponsorRecord | null;
  onSaved: () => Promise<void> | void;
}

export function SponsorFormDialog({
  open,
  onOpenChange,
  editing,
  onSaved,
}: SponsorFormDialogProps) {
  const { showToast } = useOrangeToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState('');
  const [message, setMessage] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setAiNote(null);
    setSelectedFile(null);
    setPreviewUrl(null);
    if (editing) {
      setName(editing.name || '');
      setAmount(String(editing.amount));
      setDate(editing.date || '');
      setMessage(editing.message || '');
    } else {
      setName('');
      setAmount('');
      setDate(new Date().toISOString().slice(0, 10));
      setMessage('');
    }
  }, [open, editing]);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  const handleFilePicked = (file: File) => {
    setSelectedFile(file);
    setError(null);
    setAiNote(null);
  };

  const handlePaste = (e: ClipboardEvent<HTMLDivElement>) => {
    const file = extractClipboardImage(e);
    if (file) {
      e.preventDefault();
      handleFilePicked(file);
      showToast('已粘贴赞赏截图，可点击 AI 识别', 'info');
    }
  };

  const handleAiExtract = async () => {
    if (!selectedFile) {
      setError('请先选择或粘贴赞赏截图');
      return;
    }
    setAiBusy(true);
    setError(null);
    try {
      const compressed = await compressImage(selectedFile, { maxDim: 1600, quality: 0.84 });
      const b64 = await fileToBase64(compressed.blob);
      const extracted = await aiExtractSponsor(b64, compressed.mimeType);
      if (extracted.name) setName(extracted.name);
      if (extracted.amount != null) setAmount(String(extracted.amount));
      if (extracted.date && /^\d{4}-\d{2}-\d{2}$/.test(extracted.date)) setDate(extracted.date);
      if (extracted.message) setMessage(extracted.message);
      const meta = [
        extracted.confidence != null ? `置信度 ${Math.round(extracted.confidence * 100)}%` : null,
        extracted.notes,
      ]
        .filter(Boolean)
        .join(' · ');
      setAiNote(meta || 'AI 已回填字段，截图不会上传到仓库');
      showToast('AI 识别完成，请核对字段', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setAiBusy(false);
    }
  };

  const handleSubmit = async () => {
    setError(null);
    const parsedAmount = Number(amount.trim());
    if (amount.trim() === '' || !Number.isFinite(parsedAmount) || parsedAmount < 0) {
      setError('请输入有效的金额');
      return;
    }
    const trimmedDate = date.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmedDate)) {
      setError('日期格式应为 YYYY-MM-DD');
      return;
    }

    setSaving(true);
    try {
      await saveSponsor(editing?.id ?? null, {
        id: editing?.id,
        name: name.trim() || '匿名',
        amount: Number(parsedAmount.toFixed(2)),
        date: trimmedDate,
        message: message.trim() || null,
      });
      showToast(editing ? '赞赏记录已更新' : '赞赏记录已新增', 'success');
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
      size="md"
      title={editing ? '编辑赞赏' : '新增赞赏'}
      footer={
        <div className="flex justify-end gap-2">
          <OrangeButton
            variant="secondary"
            size="sm"
            disabled={saving}
            onClick={() => onOpenChange(false)}
          >
            取消
          </OrangeButton>
          <OrangeButton size="sm" loading={saving} onClick={handleSubmit}>
            {editing ? '保存修改' : '提交保存'}
          </OrangeButton>
        </div>
      }
    >
      <div className="flex flex-col gap-2.5" onPaste={handlePaste}>
        {error && <OrangeBannerTip tone="destructive" title={error} />}
        {aiNote && <OrangeBannerTip tone="info" title={aiNote} />}

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[160px_minmax(0,1fr)] sm:gap-3">
          {/* 手机端单行紧凑识图条 */}
          <div className="flex items-center gap-2 rounded-[12px] border border-[var(--orange-card-border)] bg-[var(--orange-input-surface)]/60 p-2 sm:hidden">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFilePicked(f);
                e.currentTarget.value = '';
              }}
            />
            {previewUrl && (
              <img
                src={previewUrl}
                alt="截图预览"
                className="h-10 w-10 shrink-0 rounded-[8px] border border-[var(--orange-card-border)] object-cover"
              />
            )}
            <OrangeButton
              size="sm"
              variant="secondary"
              disabled={aiBusy || saving}
              onClick={() => fileInputRef.current?.click()}
              className="min-w-0 flex-1 gap-1.5"
            >
              <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {selectedFile ? `${fmtSize(selectedFile.size)}` : '选择截图'}
              </span>
            </OrangeButton>
            <OrangeButton
              size="sm"
              variant="secondary"
              disabled={!selectedFile || aiBusy || saving}
              loading={aiBusy}
              onClick={handleAiExtract}
              className="shrink-0 gap-1"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              AI 识图
            </OrangeButton>
          </div>

          {/* 平板/桌面端竖排拖拽区 */}
          <div className="hidden flex-col gap-2 sm:flex">
            {previewUrl && (
              <img
                src={previewUrl}
                alt="截图预览"
                className="max-h-[160px] w-full rounded-[12px] border border-[var(--orange-card-border)] bg-[var(--orange-input-surface)] object-contain"
              />
            )}
            <OrangeFileDropzone
              accept="image/*"
              multiple={false}
              label="选择截图"
              description={selectedFile ? `${fmtSize(selectedFile.size)}` : '可粘贴，不入库'}
              onFiles={(files) => {
                if (files[0]) handleFilePicked(files[0]);
              }}
            />
            <OrangeButton
              size="sm"
              variant="secondary"
              disabled={!selectedFile || aiBusy || saving}
              loading={aiBusy}
              onClick={handleAiExtract}
              className="w-full gap-1.5"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              AI 识图
            </OrangeButton>
          </div>

          <div className="flex flex-col gap-2.5">
            <OrangeField label="赞赏人昵称（留空为匿名）">
              <OrangeTextField value={name} onChange={setName} size="sm" placeholder="匿名" />
            </OrangeField>
            <div className="grid grid-cols-2 gap-2.5">
              <OrangeField label="金额（元）" required>
                <OrangeTextField
                  type="number"
                  step="0.01"
                  value={amount}
                  onChange={setAmount}
                  size="sm"
                  placeholder="5.00"
                />
              </OrangeField>
              <OrangeField label="日期" required>
                <OrangeTextField type="date" value={date} onChange={setDate} size="sm" />
              </OrangeField>
            </div>
            <OrangeField label="留言（选填）">
              <textarea
                rows={2}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="例如 感谢分享"
                className="w-full resize-none rounded-[12px] border border-transparent bg-[var(--orange-input-surface)] px-3 py-2 text-[14px] text-[var(--orange-text-primary)] placeholder:text-[var(--orange-text-hint)] focus:border-[var(--orange-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--orange-primary)]/20"
              />
            </OrangeField>
          </div>
        </div>
      </div>
    </OrangeDialog>
  );
}
