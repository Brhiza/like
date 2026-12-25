import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FolderGit2,
  HandHeart,
  HeartHandshake,
  LayoutDashboard,
  Settings,
  Users,
} from 'lucide-react';
import {
  OrangeAdaptiveScaffold,
  OrangeButton,
  OrangeHotCornerButton,
  OrangeImageViewer,
  OrangeThemeProvider,
  OrangeToastProvider,
  OrangeTooltipProvider,
  useOrangeWindow,
  type OrangeMediaItem,
  type OrangeNavItem,
  type OrangeThemeMode,
} from 'orange-ui-web';
import {
  ThemeToggle,
  readStoredThemeMode,
  writeStoredThemeMode,
} from '../components/ThemeToggle.js';
import {
  assetUrl,
  computeDonationStats,
  computeSponsorStats,
  fmtAmount,
  fmtDate,
} from '../lib/format.js';
import type {
  ChannelKey,
  DonationFilterState,
  DonationRecord,
  DonationsPayload,
  SponsorFilterState,
  SponsorRecord,
  SponsorsPayload,
} from '../types/like.js';
import { DonationsSection } from './DonationsSection.js';
import { OverviewSection } from './OverviewSection.js';
import { ProjectsSection } from './ProjectsSection.js';
import { SponsorsSection } from './SponsorsSection.js';
import { SupportModal, type SupportTab } from './SupportModal.js';

type SectionId = 'overview' | 'donations' | 'sponsors' | 'projects';

const VALID_SECTIONS = new Set<SectionId>(['overview', 'donations', 'sponsors', 'projects']);

function readSectionFromHash(): SectionId {
  if (typeof window === 'undefined') return 'overview';
  const hash = window.location.hash.replace(/^#/, '') as SectionId;
  return VALID_SECTIONS.has(hash) ? hash : 'overview';
}

function PublicShell() {
  const win = useOrangeWindow();
  const [section, setSection] = useState<SectionId>(readSectionFromHash);
  const [donations, setDonations] = useState<DonationRecord[]>([]);
  const [sponsors, setSponsors] = useState<SponsorRecord[]>([]);
  const [loadingDonations, setLoadingDonations] = useState(true);
  const [loadingSponsors, setLoadingSponsors] = useState(true);
  const [donationError, setDonationError] = useState<string | null>(null);
  const [sponsorError, setSponsorError] = useState<string | null>(null);

  const [donationFilter, setDonationFilter] = useState<DonationFilterState>({
    q: '',
    year: '',
    channel: '',
    foundation: '',
  });
  const [sponsorFilter, setSponsorFilter] = useState<SponsorFilterState>({
    q: '',
    year: '',
    sort: 'date-desc',
  });

  const [supportOpen, setSupportOpen] = useState(false);
  const [supportTab, setSupportTab] = useState<SupportTab>('reward');

  const [viewerItems, setViewerItems] = useState<OrangeMediaItem[]>([]);
  const [viewerIndex, setViewerIndex] = useState(0);
  const [viewerOpen, setViewerOpen] = useState(false);

  const selectSection = useCallback((next: SectionId) => {
    setSection(next);
    if (typeof window !== 'undefined') {
      const url =
        next === 'overview'
          ? `${window.location.pathname}${window.location.search}`
          : `${window.location.pathname}${window.location.search}#${next}`;
      try {
        window.history.replaceState(null, '', url);
      } catch {
        // ignore history restrictions
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  useEffect(() => {
    const onHashChange = () => setSection(readSectionFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    let active = true;
    fetch(`/data/donations.json?t=${Date.now()}`, { cache: 'no-cache' })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return (await res.json()) as DonationsPayload;
      })
      .then((data) => {
        if (!active) return;
        setDonations(Array.isArray(data.records) ? data.records : []);
      })
      .catch((err) => {
        if (!active) return;
        setDonationError(err instanceof Error ? err.message : String(err));
      })
      .finally(() => {
        if (active) setLoadingDonations(false);
      });

    fetch(`/data/sponsors.json?t=${Date.now()}`, { cache: 'no-cache' })
      .then(async (res) => {
        if (res.status === 404) return { version: 1, count: 0, total_amount: 0, sponsors: [] } as SponsorsPayload;
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return (await res.json()) as SponsorsPayload;
      })
      .then((data) => {
        if (!active) return;
        setSponsors(Array.isArray(data.sponsors) ? data.sponsors : []);
      })
      .catch((err) => {
        if (!active) return;
        setSponsorError(err instanceof Error ? err.message : String(err));
      })
      .finally(() => {
        if (active) setLoadingSponsors(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const donationStats = useMemo(() => computeDonationStats(donations), [donations]);
  const sponsorStats = useMemo(() => computeSponsorStats(sponsors), [sponsors]);

  const recentDonations = useMemo(
    () =>
      [...donations]
        .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
        .slice(0, 5),
    [donations],
  );
  const recentSponsors = useMemo(
    () =>
      [...sponsors]
        .sort((a, b) => {
          if (a.date !== b.date) return (b.date || '').localeCompare(a.date || '');
          return (Number(b.amount) || 0) - (Number(a.amount) || 0);
        })
        .slice(0, 5),
    [sponsors],
  );

  const openSupport = useCallback((tab: SupportTab) => {
    setSupportTab(tab);
    setSupportOpen(true);
  }, []);

  const openViewerForList = useCallback((list: DonationRecord[], idx: number) => {
    setViewerItems(
      list.map((rec) => ({
        id: rec.id,
        src: assetUrl(rec.image),
        alt: `${rec.project} 捐赠证书`,
        caption: `${rec.project} · ${rec.foundation} · ${rec.amount != null ? `¥${fmtAmount(rec.amount)}` : '物资'} · ${fmtDate(rec.date)} · 证书号 ${rec.cert_no}`,
      })),
    );
    setViewerIndex(idx);
    setViewerOpen(true);
  }, []);

  const navItems: OrangeNavItem[] = useMemo(
    () => [
      { id: 'overview', label: '总览', icon: () => <LayoutDashboard className="h-5 w-5" aria-hidden="true" /> },
      { id: 'donations', label: '公益', icon: () => <HandHeart className="h-5 w-5" aria-hidden="true" /> },
      { id: 'sponsors', label: '赞赏', icon: () => <Users className="h-5 w-5" aria-hidden="true" /> },
      { id: 'projects', label: '项目', icon: () => <FolderGit2 className="h-5 w-5" aria-hidden="true" /> },
    ],
    [],
  );

  const showCompactTopBar = win.formFactor !== 'desktop' && win.formFactor !== 'ultrawide';

  return (
    <>
      <OrangeAdaptiveScaffold
        items={navItems}
        selectedId={section}
        onSelect={(id) => selectSection(id as SectionId)}
        duoInsetMode="reserve"
        collapsibleSidebar={false}
        sidebarHeader={
          <div className="flex items-center gap-2.5 px-2 py-1">
            <img
              src="/assets/avatar.webp"
              alt="李柯"
              width={32}
              height={32}
              className="h-8 w-8 shrink-0 rounded-full object-cover ring-1 ring-[var(--orange-card-border)]"
            />
            <div className="min-w-0">
              <div className="truncate text-[14px] font-semibold text-[var(--orange-text-primary)]">
                李柯
              </div>
              <div className="truncate text-[11px] text-[var(--orange-text-tertiary)]">
                公益档案
              </div>
            </div>
          </div>
        }
        sidebarFooter={
          <div className="flex flex-col gap-2">
            <OrangeButton
              size="sm"
              className="w-full gap-1.5"
              onClick={() => openSupport('reward')}
            >
              <HeartHandshake className="h-4 w-4" aria-hidden="true" />
              赞赏支持
            </OrangeButton>
            <div className="flex items-center gap-1.5">
              <ThemeToggle className="orange-press-button inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[10px] bg-[var(--orange-button-gray-fill)] px-2.5 text-[12px] font-medium text-[var(--orange-text-secondary)] hover:bg-[var(--orange-button-gray-hover)] hover:text-[var(--orange-text-primary)]" />
              <a
                href="/admin.html"
                aria-label="管理后台"
                title="管理后台"
                className="orange-press-button inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--orange-button-gray-fill)] text-[var(--orange-text-secondary)] hover:bg-[var(--orange-button-gray-hover)] hover:text-[var(--orange-text-primary)]"
              >
                <Settings className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>
        }
        hotCornerAction={
          win.formFactor === 'fold-inner' ? (
            <OrangeHotCornerButton
              aria-label="赞赏支持"
              title="赞赏支持"
              onClick={() => openSupport('reward')}
            >
              <HeartHandshake className="h-5 w-5 text-[var(--orange-primary)]" aria-hidden="true" />
            </OrangeHotCornerButton>
          ) : undefined
        }
      >
        <div className="like-page-shell">
          {showCompactTopBar && (
            <header className="mb-3 flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <img
                  src="/assets/avatar.webp"
                  alt=""
                  width={26}
                  height={26}
                  className="h-[26px] w-[26px] shrink-0 rounded-full object-cover"
                />
                <span className="truncate text-[14px] font-semibold text-[var(--orange-text-primary)]">
                  李柯 · 公益档案
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {win.formFactor === 'phone' && section !== 'overview' && (
                  <OrangeButton
                    size="xs"
                    variant="tonal"
                    onClick={() => openSupport('reward')}
                    className="gap-1"
                  >
                    <HeartHandshake className="h-3.5 w-3.5" aria-hidden="true" />
                    赞赏
                  </OrangeButton>
                )}
                <ThemeToggle compact />
                <a
                  href="/admin.html"
                  aria-label="管理后台"
                  title="管理后台"
                  className="orange-press-button inline-flex h-[var(--orange-control-h-sm)] w-[var(--orange-control-h-sm)] shrink-0 items-center justify-center rounded-[11px] bg-[var(--orange-button-gray-fill)] text-[var(--orange-text-secondary)] hover:text-[var(--orange-text-primary)]"
                >
                  <Settings className="h-4 w-4" aria-hidden="true" />
                </a>
              </div>
            </header>
          )}

          {section === 'overview' && (
            <OverviewSection
              donationStats={donationStats}
              sponsorStats={sponsorStats}
              recentDonations={recentDonations}
              recentSponsors={recentSponsors}
              loadingDonations={loadingDonations}
              loadingSponsors={loadingSponsors}
              onOpenSupport={openSupport}
              onSelectDonationYear={(year) => {
                setDonationFilter({ q: '', year, channel: '', foundation: '' });
                selectSection('donations');
              }}
              onSelectDonationChannel={(channel: ChannelKey) => {
                setDonationFilter({ q: '', year: '', channel, foundation: '' });
                selectSection('donations');
              }}
              onGoDonations={() => selectSection('donations')}
              onGoSponsors={() => selectSection('sponsors')}
              onPreviewDonation={(rec) => {
                const idx = Math.max(0, recentDonations.findIndex((item) => item.id === rec.id));
                openViewerForList(recentDonations, idx);
              }}
            />
          )}

          {section === 'donations' && (
            <DonationsSection
              records={donations}
              stats={donationStats}
              filter={donationFilter}
              onFilterChange={setDonationFilter}
              loading={loadingDonations}
              error={donationError}
              onPreviewList={openViewerForList}
            />
          )}

          {section === 'sponsors' && (
            <SponsorsSection
              sponsors={sponsors}
              stats={sponsorStats}
              filter={sponsorFilter}
              onFilterChange={setSponsorFilter}
              loading={loadingSponsors}
              error={sponsorError}
              onOpenReward={() => openSupport('reward')}
            />
          )}

          {section === 'projects' && (
            <ProjectsSection onOpenWechat={() => openSupport('wechat')} />
          )}
        </div>
      </OrangeAdaptiveScaffold>

      <SupportModal
        open={supportOpen}
        onOpenChange={setSupportOpen}
        tab={supportTab}
        onTabChange={setSupportTab}
      />

      <OrangeImageViewer
        open={viewerOpen}
        onOpenChange={setViewerOpen}
        items={viewerItems}
        index={viewerIndex}
        onIndexChange={setViewerIndex}
      />
    </>
  );
}

export function PublicApp() {
  const [mode, setMode] = useState<OrangeThemeMode>(readStoredThemeMode);

  const handleModeChange = useCallback((next: OrangeThemeMode) => {
    setMode(next);
    writeStoredThemeMode(next);
  }, []);

  return (
    <OrangeThemeProvider
      mode={mode}
      onModeChange={handleModeChange}
      defaultSeedColor="#E07A3C"
    >
      <OrangeTooltipProvider>
        <OrangeToastProvider>
          <PublicShell />
        </OrangeToastProvider>
      </OrangeTooltipProvider>
    </OrangeThemeProvider>
  );
}
