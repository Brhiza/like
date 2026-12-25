import { useMemo, useState } from 'react';
import { Layers, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  OrangeAvatar,
  OrangeButton,
  OrangeCard,
  OrangeDataTable,
  OrangePagination,
  OrangeSearchBar,
  useOrangeToast,
  useOrangeWindow,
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

const PAGE_SIZE = 20;

export function SponsorsAdmin({ data, loading, onRefresh }: SponsorsAdminProps) {
  const win = useOrangeWindow();
  const isPhone = win.formFactor === 'phone';
  const { showToast } = useOrangeToast();
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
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

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const pageSponsors = useMemo(
    () => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filtered, safePage],
  );

  const handleQueryChange = (next: string) => {
    setQuery(next);
    setPage(1);
  };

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
        align: 'center',
        priority: 1,
        render: (s) => (
          <div className="inline-flex items-center justify-center gap-1">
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

  const shortUpdated = fmtIsoTime(data?.updated);

  return (
    <div className="flex flex-col gap-2.5 sm:gap-3">
      {isPhone ? (
        <div className="flex items-center justify-between gap-2 rounded-[12px] border border-[var(--orange-card-border)] bg-[var(--orange-card-surface)] px-3 py-2">
          <div className="flex min-w-0 items-baseline gap-1.5">
            <span className="like-num text-[13px] font-semibold text-[var(--orange-text-primary)]">
              {loading ? '—' : `${sponsors.length} 人次`}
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
            <span className="text-[12px] text-[var(--orange-text-secondary)]">赞赏人次</span>
            <span className="like-num text-[18px] font-bold text-[var(--orange-text-primary)]">
              {loading ? '—' : sponsors.length}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2 rounded-[12px] border border-[var(--orange-card-border)] bg-[var(--orange-card-surface)] px-3.5 py-2.5">
            <span className="text-[12px] text-[var(--orange-text-secondary)]">累计金额</span>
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
              新增赞赏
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
            placeholder="搜索姓名或留言…"
            size="sm"
            className="w-full"
          />
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2.5">
          <OrangeSearchBar
            value={query}
            onChange={handleQueryChange}
            placeholder="搜索姓名或留言…"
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
              新增赞赏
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
            ) : pageSponsors.length === 0 ? (
              <div className="px-3 py-8 text-center text-[13px] text-[var(--orange-text-secondary)]">
                {query.trim() ? '无匹配记录' : '暂无赞赏记录'}
              </div>
            ) : (
              pageSponsors.map((s) => (
                <div key={s.id} className="flex items-center gap-2.5 px-3 py-2">
                  <OrangeAvatar name={s.name} size={28} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="flex min-w-0 items-baseline gap-1.5">
                        <span className="truncate text-[13.5px] font-semibold text-[var(--orange-text-primary)]">
                          {s.name}
                        </span>
                        <span className="like-num shrink-0 text-[11px] text-[var(--orange-text-tertiary)]">
                          {s.date}
                        </span>
                      </div>
                      <span className="like-num shrink-0 text-[13.5px] font-bold text-[var(--orange-primary)]">
                        ¥{fmtAmount(s.amount)}
                      </span>
                    </div>
                    {s.message && (
                      <p className="mt-0.5 line-clamp-2 text-[12px] leading-[1.35] text-[var(--orange-text-secondary)]">
                        {s.message}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      aria-label={`编辑 ${s.name}`}
                      onClick={() => {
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
                      onClick={() => setDeleting(s)}
                      className="orange-press-button inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--orange-text-secondary)] hover:bg-[var(--orange-destructive)]/12 hover:text-[var(--orange-destructive)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))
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
          rowKey={(s) => s.id}
          loading={loading}
          mobileMode="cards"
          pagination
          defaultPageSize={20}
          emptyTitle="暂无赞赏记录"
          label="赞赏名单列表"
        />
      )}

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
