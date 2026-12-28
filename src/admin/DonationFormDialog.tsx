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
import { assetUrl } from '../lib/format.js';
import {
  compressImage,
  extractClipboardImage,
  fileToBase64,
  fmtSize,
} from '../lib/image.js';
import type { DonationRecord } from '../types/like.js';
import { saveDonation, uploadImage } from './api.js';
import { extractDonationFromFile, type OcrStage } from './ocr/index.js';

interface DonationFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: DonationRecord | null;
  foundations: string[];
  onSaved: () => Promise<void> | void;
}

export function DonationFormDialog({
  open,
  onOpenChange,
  editing,
  foundations,
  onSaved,
}: DonationFormDialogProps) {
  const win = useOrangeWindow();
  const isPhone = win.formFactor === 'phone';
  const { showToast } = useOrangeToast();
  const runGenRef = useRef(0);
  const [name, setName] = useState('李柯');
  const [project, setProject] = useState('');
  const [foundation, setFoundation] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState('');
  const [certNo, setCertNo] = useState('');
  const [effect, setEffect] = useState('');
  const [imagePath, setImagePath] = useState('');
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
      setName(editing.name || '李柯');
      setProject(editing.project || '');
      setFoundation(editing.foundation || '');
      setAmount(editing.amount == null ? '' : String(editing.amount));
      setDate(editing.date || '');
      setCertNo(editing.cert_no || '');
      setEffect(editing.effect || '');
      setImagePath(editing.image || '');
    } else {
      setName('李柯');
      setProject('');
      setFoundation('');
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

  const runOcr = useCallback(
    async (file: File) => {
      const gen = ++runGenRef.current;
      setOcrBusy(true);
      setOcrStage('recognizing');
      setError(null);
      setOcrNote(null);
      try {
        const extracted = await extractDonationFromFile(file, foundations, (stage) => {
          if (gen === runGenRef.current) setOcrStage(stage);
        });
        if (gen !== runGenRef.current) return;
        if (extracted.name) setName(extracted.name);
        if (extracted.project) setProject(extracted.project);
        if (extracted.foundation) setFoundation(extracted.foundation);
        if (extracted.amount != null) setAmount(String(extracted.amount));
        if (extracted.date && /^\d{4}-\d{2}-\d{2}$/.test(extracted.date)) setDate(extracted.date);
        if (extracted.cert_no) setCertNo(extracted.cert_no);
        if (extracted.effect) setEffect(extracted.effect);
        setOcrNote(extracted.notes || '端侧识别完成，请核对后保存');
      } catch (err) {
        if (gen !== runGenRef.current) return;
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        if (gen === runGenRef.current) setOcrBusy(false);
      }
    },
    [foundations],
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
          channel: 'other',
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
      size="lg"
      padding="compact"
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
        {ocrNote && <OrangeBannerTip tone="info" title={ocrNote} />}

        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-[200px_minmax(0,1fr)] md:gap-4">
          <div className="flex flex-col gap-2.5">
            {!isPhone && displayImg && (
              <img
                src={displayImg}
                alt="证书预览"
                className="max-h-[210px] w-full rounded-[12px] border border-[var(--orange-card-border)] bg-[var(--orange-input-surface)] object-contain"
              />
            )}
            <OrangeFileDropzone
              layout="auto"
              accept="image/*"
              multiple={false}
              disabled={ocrBusy || saving}
              label="选择证书图片"
              compactLabel={selectedFile ? fmtSize(selectedFile.size) : '选证书自动识别'}
              description={selectedFile ? `${selectedFile.name} (${fmtSize(selectedFile.size)})` : '选图或粘贴即识别'}
              preview={
                displayImg ? (
                  <img
                    src={displayImg}
                    alt="证书预览"
                    className="h-10 w-8 rounded-[6px] border border-[var(--orange-card-border)] object-cover"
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

          <div className="grid grid-cols-2 gap-2.5">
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
            <div className="col-span-2 grid grid-cols-[92px_minmax(0,1fr)] gap-2.5">
              <OrangeField label="捐赠人" required>
                <OrangeTextField value={name} onChange={setName} size="sm" />
              </OrangeField>
              <OrangeField label="证书编号" required>
                <OrangeTextField value={certNo} onChange={setCertNo} size="sm" />
              </OrangeField>
            </div>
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
