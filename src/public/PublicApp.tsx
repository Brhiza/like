import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FolderGit2,
  HandHeart,
  HeartHandshake,
  LayoutDashboard,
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
} from 'orange-ui-web';
import {
  assetUrl,
  buildSponsorMetaMap,
  computeDonationStats,
  computeSponsorStats,
  computeTopSponsors,
  fmtAmount,
  fmtDate,
} from '../lib/format.js';
import type {
  DonationRecord,
  DonationsPayload,
  SponsorFilterState,
  SponsorRecord,
  SponsorsPayload,
} from '../types/like.js';
import { DonationsSection } from './DonationsSection.js';
import { OverviewSection } from './OverviewSection.js';
import { ProjectsSection } from './ProjectsSection.js';
import { SponsorCardModal } from './SponsorCardModal.js';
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

  const [sponsorFilter, setSponsorFilter] = useState<SponsorFilterState>({
    q: '',
    year: '',
    sort: 'date-desc',
  });

  const [supportOpen, setSupportOpen] = useState(false);
  const [supportTab, setSupportTab] = useState<SupportTab>('reward');
  const [selectedSponsor, setSelectedSponsor] = useState<SponsorRecord | null>(null);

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
  const sponsorMetaMap = useMemo(() => buildSponsorMetaMap(sponsors), [sponsors]);
  const topSponsors = useMemo(() => computeTopSponsors(sponsors, 3), [sponsors]);

  const recentLimit = win.formFactor === 'phone' ? 3 : win.formFactor === 'fold-inner' ? 4 : 5;

  const recentDonations = useMemo(
    () =>
      [...donations]
        .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
        .slice(0, recentLimit),
    [donations, recentLimit],
  );
  const recentSponsors = useMemo(
    () =>
      [...sponsors]
        .sort((a, b) => {
          if (a.date !== b.date) return (b.date || '').localeCompare(a.date || '');
          return (Number(b.amount) || 0) - (Number(a.amount) || 0);
        })
        .slice(0, recentLimit),
    [sponsors, recentLimit],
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
          <OrangeButton
            size="sm"
            className="w-full gap-1.5"
            onClick={() => openSupport('reward')}
          >
            <HeartHandshake className="h-4 w-4" aria-hidden="true" />
            赞赏支持
          </OrangeButton>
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
          {section === 'overview' && (
            <OverviewSection
              donationStats={donationStats}
              sponsorStats={sponsorStats}
              sponsorMetaMap={sponsorMetaMap}
              topSponsors={topSponsors}
              recentDonations={recentDonations}
              recentSponsors={recentSponsors}
              loadingDonations={loadingDonations}
              loadingSponsors={loadingSponsors}
              onOpenSupport={openSupport}
              onGoDonations={() => selectSection('donations')}
              onGoSponsors={() => selectSection('sponsors')}
              onGoProjects={() => selectSection('projects')}
              onPreviewDonation={(rec) => {
                const idx = Math.max(0, recentDonations.findIndex((item) => item.id === rec.id));
                openViewerForList(recentDonations, idx);
              }}
              onPreviewImage={(item) => {
                setViewerItems([item]);
                setViewerIndex(0);
                setViewerOpen(true);
              }}
              onSelectSponsor={setSelectedSponsor}
            />
          )}

          {section === 'donations' && (
            <DonationsSection
              records={donations}
              loading={loadingDonations}
              error={donationError}
              onPreviewList={openViewerForList}
            />
          )}

          {section === 'sponsors' && (
            <SponsorsSection
              sponsors={sponsors}
              stats={sponsorStats}
              metaMap={sponsorMetaMap}
              topSponsors={topSponsors}
              filter={sponsorFilter}
              onFilterChange={setSponsorFilter}
              loading={loadingSponsors}
              error={sponsorError}
              onOpenReward={() => openSupport('reward')}
              onSelectSponsor={setSelectedSponsor}
            />
          )}

          {section === 'projects' && <ProjectsSection />}
        </div>
      </OrangeAdaptiveScaffold>

      <SupportModal
        open={supportOpen}
        onOpenChange={setSupportOpen}
        tab={supportTab}
        onTabChange={setSupportTab}
      />

      <SponsorCardModal
        open={Boolean(selectedSponsor)}
        onOpenChange={(next) => {
          if (!next) setSelectedSponsor(null);
        }}
        sponsor={selectedSponsor}
        meta={selectedSponsor ? sponsorMetaMap.get(selectedSponsor.id) ?? null : null}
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
  return (
    <OrangeThemeProvider defaultMode="system" defaultSeedColor="#E07A3C">
      <OrangeTooltipProvider>
        <OrangeToastProvider>
          <PublicShell />
        </OrangeToastProvider>
      </OrangeTooltipProvider>
    </OrangeThemeProvider>
  );
}
