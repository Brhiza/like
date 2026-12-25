import { useMemo, useState } from 'react';
import { Layers, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  OrangeButton,
  OrangeCard,
  OrangeDataTable,
  OrangeImageViewer,
  OrangePagination,
  OrangeSearchBar,
  OrangeTag,
  useOrangeToast,
  useOrangeWindow,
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
  other: 'neutral',
} as const;

const CHANNEL_TEXT_COLOR = {
  txgy: 'text-[#C26A16] dark:text-[#F0A854]',
  xwgc: 'text-[#1E7E4E] dark:text-[#65C493]',
  other: 'text-[var(--orange-text-secondary)]',
} as const;

const PAGE_SIZE = 20;

export function DonationsAdmin({ data, loading, onRefresh }: DonationsAdminProps) {
  const win = useOrangeWindow();
  const isPhone = win.formFactor === 'phone';
  const { showToast } = useOrangeToast();
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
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

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const pageRecords = useMemo(
    () => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filtered, safePage],
  );

  const handleQueryChange = (next: string) => {
    setQuery(next);
    setPage(1);
  };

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
        align: 'center',
        priority: 1,
        render: (r) => (
          <div className="inline-flex items-center justify-center gap-1">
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

  const shortUpdated = fmtIsoTime(data?.updated);

  return (
    <div className="flex flex-col gap-2.5 sm:gap-3">
      {isPhone ? (
        <div className="flex items-center justify-between gap-2 rounded-[12px] border border-[var(--orange-card-border)] bg-[var(--orange-card-surface)] px-3 py-2">
          <div className="flex min-w-0 items-baseline gap-1.5">
            <span className="like-num text-[13px] font-semibold text-[var(--orange-text-primary)]">
              {loading ? '—' : `${records.length} 份`}
            </span>
            <span className="text-[12px] text-[var(--orange-text-tertiary)]">·</span>
            <span className="like-num text-[14px] font-bold text-[var(--orange-primary)]">
              {loading ? '—' : fmtCurrency(totalAmount)}
            </span>
          </div>
          <span className="like-num shrink-0 text-[11px] text-[var(--orange-text-tertiary)]">
            {loading ? '—' : shortUpdated}
          </span>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2.5">
          <div className="flex items-baseline justify-between gap-2 rounded-[12px] border border-[var(--orange-card-border)] bg-[var(--orange-card-surface)] px-3.5 py-2.5">
            <span className="text-[12px] text-[var(--orange-text-secondary)]">证书数</span>
            <span className="like-num text-[18px] font-bold text-[var(--orange-text-primary)]">
              {loading ? '—' : records.length}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2 rounded-[12px] border border-[var(--orange-card-border)] bg-[var(--orange-card-surface)] px-3.5 py-2.5">
            <span className="text-[12px] text-[var(--orange-text-secondary)]">累计捐赠</span>
            <span className="like-num text-[18px] font-bold text-[var(--orange-primary)]">
              {loading ? '—' : fmtCurrency(totalAmount)}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2 rounded-[12px] border border-[var(--orange-card-border)] bg-[var(--orange-card-surface)] px-3.5 py-2.5">
            <span className="text-[12px] text-[var(--orange-text-secondary)]">最后更新</span>
            <span className="like-num truncate text-[13px] font-semibold text-[var(--orange-text-primary)]">
              {loading ? '—' : shortUpdated}
            </span>
          </div>
        </div>
      )}

      {isPhone ? (
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-2 gap-2">
            <OrangeButton
              size="sm"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
              className="w-full gap-1.5"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              新增公益
            </OrangeButton>
            <OrangeButton
              size="sm"
              variant="secondary"
              onClick={() => setBatchOpen(true)}
              className="w-full gap-1.5"
            >
              <Layers className="h-4 w-4" aria-hidden="true" />
              批量导入
            </OrangeButton>
          </div>
          <OrangeSearchBar
            value={query}
            onChange={handleQueryChange}
            placeholder="搜索项目、基金会、证书号…"
            size="sm"
            className="w-full"
          />
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2.5">
          <OrangeSearchBar
            value={query}
            onChange={handleQueryChange}
            placeholder="搜索项目、基金会、证书号…"
            size="sm"
            className="w-full max-w-[320px]"
          />
          <div className="flex shrink-0 items-center gap-2">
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
              新增公益
            </OrangeButton>
          </div>
        </div>
      )}

      {isPhone ? (
        <div className="flex flex-col gap-2">
          <OrangeCard className="divide-y divide-[var(--orange-divider)] overflow-hidden p-0">
            {loading ? (
              <div className="px-3 py-8 text-center text-[13px] text-[var(--orange-text-secondary)]">
                加载中…
              </div>
            ) : pageRecords.length === 0 ? (
              <div className="px-3 py-8 text-center text-[13px] text-[var(--orange-text-secondary)]">
                {query.trim() ? '无匹配记录' : '暂无公益记录'}
              </div>
            ) : (
              pageRecords.map((r) => {
                const ch = inferChannel(r.image);
                return (
                  <div key={r.id} className="flex items-center gap-2.5 px-3 py-2">
                    <button
                      type="button"
                      onClick={() => setPreviewRec(r)}
                      aria-label={`预览 ${r.project} 证书`}
                      className="h-11 w-8 shrink-0 overflow-hidden rounded-[5px] border border-[var(--orange-card-border)] bg-[var(--orange-input-surface)]"
                    >
                      <img src={assetUrl(r.image)} alt="" loading="lazy" className="h-full w-full object-cover" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-[13.5px] font-semibold text-[var(--orange-text-primary)]">
                          {r.project}
                        </span>
                        <span className="like-num shrink-0 text-[13.5px] font-bold text-[var(--orange-primary)]">
                          {r.amount != null ? `¥${fmtAmount(r.amount)}` : '物资'}
                        </span>
                      </div>
                      <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[11px] text-[var(--orange-text-tertiary)]">
                        <span className="like-num shrink-0">{r.date}</span>
                        <span className={`shrink-0 font-medium ${CHANNEL_TEXT_COLOR[ch]}`}>
                          {CHANNEL_LABELS[ch]}
                        </span>
                        <span className="truncate">{r.foundation}</span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        aria-label={`编辑 ${r.project}`}
                        onClick={() => {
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
                        onClick={() => setDeleting(r)}
                        className="orange-press-button inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--orange-text-secondary)] hover:bg-[var(--orange-destructive)]/12 hover:text-[var(--orange-destructive)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </OrangeCard>

          {totalPages > 1 && (
            <div className="flex flex-col items-center gap-1 pt-0.5">
              <OrangePagination page={safePage} totalPages={totalPages} onPageChange={setPage} />
              <span className="like-num text-[11px] text-[var(--orange-text-tertiary)]">
                共 {filtered.length} 条
              </span>
            </div>
          )}
        </div>
      ) : (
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
      )}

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
