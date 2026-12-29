import { useCallback, useEffect, useRef, useState, type ClipboardEvent } from 'react';
import { ScanText } from 'lucide-react';
import {
  OrangeBannerTip,
  OrangeButton,
  OrangeDialog,
  OrangeField,
  OrangeFileDropzone,
  OrangeTextField,
  useOrangeToast,
  useOrangeWindow,
} from 'orange-ui-web';
import {
  extractClipboardImage,
  fmtSize,
} from '../lib/image.js';
import type { SponsorRecord } from '../types/like.js';
import { saveSponsor } from './api.js';
import { extractSponsorFromFile, type OcrStage } from './ocr/index.js';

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
  const win = useOrangeWindow();
  const isPhone = win.formFactor === 'phone';
  const { showToast } = useOrangeToast();
  const runGenRef = useRef(0);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState('');
  const [message, setMessage] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [ocrNote, setOcrNote] = useState<string | null>(null);
  const [ocrBusy, setOcrBusy] = useState(false);
  const [ocrStage, setOcrStage] = useState<OcrStage>('recognizing');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    runGenRef.current += 1;
    if (!open) {
      setOcrBusy(false);
      return;
    }
    setError(null);
    setOcrNote(null);
    setOcrBusy(false);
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

  const runOcr = useCallback(
    async (file: File) => {
      const gen = ++runGenRef.current;
      setOcrBusy(true);
      setOcrStage('recognizing');
      setError(null);
      setOcrNote(null);
      try {
        const extracted = await extractSponsorFromFile(file, (stage) => {
          if (gen === runGenRef.current) setOcrStage(stage);
        });
        if (gen !== runGenRef.current) return;
        if (!editing) {
          setName(extracted.name || '');
          setMessage(extracted.message || '');
        } else {
          if (extracted.name) setName(extracted.name);
          if (extracted.message) setMessage(extracted.message);
        }
        if (extracted.amount != null) setAmount(String(extracted.amount));
        if (extracted.date && /^\d{4}-\d{2}-\d{2}$/.test(extracted.date)) setDate(extracted.date);
        setOcrNote(extracted.notes || '端侧识别完成，请核对后保存');
      } catch (err) {
        if (gen !== runGenRef.current) return;
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        if (gen === runGenRef.current) setOcrBusy(false);
      }
    },
    [editing],
  );

  const handleFilePicked = (file: File) => {
    setSelectedFile(file);
    void runOcr(file);
  };

  const handlePaste = (e: ClipboardEvent<HTMLDivElement>) => {
    const file = extractClipboardImage(e);
    if (file) {
      e.preventDefault();
      handleFilePicked(file);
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

  const ocrBtnText = ocrBusy
    ? ocrStage === 'loading'
      ? '加载模型…'
      : '识别中…'
    : selectedFile
      ? '重新识别'
      : '本地识图';

  return (
    <OrangeDialog
      open={open}
      onOpenChange={(next) => {
        if (!saving) onOpenChange(next);
      }}
      size="md"
      padding="compact"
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
        {ocrNote && <OrangeBannerTip tone="info" title={ocrNote} />}

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[160px_minmax(0,1fr)] sm:gap-3">
          <div className="flex flex-col gap-2">
            {!isPhone && previewUrl && (
              <img
                src={previewUrl}
                alt="截图预览"
                className="max-h-[160px] w-full rounded-[12px] border border-[var(--orange-card-border)] bg-[var(--orange-input-surface)] object-contain"
              />
            )}
            <OrangeFileDropzone
              layout="auto"
              accept="image/*"
              multiple={false}
              disabled={ocrBusy || saving}
              label="选择截图"
              compactLabel={selectedFile ? fmtSize(selectedFile.size) : '选截图自动识别'}
              description={selectedFile ? `${fmtSize(selectedFile.size)}` : '选图或粘贴即识别'}
              preview={
                previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="截图预览"
                    className="h-10 w-10 rounded-[8px] border border-[var(--orange-card-border)] object-cover"
                  />
                ) : undefined
              }
              trailingAction={
                <OrangeButton
                  size="sm"
                  variant="secondary"
                  disabled={!selectedFile || ocrBusy || saving}
                  loading={ocrBusy}
                  onClick={() => {
                    if (selectedFile) void runOcr(selectedFile);
                  }}
                  className="gap-1"
                >
                  <ScanText className="h-3.5 w-3.5" aria-hidden="true" />
                  {ocrBtnText}
                </OrangeButton>
              }
              onFiles={(files) => {
                if (files[0]) handleFilePicked(files[0]);
              }}
            />
            {!isPhone && (
              <OrangeButton
                size="sm"
                variant="secondary"
                disabled={!selectedFile || ocrBusy || saving}
                loading={ocrBusy}
                onClick={() => {
                  if (selectedFile) void runOcr(selectedFile);
                }}
                className="w-full gap-1.5"
              >
                <ScanText className="h-4 w-4" aria-hidden="true" />
                {ocrBtnText}
              </OrangeButton>
            )}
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
