import { Monitor, Moon, Sun } from 'lucide-react';
import { useOrangeTheme, type OrangeThemeMode } from 'orange-ui-web';

const MODE_ORDER: OrangeThemeMode[] = ['system', 'light', 'dark'];

const MODE_META: Record<OrangeThemeMode, { label: string; Icon: typeof Sun }> = {
  system: { label: '跟随系统', Icon: Monitor },
  light: { label: '浅色', Icon: Sun },
  dark: { label: '深色', Icon: Moon },
};

export const THEME_STORAGE_KEY = 'like-theme-mode';

export function readStoredThemeMode(): OrangeThemeMode {
  if (typeof window === 'undefined') return 'system';
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  } catch {
    // ignore storage errors
  }
  return 'system';
}

export function writeStoredThemeMode(mode: OrangeThemeMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    // ignore storage errors
  }
}

interface ThemeToggleProps {
  compact?: boolean;
  className?: string;
}

export function ThemeToggle({ compact = false, className }: ThemeToggleProps) {
  const { mode, setMode } = useOrangeTheme();
  const nextMode = MODE_ORDER[(MODE_ORDER.indexOf(mode) + 1) % MODE_ORDER.length];
  const { label, Icon } = MODE_META[mode];

  return (
    <button
      type="button"
      onClick={() => setMode(nextMode)}
      aria-label={`外观：${label}，点击切换为${MODE_META[nextMode].label}`}
      title={`外观：${label}`}
      className={
        className ??
        (compact
          ? 'orange-press-button inline-flex h-[var(--orange-control-h-sm)] w-[var(--orange-control-h-sm)] shrink-0 items-center justify-center rounded-[11px] bg-[var(--orange-button-gray-fill)] text-[var(--orange-text-secondary)] hover:bg-[var(--orange-button-gray-hover)] hover:text-[var(--orange-text-primary)]'
          : 'orange-press-button inline-flex h-9 w-full items-center gap-2 rounded-[10px] px-3 text-[13px] font-medium text-[var(--orange-text-secondary)] hover:bg-[var(--orange-button-gray-fill)] hover:text-[var(--orange-text-primary)]')
      }
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      {!compact && <span className="truncate">{label}</span>}
    </button>
  );
}
