import { useEffect, useRef, useState, type ClipboardEvent } from 'react';
import { Sparkles, Upload } from 'lucide-react';
import {
  OrangeBannerTip,
  OrangeButton,
  OrangeDialog,
  OrangeField,
  OrangeFileDropzone,
  OrangeSelect,
  OrangeTextField,
  useOrangeToast,
} from 'orange-ui-web';
import { assetUrl, CHANNEL_LABELS, inferChannel } from '../lib/format.js';
import {
  compressImage,
  extractClipboardImage,
  fileToBase64,
  fmtSize,
} from '../lib/image.js';
import type { ChannelKey, DonationRecord } from '../types/like.js';
import { aiExtractDonation, saveDonation, uploadImage } from './api.js';

interface DonationFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: DonationRecord | null;
  foundations: string[];
  onSaved: () => Promise<void> | void;
}

const CHANNEL_OPTIONS = [
  { value: 'txgy', label: CHANNEL_LABELS.txgy },
  { value: 'xwgc', label: CHANNEL_LABELS.xwgc },
  { value: 'other', label: CHANNEL_LABELS.other },
];

export function DonationFormDialog({
  open,
  onOpenChange,
  editing,
  foundations,
  onSaved,
}: DonationFormDialogProps) {
  const { showToast } = useOrangeToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [name, setName] = useState('李柯');
  const [project, setProject] = useState('');
  const [foundation, setFoundation] = useState('');
  const [channel, setChannel] = useState<ChannelKey>('xwgc');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState('');
  const [certNo, setCertNo] = useState('');
  const [effect, setEffect] = useState('');
  const [imagePath, setImagePath] = useState('');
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
      setName(editing.name || '李柯');
      setProject(editing.project || '');
      setFoundation(editing.foundation || '');
      setChannel(inferChannel(editing.image));
      setAmount(editing.amount == null ? '' : String(editing.amount));
      setDate(editing.date || '');
      setCertNo(editing.cert_no || '');
      setEffect(editing.effect || '');
      setImagePath(editing.image || '');
    } else {
      setName('李柯');
      setProject('');
      setFoundation('');
      setChannel('xwgc');
      setAmount('');
      setDate(new Date().toISOString().slice(0, 10));
      setCertNo('');
      setEffect('');
      setImagePath('');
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
      showToast('已粘贴证书图片，可点击 AI 识别填表', 'info');
    }
  };

  const handleAiExtract = async () => {
    if (!selectedFile) {
      setError('请先选择或粘贴证书图片');
      return;
    }
    setAiBusy(true);
    setError(null);
    try {
      const compressed = await compressImage(selectedFile, { maxDim: 1600, quality: 0.84 });
      const b64 = await fileToBase64(compressed.blob);
      const extracted = await aiExtractDonation(b64, compressed.mimeType);
      if (extracted.name) setName(extracted.name);
      if (extracted.project) setProject(extracted.project);
      if (extracted.foundation) setFoundation(extracted.foundation);
      if (extracted.amount != null) setAmount(String(extracted.amount));
      if (extracted.date && /^\d{4}-\d{2}-\d{2}$/.test(extracted.date)) setDate(extracted.date);
      if (extracted.cert_no) setCertNo(extracted.cert_no);
      if (extracted.effect) setEffect(extracted.effect);
      if (extracted.channel) setChannel(extracted.channel);
      const meta = [
        extracted.confidence != null ? `置信度 ${Math.round(extracted.confidence * 100)}%` : null,
        extracted.notes,
      ]
        .filter(Boolean)
        .join(' · ');
      setAiNote(meta || 'AI 已回填字段，请核对后保存');
      showToast('AI 识别完成，请核对字段', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setAiBusy(false);
    }
  };

  const handleSubmit = async () => {
    setError(null);
    const trimmedName = name.trim();
    const trimmedProject = project.trim();
    const trimmedFoundation = foundation.trim();
    const trimmedDate = date.trim();
    const trimmedCertNo = certNo.trim();
    if (!trimmedName || !trimmedProject || !trimmedFoundation || !trimmedDate || !trimmedCertNo) {
      setError('姓名、项目、基金会、日期和证书编号均为必填');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmedDate)) {
      setError('日期格式应为 YYYY-MM-DD');
      return;
    }
    const parsedAmount = amount.trim() === '' ? null : Number(amount.trim());
    if (parsedAmount != null && (!Number.isFinite(parsedAmount) || parsedAmount < 0)) {
      setError('金额格式错误');
      return;
    }
    if (!selectedFile && !imagePath.trim()) {
      setError('请上传证书图片或保留已有图片路径');
      return;
    }

    setSaving(true);
    try {
      let finalImage = imagePath.trim();
      if (selectedFile) {
        const compressed = await compressImage(selectedFile, { maxDim: 1600, quality: 0.84 });
        const b64 = await fileToBase64(compressed.blob);
        const filename = `${trimmedDate}.${compressed.ext}`;
        finalImage = await uploadImage({
          filename,
          content_base64: b64,
          channel,
        });
      }
      await saveDonation(editing?.id ?? null, {
        id: editing?.id ?? trimmedCertNo,
        name: trimmedName,
        project: trimmedProject,
        foundation: trimmedFoundation,
        amount: parsedAmount,
        effect: effect.trim() || null,
        date: trimmedDate,
        cert_no: trimmedCertNo,
        image: finalImage,
      });
      showToast(editing ? '公益记录已更新' : '公益记录已新增', 'success');
      onOpenChange(false);
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const displayImg = previewUrl || (imagePath ? assetUrl(imagePath) : null);

  return (
    <OrangeDialog
      open={open}
      onOpenChange={(next) => {
        if (!saving) onOpenChange(next);
      }}
      size="lg"
      title={editing ? '编辑公益' : '新增公益'}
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

        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-[200px_minmax(0,1fr)] md:gap-4">
          {/* 手机/窄屏单行紧凑选图 + AI 识别条 */}
          <div className="flex items-center gap-2 rounded-[12px] border border-[var(--orange-card-border)] bg-[var(--orange-input-surface)]/60 p-2 md:hidden">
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
            {displayImg && (
              <img
                src={displayImg}
                alt="证书预览"
                className="h-11 w-9 shrink-0 rounded-[6px] border border-[var(--orange-card-border)] object-cover"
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
                {selectedFile ? `${fmtSize(selectedFile.size)}` : '选择证书'}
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

          {/* 桌面端竖排拖拽区 */}
          <div className="hidden flex-col gap-2.5 md:flex">
            {displayImg && (
              <img
                src={displayImg}
                alt="证书预览"
                className="max-h-[210px] w-full rounded-[12px] border border-[var(--orange-card-border)] bg-[var(--orange-input-surface)] object-contain"
              />
            )}
            <OrangeFileDropzone
              accept="image/*"
              multiple={false}
              label="选择证书图片"
              description={selectedFile ? `${selectedFile.name} (${fmtSize(selectedFile.size)})` : '或在此区域粘贴'}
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
              AI 识别并填表
            </OrangeButton>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <OrangeField label="捐赠人" required>
              <OrangeTextField value={name} onChange={setName} size="sm" />
            </OrangeField>
            <OrangeField label="渠道" required>
              <OrangeSelect
                size="sm"
                value={channel}
                onValueChange={(v) => setChannel(v as ChannelKey)}
                options={CHANNEL_OPTIONS}
              />
            </OrangeField>
            <OrangeField label="公益项目" required className="col-span-2">
              <OrangeTextField value={project} onChange={setProject} size="sm" />
            </OrangeField>
            <OrangeField label="基金会" required className="col-span-2">
              <OrangeTextField
                value={foundation}
                onChange={setFoundation}
                size="sm"
                list="like-foundation-list"
              />
              <datalist id="like-foundation-list">
                {foundations.map((f) => (
                  <option key={f} value={f} />
                ))}
              </datalist>
            </OrangeField>
            <OrangeField label="金额（实物留空）">
              <OrangeTextField
                type="number"
                step="0.01"
                value={amount}
                onChange={setAmount}
                size="sm"
                placeholder="例如 1000"
              />
            </OrangeField>
            <OrangeField label="日期" required>
              <OrangeTextField type="date" value={date} onChange={setDate} size="sm" />
            </OrangeField>
            <OrangeField label="证书编号" required className="col-span-2">
              <OrangeTextField value={certNo} onChange={setCertNo} size="sm" />
            </OrangeField>
            <OrangeField label="助力效应（选填）" className="col-span-2">
              <OrangeTextField
                value={effect}
                onChange={setEffect}
                size="sm"
                placeholder="例如 为受灾家庭带来物资"
              />
            </OrangeField>
            {imagePath && !selectedFile && (
              <OrangeField label="当前图片路径" className="col-span-2">
                <OrangeTextField value={imagePath} onChange={setImagePath} size="sm" />
              </OrangeField>
            )}
          </div>
        </div>
      </div>
    </OrangeDialog>
  );
}
