import { useMemo, useState } from 'react';
import { Layers, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  OrangeAdaptiveColumns,
  OrangeButton,
  OrangeCard,
  OrangeDataTable,
  OrangeImageViewer,
  OrangeMetricCard,
  OrangeSearchBar,
  OrangeTag,
  useOrangeToast,
  type OrangeColumnDef,
} from 'orange-ui-web';
import {
  CHANNEL_LABELS,
  assetUrl,
  fmtAmount,
  fmtCurrency,
  fmtIsoTime,
  inferChannel,
} from '../lib/format.js';
import type { DonationRecord, DonationsPayload } from '../types/like.js';
import { deleteDonation } from './api.js';
import { ConfirmDialog } from './ConfirmDialog.js';
import { DonationBatchDialog } from './DonationBatchDialog.js';
import { DonationFormDialog } from './DonationFormDialog.js';

interface DonationsAdminProps {
  data: DonationsPayload | null;
  loading: boolean;
  onRefresh: () => Promise<void>;
}

const CHANNEL_TONE = {
  txgy: 'warning',
  xwgc: 'success',
  other: 'primary',
} as const;

export function DonationsAdmin({ data, loading, onRefresh }: DonationsAdminProps) {
  const { showToast } = useOrangeToast();
  const [query, setQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [batchOpen, setBatchOpen] = useState(false);
  const [editing, setEditing] = useState<DonationRecord | null>(null);
  const [deleting, setDeleting] = useState<DonationRecord | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [previewRec, setPreviewRec] = useState<DonationRecord | null>(null);

  const records = data?.records ?? [];
  const foundations = useMemo(
    () => [...new Set(records.map((r) => r.foundation).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'zh-CN')),
    [records],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return records;
    return records.filter((r) =>
      [r.project, r.foundation, r.cert_no, r.name, r.effect].filter(Boolean).join(' ').toLowerCase().includes(q),
    );
  }, [records, query]);

  const totalAmount = useMemo(
    () => records.reduce((s, r) => s + (r.amount != null ? Number(r.amount) || 0 : 0), 0),
    [records],
  );

  const columns: OrangeColumnDef<DonationRecord>[] = useMemo(
    () => [
      {
        key: 'date',
        header: '日期',
        priority: 1,
        sortable: true,
        sortValue: (r) => r.date,
        render: (r) => <span className="like-num whitespace-nowrap text-[13px]">{r.date}</span>,
      },
      {
        key: 'project',
        header: '项目',
        priority: 1,
        wrap: true,
        render: (r) => <span className="font-medium text-[var(--orange-text-primary)]">{r.project}</span>,
      },
      {
        key: 'foundation',
        header: '基金会',
        priority: 2,
        wrap: true,
        render: (r) => <span className="text-[13px] text-[var(--orange-text-secondary)]">{r.foundation}</span>,
      },
      {
        key: 'channel',
        header: '渠道',
        priority: 2,
        render: (r) => {
          const ch = inferChannel(r.image);
          return <OrangeTag tone={CHANNEL_TONE[ch]}>{CHANNEL_LABELS[ch]}</OrangeTag>;
        },
      },
      {
        key: 'amount',
        header: '金额',
        align: 'right',
        priority: 1,
        sortable: true,
        sortValue: (r) => r.amount ?? -1,
        render: (r) => (
          <span className="like-num font-semibold text-[var(--orange-text-primary)]">
            {r.amount != null ? `¥${fmtAmount(r.amount)}` : '物资'}
          </span>
        ),
      },
      {
        key: 'cert_no',
        header: '证书号',
        priority: 3,
        render: (r) => <span className="like-mono text-[12px] text-[var(--orange-text-tertiary)]">{r.cert_no}</span>,
      },
      {
        key: 'image',
        header: '证书',
        priority: 3,
        render: (r) => (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPreviewRec(r);
            }}
            aria-label={`预览 ${r.project} 证书`}
            className="inline-flex h-10 w-8 overflow-hidden rounded-[6px] border border-[var(--orange-card-border)]"
          >
            <img src={assetUrl(r.image)} alt="" loading="lazy" className="h-full w-full object-cover" />
          </button>
        ),
      },
      {
        key: 'actions',
        header: '操作',
        align: 'right',
        priority: 1,
        render: (r) => (
          <div className="inline-flex items-center justify-end gap-1">
            <button
              type="button"
              aria-label={`编辑 ${r.project}`}
              onClick={(e) => {
                e.stopPropagation();
                setEditing(r);
                setFormOpen(true);
              }}
              className="orange-press-button inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--orange-text-secondary)] hover:bg-[var(--orange-button-gray-fill)] hover:text-[var(--orange-text-primary)]"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={`删除 ${r.project}`}
              onClick={(e) => {
                e.stopPropagation();
                setDeleting(r);
              }}
              className="orange-press-button inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--orange-text-secondary)] hover:bg-[var(--orange-destructive)]/12 hover:text-[var(--orange-destructive)]"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ),
      },
    ],
    [],
  );

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await deleteDonation(deleting.id);
      showToast('公益记录已删除', 'success');
      setDeleting(null);
      await onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), 'destructive');
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <OrangeAdaptiveColumns compactColumns={2} foldColumns={3} desktopColumns={3} ultrawideColumns={3} gap={12}>
        <OrangeMetricCard label="证书数" value={loading ? '—' : String(records.length)} />
        <OrangeMetricCard label="累计捐赠" value={loading ? '—' : fmtCurrency(totalAmount)} />
        <OrangeMetricCard label="最后更新" value={loading ? '—' : fmtIsoTime(data?.updated)} />
      </OrangeAdaptiveColumns>

      <OrangeCard className="flex flex-col gap-2.5 p-3 sm:flex-row sm:items-center sm:justify-between">
        <OrangeSearchBar
          value={query}
          onChange={setQuery}
          placeholder="搜索项目、基金会、证书号…"
          size="sm"
          className="w-full sm:max-w-[340px]"
        />
        <div className="flex flex-wrap items-center gap-2">
          <OrangeButton size="sm" variant="secondary" onClick={() => setBatchOpen(true)} className="gap-1.5">
            <Layers className="h-4 w-4" aria-hidden="true" />
            批量导入
          </OrangeButton>
          <OrangeButton
            size="sm"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
            className="gap-1.5"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            新增记录
          </OrangeButton>
        </div>
      </OrangeCard>

      <OrangeDataTable
        data={filtered}
        columns={columns}
        rowKey={(r) => r.id}
        loading={loading}
        mobileMode="cards"
        pagination
        defaultPageSize={20}
        emptyTitle="暂无公益记录"
        label="公益记录列表"
      />

      <DonationFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editing={editing}
        foundations={foundations}
        onSaved={onRefresh}
      />

      <DonationBatchDialog
        open={batchOpen}
        onOpenChange={setBatchOpen}
        foundations={foundations}
        onSaved={onRefresh}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(next) => {
          if (!next) setDeleting(null);
        }}
        title="删除公益记录"
        description={deleting ? `确定删除「${deleting.project}」（${deleting.cert_no}）吗？` : ''}
        busy={deleteBusy}
        onConfirm={confirmDelete}
      />

      <OrangeImageViewer
        open={Boolean(previewRec)}
        onOpenChange={(next) => {
          if (!next) setPreviewRec(null);
        }}
        items={
          previewRec
            ? [
                {
                  id: previewRec.id,
                  src: assetUrl(previewRec.image),
                  alt: previewRec.project,
                  caption: `${previewRec.project} · ${previewRec.date} · ${previewRec.cert_no}`,
                },
              ]
            : []
        }
      />
    </div>
  );
}
