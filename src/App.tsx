/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import {
  Activity,
  Code2,
  Cpu,
  Download,
  Gauge,
  Home,
  Layers,
  ListFilter,
  Minus,
  Pause,
  Play,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Sliders,
  Smartphone,
  Snowflake,
  Square,
  X,
} from 'lucide-react';
import { BenchmarkView, type BenchSubTab } from './components/BenchmarkView';
import { ChristmasLights, ChristmasSnowCanvas } from './components/ChristmasEffects';
import { CommandPalette } from './components/CommandPalette';
import { DownloadsView } from './components/DownloadsView';
import { MissingSensorBanner } from './components/MissingSensorBanner';
import { MonitorView } from './components/MonitorView';
import { OnboardingModal } from './components/OnboardingModal';
import { OverlayView } from './components/OverlayView';
import { SensorsTableView } from './components/SensorsTableView';
import { SettingsView } from './components/SettingsView';
import { hasCompletedOnboarding } from './utils/capabilityMatrix';
import { SimpleHomeView } from './components/SimpleHomeView';
import { SystemInfoView } from './components/SystemInfoView';
import { TuningView } from './components/TuningView';
import type {
  ActiveTab,
  AppSettings,
  HardwarePresetId,
  HardwareSnapshot,
  SystemSpecInfo,
  TelemetrySample,
  WorkloadMode,
} from './types';
import { ACCENT_THEMES } from './utils/benchSuite';
import {
  appendHistorySample,
  formatHistoryToCsv,
  seedInitialHistory,
  snapshotToSample,
} from './utils/history';
import {
  fetchNativeSpecs,
  fetchNativeTelemetry,
  isNativeTauriDesktop,
  nativePayloadToSnapshot,
  openExternalUrl,
  openOverlayWindow,
  setNativeAlwaysOnTop,
  startPhoneHud,
  windowClose,
  windowIsMaximized,
  windowMinimize,
  windowToggleMaximize,
} from './utils/nativeTelemetry';
import { DEFAULT_CHRISTMAS_CONFIG, getSeasonalBackdropClass } from './utils/seasonalTheme';
import {
  DEFAULT_SETTINGS,
  HARDWARE_PRESETS,
  createInitialSnapshot,
  loadSettings,
  resetSnapshotStats,
  saveSettings,
  stepSnapshot,
} from './utils/telemetry';

const IS_DEMO_ONLY = import.meta.env.VITE_DEMO_ONLY === 'true';
const SourceExplorerView = IS_DEMO_ONLY
  ? null
  : lazy(() =>
      import('./components/SourceExplorerView').then((mod) => ({
        default: mod.SourceExplorerView,
      })),
    );

interface NavItem {
  id: ActiveTab;
  label: string;
  shortLabel: string;
  icon: typeof Activity;
  proOnly?: boolean;
}

const SIMPLE_NAV_ITEMS: NavItem[] = [
  { id: 'monitor', label: 'Home', shortLabel: 'Home', icon: Home },
  { id: 'benchmark', label: 'Speed Test', shortLabel: 'Test', icon: Gauge },
  { id: 'overlay', label: 'Overlay', shortLabel: 'Overlay', icon: Layers },
  { id: 'sysinfo', label: 'My PC', shortLabel: 'My PC', icon: Cpu },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
];

const PRO_NAV_ITEMS: NavItem[] = [
  { id: 'monitor', label: 'Monitor', shortLabel: 'Monitor', icon: Activity },
  { id: 'sensors', label: 'Sensors & Log', shortLabel: 'Sensors', icon: ListFilter, proOnly: true },
  { id: 'benchmark', label: 'Benchmark Lab', shortLabel: 'Bench', icon: Gauge },
  { id: 'tuning', label: 'Tuning & Fans', shortLabel: 'Tuning', icon: Sliders, proOnly: true },
  { id: 'overlay', label: 'Overlay Maker', shortLabel: 'Overlay', icon: Layers },
  { id: 'sysinfo', label: 'System Inspector', shortLabel: 'Specs', icon: Cpu },
  { id: 'downloads', label: 'Platforms & Safety', shortLabel: 'Downloads', icon: Download },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
  ...(IS_DEMO_ONLY ? [] : [{ id: 'source' as ActiveTab, label: 'Source & Build', shortLabel: 'Source', icon: Code2, proOnly: true }]),
];

const WORKLOADS: Array<{ id: WorkloadMode; label: string }> = [
  { id: 'idle', label: 'Idle' },
  { id: 'productivity', label: 'Normal' },
  { id: 'gaming', label: 'Gaming' },
  { id: 'stress', label: 'Stress' },
];

const PRESET_LIST: HardwarePresetId[] = [
  'i7-13700k',
  'ryzen-7800x3d',
  'apple-m4-pro',
  'mac-intel-i9',
  'linux-7950x',
  'ultra7-laptop',
  'legacy-dual',
];

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [activeTab, setActiveTab] = useState<ActiveTab>('monitor');
  const [snapshot, setSnapshot] = useState<HardwareSnapshot>(() =>
    createInitialSnapshot(settings.presetId, settings.workload),
  );
  const [history, setHistory] = useState<TelemetrySample[]>(() =>
    seedInitialHistory(createInitialSnapshot(settings.presetId, settings.workload), 24),
  );
  const isNativeDesktop = isNativeTauriDesktop();
  const [onboardingOpen, setOnboardingOpen] = useState<boolean>(
    () => isNativeDesktop && !hasCompletedOnboarding(),
  );
  const [nativeSpecs, setNativeSpecs] = useState<SystemSpecInfo | null>(null);
  const [nativeReady, setNativeReady] = useState<boolean>(() => !isNativeTauriDesktop());
  const [nativeError, setNativeError] = useState<string | null>(null);
  const [isMaximized, setIsMaximized] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [benchSubTab, setBenchSubTab] = useState<BenchSubTab>('suite');
  const tickRef = useRef(0);

  const rawNavItems = settings.uiMode === 'simple' ? SIMPLE_NAV_ITEMS : PRO_NAV_ITEMS;
  const navItems = isNativeDesktop
    ? rawNavItems.filter((item) => item.id !== 'source')
    : rawNavItems;
  const accent = ACCENT_THEMES[settings.accentTheme] ?? ACCENT_THEMES.blue;
  const xmas = settings.christmas ?? DEFAULT_CHRISTMAS_CONFIG;
  const backdropClass = getSeasonalBackdropClass(xmas);

  const loadInitialNative = () => {
    setNativeError(null);
    fetchNativeSpecs()
      .then((specs) => {
        if (specs) setNativeSpecs(specs);
      })
      .catch(() => {});
    fetchNativeTelemetry()
      .then((payload) => {
        if (!payload) {
          setNativeError('No telemetry payload returned from the native sensor backend.');
          return;
        }
        const first = nativePayloadToSnapshot(payload);
        setSnapshot(first);
        setHistory([snapshotToSample(first)]);
        setNativeReady(true);
      })
      .catch((err) => {
        setNativeError(err instanceof Error ? err.message : 'Unable to reach native hardware sensors.');
      });
  };

  useEffect(() => {
    if (!isNativeDesktop) return;
    let active = true;
    fetchNativeSpecs()
      .then((specs) => {
        if (active && specs) setNativeSpecs(specs);
      })
      .catch(() => {});
    fetchNativeTelemetry()
      .then((payload) => {
        if (!active) return;
        if (!payload) {
          setNativeError('No telemetry payload returned from the native sensor backend.');
          return;
        }
        const first = nativePayloadToSnapshot(payload);
        setSnapshot(first);
        setHistory([snapshotToSample(first)]);
        setNativeReady(true);
      })
      .catch((err) => {
        if (active) {
          setNativeError(err instanceof Error ? err.message : 'Unable to reach native hardware sensors.');
        }
      });
    const specRefreshTimer = window.setTimeout(() => {
      fetchNativeSpecs()
        .then((specs) => {
          if (active && specs) setNativeSpecs(specs);
        })
        .catch(() => {});
    }, 3000);
    return () => {
      active = false;
      window.clearTimeout(specRefreshTimer);
    };
  }, [isNativeDesktop]);

  useEffect(() => {
    if (!isNativeDesktop) return;
    void setNativeAlwaysOnTop(settings.overlayAlwaysOnTop);
  }, [isNativeDesktop, settings.overlayAlwaysOnTop]);

  // Ensure every external link (GitHub Repo, Releases, Skins Gallery, Guru3D, etc.)
  // opens reliably in the user's real browser inside Tauri WebView2.
  useEffect(() => {
    if (!isNativeDesktop) return;
    void windowIsMaximized().then(setIsMaximized);
    const onExternalClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute('href') ?? '';
      if (href.startsWith('https://') || href.startsWith('http://')) {
        event.preventDefault();
        event.stopPropagation();
        void openExternalUrl(href).then((ok) => {
          if (!ok) showNotice('Could not open browser link.');
        });
      }
    };
    document.addEventListener('click', onExternalClick, true);
    return () => document.removeEventListener('click', onExternalClick, true);
  }, [isNativeDesktop]);

  useEffect(() => {
    saveSettings(settings);
    document.documentElement.style.setProperty('--cp-accent', accent.primary);
    document.documentElement.style.setProperty('--cp-accent-soft', accent.softBg);
  }, [settings, accent.primary, accent.softBg]);

  useEffect(() => {
    if (isNativeDesktop && activeTab === 'source') {
      setActiveTab('monitor');
      return;
    }
    if (settings.uiMode === 'simple' && PRO_NAV_ITEMS.find((n) => n.id === activeTab)?.proOnly) {
      setActiveTab('monitor');
    }
  }, [isNativeDesktop, settings.uiMode, activeTab]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((open) => !open);
      } else if (e.key === 'Escape') {
        setPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (isPaused) return;
    if (isNativeDesktop) {
      const id = window.setInterval(() => {
        fetchNativeTelemetry()
          .then((payload) => {
            if (!payload) return;
            setNativeError(null);
            setNativeReady(true);
            setSnapshot((prev) => {
              const next = nativePayloadToSnapshot(payload, prev);
              setHistory((h) => appendHistorySample(h, snapshotToSample(next)));
              return next;
            });
          })
          .catch(() => {});
      }, settings.pollingMs);
      return () => window.clearInterval(id);
    }

    const id = window.setInterval(() => {
      tickRef.current += 1;
      setSnapshot((prev) => {
        const next = stepSnapshot(prev, settings.workload, tickRef.current);
        setHistory((h) => appendHistorySample(h, snapshotToSample(next)));
        return next;
      });
    }, settings.pollingMs);
    return () => window.clearInterval(id);
  }, [isNativeDesktop, isPaused, settings.pollingMs, settings.workload]);

  const showNotice = (message: string) => {
    setNotice(message);
    window.setTimeout(() => {
      setNotice((current) => (current === message ? null : current));
    }, 2600);
  };

  const updateSettings = (patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleSelectPreset = (presetId: HardwarePresetId) => {
    if (isNativeDesktop) return;
    tickRef.current = 0;
    const initial = createInitialSnapshot(presetId, settings.workload);
    updateSettings({ presetId });
    setSnapshot(initial);
    setHistory(seedInitialHistory(initial, 24));
    showNotice(`Switched simulated machine to ${HARDWARE_PRESETS[presetId].shortLabel}.`);
  };

  const handleSelectWorkload = (workload: WorkloadMode) => {
    if (isNativeDesktop) return;
    tickRef.current = 0;
    updateSettings({ workload });
    setSnapshot((prev) => {
      const next = stepSnapshot(prev, workload, 1);
      setHistory((h) => appendHistorySample(h, snapshotToSample(next)));
      return next;
    });
  };

  const handleToggleChristmas = () => {
    const nextEnabled = !xmas.enabled;
    updateSettings({ christmas: { ...xmas, enabled: nextEnabled } });
    showNotice(nextEnabled ? 'Holiday theme & snow enabled.' : 'Holiday theme & snow turned off.');
  };

  const handleResetStats = () => {
    setSnapshot((prev) => {
      const reset = resetSnapshotStats(prev);
      setHistory([snapshotToSample(reset)]);
      return reset;
    });
    showNotice('Min, Max, Avg, and telemetry history reset.');
  };

  const handleResetDefaults = () => {
    const initial = createInitialSnapshot(DEFAULT_SETTINGS.presetId, DEFAULT_SETTINGS.workload);
    setSettings(DEFAULT_SETTINGS);
    setSnapshot(initial);
    setHistory(seedInitialHistory(initial, 24));
    showNotice('Settings restored to v0.3 defaults.');
  };

  const handleElevate = () => {
    updateSettings({ simulateNonAdmin: false });
    showNotice('Elevated read-only sensors unlocked.');
  };

  const handleExportCsv = () => {
    const csv = formatHistoryToCsv(history);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const label = isNativeDesktop ? snapshot.platform : snapshot.presetId;
    a.download = `statdeck-v0.3-${label}-telemetry.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showNotice(`Exported ${history.length} telemetry samples to CSV.`);
  };

  const activeNav = navItems.find((n) => n.id === activeTab) ?? navItems[0];
  const presetInfo = HARDWARE_PRESETS[settings.presetId];

  return (
    <div
      className={`${
        isNativeDesktop
          ? 'h-screen w-screen overflow-hidden bg-[#F4F6FA]'
          : `min-h-screen ${backdropClass} lg:h-screen lg:p-4`
      } flex items-stretch justify-center`}
    >
      <ChristmasSnowCanvas config={xmas} subtle={isNativeDesktop} />
      <div
        className={`w-full flex flex-col lg:flex-row bg-[#F4F6FA] overflow-hidden relative z-10 ${
          isNativeDesktop
            ? 'h-full'
            : 'max-w-[1440px] lg:rounded-[18px] lg:border lg:border-[#D5DFEA] lg:shadow-[0_24px_64px_-22px_rgba(14,29,48,0.22)] min-h-screen lg:min-h-0 lg:h-full'
        }`}
      >
        {/* Deep Navy Left Sidebar Rail (Desktop) */}
        <aside className="hidden lg:flex lg:w-[236px] shrink-0 flex-col bg-[#0E1D30] text-slate-200 select-none">
          <div
            data-tauri-drag-region
            className="h-[52px] px-4 flex items-center justify-between border-b border-white/10 shrink-0"
          >
            <div data-tauri-drag-region className="flex items-center gap-2.5 min-w-0">
              <img
                src="./assets/statdeck/StatDeck.png"
                alt="StatDeck icon"
                className="w-7 h-7 rounded-[7px] shrink-0 object-cover pointer-events-none"
              />
              <span data-tauri-drag-region className="text-[16px] font-bold tracking-tight text-white whitespace-nowrap">
                StatDeck
              </span>
            </div>
            <span className="text-[10.5px] font-mono text-[#7FB3F5] font-semibold">v0.3</span>
          </div>
          {xmas.enabled && xmas.greetingEnabled && xmas.greetingText && (
            <div
              data-testid="christmas-greeting"
              className="px-4 py-1 bg-[#152942] border-b border-white/10 flex items-center gap-1.5 text-[10.5px] font-semibold text-[#FDE68A] truncate shrink-0"
            >
              <Snowflake className="w-3 h-3 text-[#BAE6FD] shrink-0" aria-hidden="true" />
              <span className="truncate">{xmas.greetingText}</span>
            </div>
          )}

          <nav aria-label="StatDeck navigation" className="flex-1 px-2.5 py-2 space-y-0.5 overflow-y-auto sidebar-scroll">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12.5px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-[#1D3554] text-white'
                      : 'text-[#9FB2C8] hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Hardware Profile Switcher anchored in sidebar */}
          <div className="px-3.5 py-2.5 border-t border-white/10 space-y-2 shrink-0">
            <div className="flex items-center justify-between gap-2 px-1">
              <span
                className={`text-[10.5px] font-semibold transition-colors ${
                  settings.uiMode === 'simple' ? 'text-white' : 'text-[#8FA5BE]'
                }`}
              >
                Simple
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={settings.uiMode === 'pro'}
                aria-label="Toggle between Simple and Pro mode"
                onClick={() => {
                  const next = settings.uiMode === 'pro' ? 'simple' : 'pro';
                  updateSettings({ uiMode: next });
                  showNotice(next === 'simple' ? 'Switched to Simple Gamer Mode.' : 'Switched to Pro Studio Mode.');
                }}
                style={settings.uiMode === 'pro' ? { backgroundColor: accent.primary } : undefined}
                className={`w-10 h-5 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
                  settings.uiMode === 'pro' ? '' : 'bg-[#29405C]'
                }`}
              >
                <span
                  className={`block w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                    settings.uiMode === 'pro' ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
              <span
                className={`text-[10.5px] font-semibold transition-colors ${
                  settings.uiMode === 'pro' ? 'text-white' : 'text-[#8FA5BE]'
                }`}
              >
                Pro
              </span>
            </div>

            {isNativeDesktop ? (
              <div className="rounded-lg border border-white/15 bg-[#152840] px-2.5 py-1.5 space-y-0.5">
                <div className="text-[10px] font-semibold text-[#7FB3F5] uppercase tracking-wide">
                  Live Native Sensors
                </div>
                <div className="text-[11.5px] font-semibold text-white truncate">
                  {snapshot.cpuShortName}
                </div>
                <div className="text-[10px] text-[#9FB2C8] truncate">{snapshot.osLabel}</div>
              </div>
            ) : (
              <div className="space-y-1">
                <label htmlFor="sidebar-preset" className="block text-[11px] font-semibold text-[#8FA5BE]">
                  Simulated Machine &amp; OS
                </label>
                <select
                  id="sidebar-preset"
                  value={settings.presetId}
                  onChange={(e) => handleSelectPreset(e.target.value as HardwarePresetId)}
                  className="w-full rounded-lg border border-white/15 bg-[#152840] px-2.5 py-1.5 text-[12px] font-semibold text-white outline-none focus:border-[#60A5FA] cursor-pointer"
                >
                  {PRESET_LIST.map((id) => (
                    <option key={id} value={id} className="bg-[#0E1D30] text-white">
                      {HARDWARE_PRESETS[id].shortLabel}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="button"
              onClick={() => updateSettings({ safeMode: !settings.safeMode })}
              className={`w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                settings.safeMode
                  ? 'bg-emerald-950/60 text-emerald-200 border border-emerald-500/30 hover:bg-emerald-900/60'
                  : 'bg-amber-950/60 text-amber-200 border border-amber-500/35 hover:bg-amber-900/60'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {settings.safeMode ? 'Anti-Cheat Safe: ON' : 'Anti-Cheat Safe: OFF'}
            </button>

            {isNativeDesktop ? (
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    void openOverlayWindow(
                      JSON.stringify({
                        layout: settings.overlayLayout,
                        opacityPct: settings.overlayOpacity,
                        borderRadius: settings.overlayRadius,
                        tempUnit: settings.tempUnit,
                      }),
                    )
                      .then(() => showNotice('Desktop overlay launched! Drag it anywhere.'))
                      .catch(() => showNotice('Could not launch overlay window.'));
                  }}
                  style={{ backgroundColor: accent.primary }}
                  className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-white text-[11px] font-semibold hover:opacity-95 transition-opacity whitespace-nowrap cursor-pointer"
                >
                  <Layers className="w-3 h-3 shrink-0" aria-hidden="true" />
                  Overlay
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void startPhoneHud()
                      .then((st) => {
                        if (st?.running) {
                          updateSettings({ companionHudEnabled: true });
                          setActiveTab('overlay');
                          showNotice(`Phone HUD live: ${st.url}`);
                        }
                      })
                      .catch(() => showNotice('Could not start Phone HUD server.'));
                  }}
                  className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-white/15 bg-[#152840] text-white text-[11px] font-semibold hover:bg-[#1D3554] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Smartphone className="w-3 h-3 shrink-0" aria-hidden="true" />
                  Phone HUD
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab('downloads')}
                style={{ backgroundColor: accent.primary }}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-white text-[12px] font-semibold hover:opacity-95 transition-opacity whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Win · Mac · Linux
              </button>
            )}
          </div>
        </aside>

        {/* Mobile / Tablet Compact Header + Horizontal Tabs */}
        <div className="lg:hidden bg-[#0E1D30] text-white shrink-0">
          <div className="h-[52px] px-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="./assets/statdeck/StatDeck.png"
                alt="StatDeck icon"
                className="w-7 h-7 rounded-[6px] shrink-0 object-cover"
              />
              <span className="text-[16px] font-bold tracking-tight whitespace-nowrap">StatDeck v0.3</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span
                className={`text-[11px] font-semibold ${
                  settings.uiMode === 'simple' ? 'text-white' : 'text-[#9FB2C8]'
                }`}
              >
                Simple
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={settings.uiMode === 'pro'}
                aria-label="Toggle between Simple and Pro mode"
                onClick={() => updateSettings({ uiMode: settings.uiMode === 'pro' ? 'simple' : 'pro' })}
                style={settings.uiMode === 'pro' ? { backgroundColor: accent.primary } : undefined}
                className={`w-10 h-5 rounded-full p-0.5 transition-colors cursor-pointer ${
                  settings.uiMode === 'pro' ? '' : 'bg-[#29405C]'
                }`}
              >
                <span
                  className={`block w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                    settings.uiMode === 'pro' ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
              <span
                className={`text-[11px] font-semibold ${
                  settings.uiMode === 'pro' ? 'text-white' : 'text-[#9FB2C8]'
                }`}
              >
                Pro
              </span>
            </div>
          </div>
          <nav
            aria-label="StatDeck sections"
            className="flex items-center gap-1 px-2.5 pb-2.5 overflow-x-auto"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`px-3 py-1.5 rounded-md text-[12px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    isActive ? 'bg-white/15 text-white' : 'text-[#9FB2C8] hover:text-white'
                  }`}
                >
                  {item.shortLabel}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Right Main Content Column */}
        <div className="flex-1 flex flex-col min-w-0">
          <ChristmasLights config={xmas} />
          {/* Top Workspace Toolbar (also frameless drag bar + built-in window controls on desktop) */}
          <header
            data-tauri-drag-region
            className="bg-white border-b border-[#DCE3EC] pl-4 sm:pl-6 pr-2 sm:pr-3 py-2.5 flex items-center justify-between gap-3 shrink-0"
          >
            <div data-tauri-drag-region className="min-w-0 flex-1">
              <h1 data-tauri-drag-region className="text-[17px] font-bold tracking-tight text-[#0E1D30] truncate">
                {activeNav.label}
              </h1>
              <p data-tauri-drag-region className="text-[11px] text-[#64748B] truncate">
                {isNativeDesktop && !nativeReady
                  ? 'Reading live hardware sensors…'
                  : `${snapshot.cpuName} · ${isNativeDesktop ? snapshot.osLabel : presetInfo.formFactor} · ${isPaused ? 'Paused' : `Polling ${settings.pollingMs}ms`}`}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {!isNativeDesktop && (
                <>
                  {/* Mobile hardware preset selector */}
                  <select
                    aria-label="Simulated machine"
                    value={settings.presetId}
                    onChange={(e) => handleSelectPreset(e.target.value as HardwarePresetId)}
                    className="lg:hidden rounded-lg border border-[#D4DCE6] bg-[#F8FAFC] px-2.5 py-1.5 text-[11.5px] font-semibold text-[#0E1D30] outline-none"
                  >
                    {PRESET_LIST.map((id) => (
                      <option key={id} value={id}>
                        {HARDWARE_PRESETS[id].shortLabel}
                      </option>
                    ))}
                  </select>

                  <div className="inline-flex items-center p-0.5 rounded-lg bg-[#E9EEF5]" role="group" aria-label="Workload mode">
                    {WORKLOADS.map((wl) => {
                      const active = settings.workload === wl.id;
                      return (
                        <button
                          key={wl.id}
                          type="button"
                          onClick={() => handleSelectWorkload(wl.id)}
                          className={`px-2.5 py-1 rounded-md text-[11.5px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                            active
                              ? 'bg-white text-[#0E1D30] shadow-xs'
                              : 'text-[#5B6B7F] hover:text-[#0E1D30]'
                          }`}
                        >
                          {wl.label}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              <button
                type="button"
                onClick={() => setIsPaused((p) => !p)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#D4DCE6] bg-white text-[11.5px] font-semibold text-[#0E1D30] hover:bg-[#F4F7FB] transition-colors whitespace-nowrap cursor-pointer"
              >
                {isPaused ? <Play className="w-3.5 h-3.5 text-[#1F7A4C]" /> : <Pause className="w-3.5 h-3.5 text-[#5B6B7F]" />}
                <span>{isPaused ? 'Resume' : 'Pause'}</span>
              </button>

              <button
                type="button"
                onClick={handleResetStats}
                title="Reset Min/Max/Avg and history"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#D4DCE6] bg-white text-[11.5px] font-semibold text-[#0E1D30] hover:bg-[#F4F7FB] transition-colors whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#5B6B7F]" aria-hidden="true" />
                <span className="hidden sm:inline">Reset</span>
              </button>

              <button
                type="button"
                onClick={handleToggleChristmas}
                aria-label="Toggle Christmas snow and lights"
                aria-pressed={xmas.enabled}
                title={xmas.enabled ? 'Turn off snow & holiday lights' : 'Turn on snow & holiday lights'}
                className={`inline-flex items-center justify-center p-1.5 rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                  xmas.enabled
                    ? 'border-[#0284C7]/40 bg-[#E0F2FE] text-[#0369A1]'
                    : 'border-[#D4DCE6] bg-[#F8FAFC] text-[#64748B] hover:text-[#0E1D30]'
                }`}
              >
                <Snowflake className="w-3.5 h-3.5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                aria-label="Open quick command palette"
                title="Quick Command Palette (Ctrl+K / ⌘K)"
                className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-lg border border-[#D4DCE6] bg-[#F8FAFC] text-[11.5px] font-semibold text-[#475569] hover:text-[#0E1D30] hover:bg-[#EEF2F6] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden xl:inline font-mono text-[10.5px] text-[#64748B]">⌘K</span>
              </button>

              {/* Built-in Frameless Window Controls (Minimize, Expand/Restore, Close) */}
              {isNativeDesktop && (
                <div className="flex items-center ml-1 pl-2 border-l border-[#E2E8F0] gap-0.5 shrink-0">
                  <button
                    type="button"
                    aria-label="Minimize window"
                    title="Minimize"
                    onClick={() => void windowMinimize()}
                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[#475569] hover:bg-[#EEF2F6] hover:text-[#0E1D30] transition-colors cursor-pointer"
                  >
                    <Minus className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={isMaximized ? 'Restore window' : 'Maximize window'}
                    title={isMaximized ? 'Restore' : 'Expand'}
                    onClick={() => {
                      void windowToggleMaximize().then((max) => setIsMaximized(max));
                    }}
                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[#475569] hover:bg-[#EEF2F6] hover:text-[#0E1D30] transition-colors cursor-pointer"
                  >
                    <Square className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Close window"
                    title="Close"
                    onClick={() => void windowClose()}
                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[#475569] hover:bg-[#DC2626] hover:text-white transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </header>

          {/* Main Scrollable Viewport */}
          <main className="flex-1 px-4 sm:px-7 py-5 overflow-y-auto">
            {isNativeDesktop && !nativeReady && (activeTab === 'monitor' || activeTab === 'sensors') ? (
              <div className="bg-white rounded-xl border border-[#DCE3EC] py-16 px-6 text-center space-y-3">
                <div className="text-[14px] font-bold text-[#0E1D30]">
                  {nativeError ? 'Could not read native hardware sensors' : 'Reading live hardware sensors…'}
                </div>
                <p className="text-[12px] text-[#64748B] max-w-md mx-auto">
                  {nativeError ?? 'Connecting directly to your OS CPU, RAM, storage, network, and GPU telemetry backend.'}
                </p>
                {nativeError && (
                  <button
                    type="button"
                    onClick={loadInitialNative}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0E1D30] text-white text-[12px] font-semibold hover:opacity-90 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    Retry Sensor Scan
                  </button>
                )}
              </div>
            ) : (
            <>
            {isNativeDesktop && (
              <MissingSensorBanner
                snapshot={snapshot}
                onOpenSensorHub={() => setActiveTab('sensors')}
              />
            )}
            {activeTab === 'monitor' && settings.uiMode === 'simple' && (
              <SimpleHomeView
                snapshot={snapshot}
                history={history}
                settings={settings}
                onNavigate={setActiveTab}
                onQuickBench={() => {
                  setBenchSubTab('cpu');
                  setActiveTab('benchmark');
                }}
                onQuickStress={() => {
                  setBenchSubTab('stress');
                  setActiveTab('benchmark');
                }}
                onExportCsv={handleExportCsv}
                onSwitchToPro={() => {
                  updateSettings({ uiMode: 'pro' });
                  showNotice('Switched to Pro Studio mode.');
                }}
              />
            )}
            {activeTab === 'monitor' && settings.uiMode === 'pro' && (
              <MonitorView
                snapshot={snapshot}
                history={history}
                settings={settings}
                onElevate={handleElevate}
                onExportCsv={handleExportCsv}
              />
            )}
            {activeTab === 'sensors' && (
              <SensorsTableView
                snapshot={snapshot}
                settings={settings}
                historyCount={history.length}
                onUpdateSettings={updateSettings}
                onExportCsv={handleExportCsv}
              />
            )}
            {activeTab === 'benchmark' && (
              <BenchmarkView
                snapshot={snapshot}
                settings={settings}
                onNotice={showNotice}
                initialSubTab={benchSubTab}
                accentHex={accent.primary}
              />
            )}
            {activeTab === 'tuning' && (
              <TuningView
                snapshot={snapshot}
                settings={settings}
                onUpdateSettings={updateSettings}
                onNotice={showNotice}
              />
            )}
            {activeTab === 'overlay' && (
              <OverlayView
                snapshot={snapshot}
                history={history}
                settings={settings}
                onUpdateSettings={updateSettings}
                onNotice={showNotice}
              />
            )}
            {activeTab === 'sysinfo' && (
              <SystemInfoView
                presetId={settings.presetId}
                isAdmin={!settings.simulateNonAdmin}
                safeMode={settings.safeMode}
                nativeSpecs={nativeSpecs}
              />
            )}
            {activeTab === 'downloads' && (
              <DownloadsView
                isNativeDesktop={isNativeDesktop}
                onSelectPreset={(presetId) => {
                  handleSelectPreset(presetId);
                  setActiveTab('monitor');
                }}
              />
            )}
            {activeTab === 'settings' && (
              <SettingsView
                settings={settings}
                isNativeDesktop={isNativeDesktop}
                onUpdateSettings={updateSettings}
                onResetDefaults={handleResetDefaults}
                onOpenOnboarding={() => setOnboardingOpen(true)}
              />
            )}
            {!IS_DEMO_ONLY && !isNativeDesktop && SourceExplorerView && activeTab === 'source' && (
              <Suspense
                fallback={
                  <div className="py-20 text-center text-xs text-[#64748B]">
                    Loading project files…
                  </div>
                }
              >
                <SourceExplorerView />
              </Suspense>
            )}
            </>
            )}
          </main>
        </div>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onNavigate={(tab) => {
          if (tab === 'tuning' || tab === 'sensors' || tab === 'downloads') {
            updateSettings({ uiMode: 'pro' });
          }
          setActiveTab(tab);
        }}
        onSelectPreset={handleSelectPreset}
        onSelectWorkload={handleSelectWorkload}
        onToggleSafeMode={() => {
          updateSettings({ safeMode: !settings.safeMode });
          showNotice(settings.safeMode ? 'Anti-Cheat Safe Mode turned OFF.' : 'Anti-Cheat Safe Mode enabled.');
        }}
        onToggleUiMode={() => {
          const next = settings.uiMode === 'pro' ? 'simple' : 'pro';
          updateSettings({ uiMode: next });
          showNotice(next === 'simple' ? 'Switched to Simple Gamer Mode.' : 'Switched to Pro Studio Mode.');
        }}
        onToggleChristmas={handleToggleChristmas}
        onExportCsv={handleExportCsv}
        safeMode={settings.safeMode}
        uiMode={settings.uiMode}
        isNativeDesktop={isNativeDesktop}
        snowEnabled={xmas.enabled}
      />

      <OnboardingModal
        open={onboardingOpen}
        snapshot={snapshot}
        onClose={(nextTab) => {
          setOnboardingOpen(false);
          if (nextTab === 'sensors') {
            updateSettings({ uiMode: 'pro' });
            setActiveTab('sensors');
          } else if (nextTab === 'overlay') {
            setActiveTab('overlay');
          }
        }}
      />

      {/* Transient action notice */}
      {notice && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-lg bg-[#0E1D30] text-white text-xs font-medium shadow-lg whitespace-nowrap"
        >
          {notice}
        </div>
      )}
    </div>
  );
}
