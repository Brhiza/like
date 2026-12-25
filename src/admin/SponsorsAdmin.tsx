import { useMemo, useState } from 'react';
import { Layers, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  OrangeAdaptiveColumns,
  OrangeAvatar,
  OrangeButton,
  OrangeCard,
  OrangeDataTable,
  OrangeMetricCard,
  OrangeSearchBar,
  useOrangeToast,
  type OrangeColumnDef,
} from 'orange-ui-web';
import { fmtAmount, fmtCurrency, fmtIsoTime } from '../lib/format.js';
import type { SponsorRecord, SponsorsPayload } from '../types/like.js';
import { deleteSponsor } from './api.js';
import { ConfirmDialog } from './ConfirmDialog.js';
import { SponsorBatchDialog } from './SponsorBatchDialog.js';
import { SponsorFormDialog } from './SponsorFormDialog.js';

interface SponsorsAdminProps {
  data: SponsorsPayload | null;
  loading: boolean;
  onRefresh: () => Promise<void>;
}

export function SponsorsAdmin({ data, loading, onRefresh }: SponsorsAdminProps) {
  const { showToast } = useOrangeToast();
  const [query, setQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [batchOpen, setBatchOpen] = useState(false);
  const [editing, setEditing] = useState<SponsorRecord | null>(null);
  const [deleting, setDeleting] = useState<SponsorRecord | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const sponsors = data?.sponsors ?? [];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sponsors;
    return sponsors.filter((s) =>
      [s.name, s.message, s.date].filter(Boolean).join(' ').toLowerCase().includes(q),
    );
  }, [sponsors, query]);

  const totalAmount = useMemo(
    () => sponsors.reduce((sum, s) => sum + (Number(s.amount) || 0), 0),
    [sponsors],
  );

  const columns: OrangeColumnDef<SponsorRecord>[] = useMemo(
    () => [
      {
        key: 'date',
        header: '日期',
        priority: 1,
        sortable: true,
        sortValue: (s) => s.date,
        render: (s) => <span className="like-num whitespace-nowrap text-[13px]">{s.date}</span>,
      },
      {
        key: 'name',
        header: '赞赏人',
        priority: 1,
        render: (s) => (
          <div className="flex min-w-0 items-center gap-2">
            <OrangeAvatar name={s.name} size={26} />
            <span className="truncate font-medium text-[var(--orange-text-primary)]">{s.name}</span>
          </div>
        ),
      },
      {
        key: 'amount',
        header: '金额',
        align: 'right',
        priority: 1,
        sortable: true,
        sortValue: (s) => Number(s.amount) || 0,
        render: (s) => (
          <span className="like-num font-semibold text-[var(--orange-primary)]">
            ¥{fmtAmount(s.amount)}
          </span>
        ),
      },
      {
        key: 'message',
        header: '留言',
        priority: 2,
        wrap: true,
        render: (s) => (
          <span className="text-[13px] text-[var(--orange-text-secondary)]">{s.message || '—'}</span>
        ),
      },
      {
        key: 'actions',
        header: '操作',
        align: 'right',
        priority: 1,
        render: (s) => (
          <div className="inline-flex items-center justify-end gap-1">
            <button
              type="button"
              aria-label={`编辑 ${s.name}`}
              onClick={(e) => {
                e.stopPropagation();
                setEditing(s);
                setFormOpen(true);
              }}
              className="orange-press-button inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--orange-text-secondary)] hover:bg-[var(--orange-button-gray-fill)] hover:text-[var(--orange-text-primary)]"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={`删除 ${s.name}`}
              onClick={(e) => {
                e.stopPropagation();
                setDeleting(s);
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
      await deleteSponsor(deleting.id);
      showToast('赞赏记录已删除', 'success');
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
        <OrangeMetricCard label="赞赏人次" value={loading ? '—' : String(sponsors.length)} />
        <OrangeMetricCard label="累计金额" value={loading ? '—' : fmtCurrency(totalAmount)} />
        <OrangeMetricCard label="最后更新" value={loading ? '—' : fmtIsoTime(data?.updated)} />
      </OrangeAdaptiveColumns>

      <OrangeCard className="flex flex-col gap-2.5 p-3 sm:flex-row sm:items-center sm:justify-between">
        <OrangeSearchBar
          value={query}
          onChange={setQuery}
          placeholder="搜索姓名或留言…"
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
            新增赞赏
          </OrangeButton>
        </div>
      </OrangeCard>

      <OrangeDataTable
        data={filtered}
        columns={columns}
        rowKey={(s) => s.id}
        loading={loading}
        mobileMode="cards"
        pagination
        defaultPageSize={20}
        emptyTitle="暂无赞赏记录"
        label="赞赏名单列表"
      />

      <SponsorFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editing={editing}
        onSaved={onRefresh}
      />

      <SponsorBatchDialog
        open={batchOpen}
        onOpenChange={setBatchOpen}
        onSaved={onRefresh}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(next) => {
          if (!next) setDeleting(null);
        }}
        title="删除赞赏记录"
        description={deleting ? `确定删除「${deleting.name}」（¥${fmtAmount(deleting.amount)} · ${deleting.date}）吗？` : ''}
        busy={deleteBusy}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
