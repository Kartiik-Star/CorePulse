import { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import type { ActiveTab, HardwarePresetId, WorkloadMode } from '../types';
import { HARDWARE_PRESETS } from '../utils/telemetry';

export interface CommandItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (tab: ActiveTab) => void;
  onSelectPreset: (presetId: HardwarePresetId) => void;
  onSelectWorkload: (wl: WorkloadMode) => void;
  onToggleSafeMode: () => void;
  onToggleUiMode: () => void;
  onToggleChristmas?: () => void;
  onExportCsv: () => void;
  safeMode: boolean;
  uiMode: 'simple' | 'pro';
  isNativeDesktop?: boolean;
  snowEnabled?: boolean;
}

export function CommandPalette({
  open,
  onClose,
  onNavigate,
  onSelectPreset,
  onSelectWorkload,
  onToggleSafeMode,
  onToggleUiMode,
  onToggleChristmas,
  onExportCsv,
  safeMode,
  uiMode,
  isNativeDesktop = false,
  snowEnabled = false,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  if (!open) return null;

  const commands: CommandItem[] = [
    { id: 'nav-monitor', group: 'Jump to', label: uiMode === 'simple' ? 'Home' : 'Monitor', run: () => onNavigate('monitor') },
    { id: 'nav-bench', group: 'Jump to', label: 'Benchmark Lab & Stress Test', hint: 'CPU Score / FPS', run: () => onNavigate('benchmark') },
    { id: 'nav-overlay', group: 'Jump to', label: 'Overlay & HUD Maker', run: () => onNavigate('overlay') },
    { id: 'nav-tuning', group: 'Jump to', label: 'Tuning & Fan Curves', hint: 'Pro', run: () => onNavigate('tuning') },
    { id: 'nav-sensors', group: 'Jump to', label: 'Sensors & Telemetry Log', hint: 'Pro', run: () => onNavigate('sensors') },
    { id: 'nav-sysinfo', group: 'Jump to', label: 'Full System Inspector', run: () => onNavigate('sysinfo') },
    { id: 'nav-downloads', group: 'Jump to', label: 'Platforms & Safety Hub', hint: 'Win/Mac/Linux', run: () => onNavigate('downloads') },
    { id: 'nav-settings', group: 'Jump to', label: 'Settings & Theme', run: () => onNavigate('settings') },
    {
      id: 'act-mode',
      group: 'Quick Actions',
      label: uiMode === 'pro' ? 'Switch to Simple Gamer Mode' : 'Switch to Pro Mode',
      run: onToggleUiMode,
    },
    ...(onToggleChristmas
      ? [
          {
            id: 'act-xmas',
            group: 'Quick Actions',
            label: snowEnabled ? 'Turn Off Christmas Snow & Lights' : 'Turn On Christmas Snow & Lights',
            hint: 'Holiday',
            run: onToggleChristmas,
          },
        ]
      : []),
    {
      id: 'act-safe',
      group: 'Quick Actions',
      label: safeMode ? 'Unlock Tuning (Turn Safe Mode OFF)' : 'Enable Anti-Cheat Safe Mode (ON)',
      run: onToggleSafeMode,
    },
    { id: 'act-csv', group: 'Quick Actions', label: 'Export Telemetry CSV', run: onExportCsv },
    ...(isNativeDesktop
      ? []
      : [
          ...(Object.keys(HARDWARE_PRESETS) as HardwarePresetId[]).map((id) => ({
            id: `preset-${id}`,
            group: 'Switch Machine',
            label: HARDWARE_PRESETS[id].label,
            run: () => onSelectPreset(id),
          })),
          ...(['idle', 'productivity', 'gaming', 'stress'] as WorkloadMode[]).map((wl) => ({
            id: `wl-${wl}`,
            group: 'Workload',
            label: `Set workload: ${wl === 'productivity' ? 'Normal' : wl.charAt(0).toUpperCase() + wl.slice(1)}`,
            run: () => onSelectWorkload(wl),
          })),
        ]),
  ];

  const q = query.trim().toLowerCase();
  const filtered = q
    ? commands.filter((c) => c.label.toLowerCase().includes(q) || c.group.toLowerCase().includes(q) || (c.hint?.toLowerCase().includes(q) ?? false))
    : commands;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-[#0E1D30]/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Quick command palette"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[540px] rounded-2xl bg-white border border-[#D4DCE6] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[#E2E8F0]">
          <Search className="w-4 h-4 text-[#64748B] shrink-0" aria-hidden="true" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter' && filtered[0]) {
                filtered[0].run();
                onClose();
              }
            }}
            placeholder={
              isNativeDesktop
                ? 'Jump to a screen, holiday snow, or quick action…'
                : 'Jump to a screen, OS preset, stress test, or action…'
            }
            className="flex-1 text-[13.5px] text-[#0E1D30] placeholder:text-[#94A3B8] outline-none"
          />
          <button
            type="button"
            aria-label="Close command palette"
            onClick={onClose}
            className="p-1 text-[#64748B] hover:text-[#0E1D30] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[360px] overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-[12.5px] text-[#64748B]">No matching commands.</div>
          ) : (
            filtered.map((cmd) => (
              <button
                key={cmd.id}
                type="button"
                onClick={() => {
                  cmd.run();
                  onClose();
                }}
                className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left hover:bg-[#F1F5F9] transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-[12.5px] font-semibold text-[#0E1D30] truncate">{cmd.label}</div>
                  <div className="text-[10.5px] text-[#64748B]">{cmd.group}</div>
                </div>
                {cmd.hint && (
                  <span className="text-[10.5px] font-mono text-[#64748B] shrink-0">{cmd.hint}</span>
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
