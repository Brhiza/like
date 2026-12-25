import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ExternalLink,
  HandHeart,
  Lock,
  LogOut,
  Users,
} from 'lucide-react';
import {
  OrangeAdaptiveScaffold,
  OrangeBannerTip,
  OrangeButton,
  OrangeCard,
  OrangeField,
  OrangeLoadingOverlay,
  OrangeTextField,
  OrangeThemeProvider,
  OrangeToastProvider,
  OrangeTooltipProvider,
  useOrangeWindow,
  type OrangeNavItem,
  type OrangeThemeMode,
} from 'orange-ui-web';
import {
  ThemeToggle,
  readStoredThemeMode,
  writeStoredThemeMode,
} from '../components/ThemeToggle.js';
import type { DonationsPayload, SponsorsPayload } from '../types/like.js';
import { checkAuth, fetchDonations, fetchSponsors, login, logout } from './api.js';
import { DonationsAdmin } from './DonationsAdmin.js';
import { SponsorsAdmin } from './SponsorsAdmin.js';

type AdminTab = 'donations' | 'sponsors';

function AdminShell() {
  const win = useOrangeWindow();
  const [authReady, setAuthReady] = useState(false);
  const [authed, setAuthed] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);

  const [tab, setTab] = useState<AdminTab>('donations');
  const [donations, setDonations] = useState<DonationsPayload | null>(null);
  const [sponsors, setSponsors] = useState<SponsorsPayload | null>(null);
  const [loadingData, setLoadingData] = useState(false);

  const loadAll = useCallback(async () => {
    setLoadingData(true);
    try {
      const [d, s] = await Promise.all([fetchDonations(), fetchSponsors()]);
      setDonations(d);
      setSponsors(s);
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    checkAuth().then((state) => {
      if (state.ok) {
        setAuthed(true);
        loadAll().catch(() => {});
      } else {
        setAuthed(false);
        if (state.status === 500 && state.error) {
          setAuthError(`管理接口未配置：${state.error}`);
        }
      }
      setAuthReady(true);
    });
  }, [loadAll]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (!password.trim()) {
      setAuthError('请输入管理员密码');
      return;
    }
    setLoginBusy(true);
    setAuthError(null);
    try {
      await login(password);
      setPassword('');
      setAuthed(true);
      await loadAll();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setAuthed(false);
  };

  const navItems: OrangeNavItem[] = useMemo(
    () => [
      { id: 'donations', label: '公益记录', icon: () => <HandHeart className="h-5 w-5" aria-hidden="true" /> },
      { id: 'sponsors', label: '赞赏名单', icon: () => <Users className="h-5 w-5" aria-hidden="true" /> },
    ],
    [],
  );

  if (!authReady) {
    return <OrangeLoadingOverlay open message="检查登录状态…" />;
  }

  if (!authed) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-4">
        <OrangeCard className="w-full max-w-[380px] p-6">
          <div className="mb-5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--orange-primary)]/12 text-[var(--orange-primary)]">
                <Lock className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-[18px] font-bold text-[var(--orange-text-primary)]">管理面板</h1>
                <p className="text-[12px] text-[var(--orange-text-secondary)]">李柯的公益记录</p>
              </div>
            </div>
            <ThemeToggle compact />
          </div>

          <form onSubmit={handleLogin} className="flex flex-col gap-3.5">
            {authError && <OrangeBannerTip tone="destructive" title={authError} />}
            <OrangeField label="管理员密码" required>
              <OrangeTextField
                type="password"
                value={password}
                onChange={setPassword}
                placeholder="输入密码"
                autoComplete="current-password"
                clearable={false}
              />
            </OrangeField>
            <OrangeButton type="submit" loading={loginBusy} className="w-full">
              登录
            </OrangeButton>
          </form>

          <div className="mt-5 border-t border-[var(--orange-divider)] pt-4 text-center">
            <a
              href="/"
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--orange-text-secondary)] hover:text-[var(--orange-primary)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              返回展示页
            </a>
          </div>
        </OrangeCard>
      </div>
    );
  }

  const showCompactHeader = win.formFactor !== 'desktop' && win.formFactor !== 'ultrawide';

  return (
    <OrangeAdaptiveScaffold
      items={navItems}
      selectedId={tab}
      onSelect={(id) => setTab(id as AdminTab)}
      duoInsetMode="reserve"
      collapsibleSidebar={false}
      sidebarHeader={
        <div className="flex items-center gap-2.5 px-2 py-1">
          <img
            src="/assets/avatar.webp"
            alt="李柯"
            width={30}
            height={30}
            className="h-[30px] w-[30px] shrink-0 rounded-full object-cover"
          />
          <div className="min-w-0">
            <div className="truncate text-[14px] font-semibold text-[var(--orange-text-primary)]">
              后台管理
            </div>
            <div className="truncate text-[11px] text-[var(--orange-text-tertiary)]">
              lk.sydf.cc
            </div>
          </div>
        </div>
      }
      sidebarFooter={
        <div className="flex flex-col gap-2">
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="orange-press-button inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-[10px] bg-[var(--orange-button-gray-fill)] px-3 text-[13px] font-medium text-[var(--orange-button-gray-text)] hover:bg-[var(--orange-button-gray-hover)]"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            查看公开页
          </a>
          <div className="flex items-center gap-1.5">
            <ThemeToggle className="orange-press-button inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[10px] bg-[var(--orange-button-gray-fill)] px-2 text-[12px] font-medium text-[var(--orange-text-secondary)] hover:bg-[var(--orange-button-gray-hover)]" />
            <button
              type="button"
              onClick={handleLogout}
              aria-label="退出登录"
              title="退出登录"
              className="orange-press-button inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--orange-button-gray-fill)] text-[var(--orange-text-secondary)] hover:bg-[var(--orange-destructive)]/12 hover:text-[var(--orange-destructive)]"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      }
    >
      <div className="like-page-shell">
        <header className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-[20px] font-bold text-[var(--orange-text-primary)]">
            {tab === 'donations' ? '公益记录管理' : '赞赏名单管理'}
          </h1>
          {showCompactHeader && (
            <div className="flex items-center gap-1.5">
              <a
                href="/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="查看公开页"
                className="orange-press-button inline-flex h-[var(--orange-control-h-sm)] w-[var(--orange-control-h-sm)] items-center justify-center rounded-[11px] bg-[var(--orange-button-gray-fill)] text-[var(--orange-text-secondary)]"
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
              <ThemeToggle compact />
              <button
                type="button"
                onClick={handleLogout}
                aria-label="退出登录"
                className="orange-press-button inline-flex h-[var(--orange-control-h-sm)] w-[var(--orange-control-h-sm)] items-center justify-center rounded-[11px] bg-[var(--orange-button-gray-fill)] text-[var(--orange-text-secondary)] hover:text-[var(--orange-destructive)]"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </header>

        {tab === 'donations' ? (
          <DonationsAdmin data={donations} loading={loadingData} onRefresh={loadAll} />
        ) : (
          <SponsorsAdmin data={sponsors} loading={loadingData} onRefresh={loadAll} />
        )}
      </div>
    </OrangeAdaptiveScaffold>
  );
}

export function AdminApp() {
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
          <AdminShell />
        </OrangeToastProvider>
      </OrangeTooltipProvider>
    </OrangeThemeProvider>
  );
}
