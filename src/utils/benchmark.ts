import type {
  AppSettings,
  BenchmarkRun,
  FanCurvePoint,
  OverlayFontSize,
  OverlayItemKey,
  OverlayLayout,
  OverlayThemeId,
  TuningProfile,
} from '../types';

export const BENCHMARK_STORAGE_KEY = 'corepulse.v2.benchmarks';
export const TUNING_STORAGE_KEY = 'corepulse.v2.tuningProfiles';

export interface OverlayThemePreset {
  id: OverlayThemeId;
  label: string;
  bgRgb: string;
  borderColor: string;
  labelColor: string;
  valueColor: string;
  accentColor: string;
}

export const OVERLAY_THEMES: Record<OverlayThemeId, OverlayThemePreset> = {
  obsidian: {
    id: 'obsidian',
    label: 'Obsidian Slate',
    bgRgb: '14, 29, 48',
    borderColor: 'rgba(255, 255, 255, 0.16)',
    labelColor: '#CBD5E1',
    valueColor: '#F8FAFC',
    accentColor: '#60A5FA',
  },
  glass: {
    id: 'glass',
    label: 'Minimal Glass',
    bgRgb: '15, 23, 42',
    borderColor: 'rgba(148, 163, 184, 0.30)',
    labelColor: '#E2E8F0',
    valueColor: '#FFFFFF',
    accentColor: '#38BDF8',
  },
  contrast: {
    id: 'contrast',
    label: 'High Contrast',
    bgRgb: '5, 8, 12',
    borderColor: 'rgba(255, 255, 255, 0.42)',
    labelColor: '#FACC15',
    valueColor: '#FFFFFF',
    accentColor: '#FACC15',
  },
  emerald: {
    id: 'emerald',
    label: 'Emerald Mono',
    bgRgb: '6, 22, 18',
    borderColor: 'rgba(52, 211, 153, 0.32)',
    labelColor: '#A7F3D0',
    valueColor: '#ECFDF5',
    accentColor: '#34D399',
  },
  amber: {
    id: 'amber',
    label: 'Amber Tactical',
    bgRgb: '28, 18, 8',
    borderColor: 'rgba(251, 191, 36, 0.34)',
    labelColor: '#FDE68A',
    valueColor: '#FFFBEB',
    accentColor: '#FBBF24',
  },
};

export const FAN_CURVE_PRESETS: Record<'quiet' | 'balanced' | 'turbo', FanCurvePoint[]> = {
  quiet: [
    { tempC: 30, fanPct: 0 },
    { tempC: 50, fanPct: 28 },
    { tempC: 65, fanPct: 45 },
    { tempC: 80, fanPct: 68 },
    { tempC: 92, fanPct: 92 },
  ],
  balanced: [
    { tempC: 30, fanPct: 20 },
    { tempC: 50, fanPct: 40 },
    { tempC: 65, fanPct: 62 },
    { tempC: 78, fanPct: 82 },
    { tempC: 90, fanPct: 100 },
  ],
  turbo: [
    { tempC: 30, fanPct: 40 },
    { tempC: 48, fanPct: 60 },
    { tempC: 62, fanPct: 78 },
    { tempC: 74, fanPct: 94 },
    { tempC: 85, fanPct: 100 },
  ],
};

export const DEFAULT_TUNING_PROFILES: TuningProfile[] = [
  {
    id: 'daily-quiet',
    name: 'Daily Quiet',
    description: 'Low acoustics for browsing, coding, and light office work',
    powerLimitPct: 90,
    coreOffsetMhz: 0,
    memOffsetMhz: 0,
    undervoltMv: -35,
    fanCurve: FAN_CURVE_PRESETS.quiet,
  },
  {
    id: 'balanced-gaming',
    name: 'Balanced Gaming',
    description: 'Recommended thermal headroom with steady boost clocks',
    powerLimitPct: 100,
    coreOffsetMhz: 75,
    memOffsetMhz: 250,
    undervoltMv: -25,
    fanCurve: FAN_CURVE_PRESETS.balanced,
  },
  {
    id: 'bench-max',
    name: 'Benchmark Max',
    description: 'Aggressive cooling curve and raised power target for testing',
    powerLimitPct: 112,
    coreOffsetMhz: 150,
    memOffsetMhz: 600,
    undervoltMv: 0,
    fanCurve: FAN_CURVE_PRESETS.turbo,
  },
];

export interface FpsSummaryMetrics {
  avgFps: number;
  low1Fps: number;
  low01Fps: number;
  minFps: number;
  maxFps: number;
  avgFrameTimeMs: number;
  maxFrameTimeMs: number;
}

export function calculateFpsMetrics(fpsSamples: number[]): FpsSummaryMetrics {
  const clean = fpsSamples.filter((n) => Number.isFinite(n) && n > 0);
  if (clean.length === 0) {
    return {
      avgFps: 0,
      low1Fps: 0,
      low01Fps: 0,
      minFps: 0,
      maxFps: 0,
      avgFrameTimeMs: 0,
      maxFrameTimeMs: 0,
    };
  }

  const sorted = [...clean].sort((a, b) => a - b);
  const frameTimes = clean.map((fps) => 1000 / fps);
  const avgFrameTimeMs = Number((frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length).toFixed(2));
  const maxFrameTimeMs = Number(Math.max(...frameTimes).toFixed(2));
  const avgFps = Number((clean.reduce((a, b) => a + b, 0) / clean.length).toFixed(1));

  const idx1 = Math.max(0, Math.min(sorted.length - 1, Math.floor(sorted.length * 0.01)));
  const idx01 = Math.max(0, Math.min(sorted.length - 1, Math.floor(sorted.length * 0.001)));

  // For small sample windows, average the lowest slice for smoother 1% low stability
  const low1Count = Math.max(1, Math.ceil(sorted.length * 0.05));
  const low1Slice = sorted.slice(0, sorted.length >= 100 ? idx1 + 1 : low1Count);
  const low1Fps = Number((low1Slice.reduce((a, b) => a + b, 0) / low1Slice.length).toFixed(1));
  const low01Fps = Number(sorted[idx01].toFixed(1));

  return {
    avgFps,
    low1Fps,
    low01Fps,
    minFps: Number(sorted[0].toFixed(1)),
    maxFps: Number(sorted[sorted.length - 1].toFixed(1)),
    avgFrameTimeMs,
    maxFrameTimeMs,
  };
}

export interface BenchmarkDelta {
  avgFpsDiff: number;
  avgFpsPct: number;
  low1FpsDiff: number;
  frameTimeDiffMs: number;
  cpuTempDiffC: number;
  gpuTempDiffC: number | null;
}

export function compareBenchmarkRuns(baseline: BenchmarkRun, candidate: BenchmarkRun): BenchmarkDelta {
  const avgFpsDiff = Number((candidate.avgFps - baseline.avgFps).toFixed(1));
  const avgFpsPct = baseline.avgFps > 0 ? Number(((avgFpsDiff / baseline.avgFps) * 100).toFixed(1)) : 0;
  const low1FpsDiff = Number((candidate.low1Fps - baseline.low1Fps).toFixed(1));
  const frameTimeDiffMs = Number((candidate.avgFrameTimeMs - baseline.avgFrameTimeMs).toFixed(2));
  const cpuTempDiffC = Math.round(candidate.peakCpuTempC - baseline.peakCpuTempC);
  const gpuTempDiffC =
    candidate.peakGpuTempC !== null && baseline.peakGpuTempC !== null
      ? Math.round(candidate.peakGpuTempC - baseline.peakGpuTempC)
      : null;

  return {
    avgFpsDiff,
    avgFpsPct,
    low1FpsDiff,
    frameTimeDiffMs,
    cpuTempDiffC,
    gpuTempDiffC,
  };
}

export function clampFanCurvePoints(points: FanCurvePoint[]): FanCurvePoint[] {
  return [...points]
    .map((p) => ({
      tempC: Math.max(20, Math.min(100, Math.round(p.tempC))),
      fanPct: Math.max(0, Math.min(100, Math.round(p.fanPct))),
    }))
    .sort((a, b) => a.tempC - b.tempC);
}

export function interpolateFanPwm(points: FanCurvePoint[], tempC: number): number {
  const sorted = clampFanCurvePoints(points);
  if (sorted.length === 0) return 40;
  if (tempC <= sorted[0].tempC) return sorted[0].fanPct;
  const last = sorted[sorted.length - 1];
  if (tempC >= last.tempC) return last.fanPct;

  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (tempC >= a.tempC && tempC <= b.tempC) {
      const span = Math.max(1, b.tempC - a.tempC);
      const t = (tempC - a.tempC) / span;
      return Math.round(a.fanPct + (b.fanPct - a.fanPct) * t);
    }
  }
  return last.fanPct;
}

export interface OverlayPresetPayload {
  version: 2;
  overlayLayout: OverlayLayout;
  overlayTheme: OverlayThemeId;
  overlayFontSize: OverlayFontSize;
  overlayRadius: number;
  overlayOpacity: number;
  overlayAutoColor: boolean;
  overlayTextColor: string;
  overlayItems: Record<OverlayItemKey, boolean>;
}

const VALID_LAYOUTS = new Set<OverlayLayout>(['stacked', 'bar', 'compact', 'graph', 'pill', 'grid', 'ticker']);
const VALID_THEMES = new Set<OverlayThemeId>(['obsidian', 'glass', 'contrast', 'emerald', 'amber']);
const VALID_SIZES = new Set<OverlayFontSize>(['compact', 'standard', 'large']);

export function serializeOverlayPreset(settings: AppSettings): string {
  const payload: OverlayPresetPayload = {
    version: 2,
    overlayLayout: settings.overlayLayout,
    overlayTheme: settings.overlayTheme,
    overlayFontSize: settings.overlayFontSize,
    overlayRadius: settings.overlayRadius,
    overlayOpacity: settings.overlayOpacity,
    overlayAutoColor: settings.overlayAutoColor,
    overlayTextColor: settings.overlayTextColor,
    overlayItems: settings.overlayItems,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseOverlayPreset(raw: string): Partial<AppSettings> | null {
  try {
    const parsed = JSON.parse(raw) as Partial<OverlayPresetPayload>;
    if (!parsed || typeof parsed !== 'object') return null;

    const patch: Partial<AppSettings> = {};
    if (parsed.overlayLayout && VALID_LAYOUTS.has(parsed.overlayLayout)) {
      patch.overlayLayout = parsed.overlayLayout;
    }
    if (parsed.overlayTheme && VALID_THEMES.has(parsed.overlayTheme)) {
      patch.overlayTheme = parsed.overlayTheme;
    }
    if (parsed.overlayFontSize && VALID_SIZES.has(parsed.overlayFontSize)) {
      patch.overlayFontSize = parsed.overlayFontSize;
    }
    if (typeof parsed.overlayRadius === 'number' && Number.isFinite(parsed.overlayRadius)) {
      patch.overlayRadius = Math.max(0, Math.min(20, Math.round(parsed.overlayRadius)));
    }
    if (typeof parsed.overlayOpacity === 'number' && Number.isFinite(parsed.overlayOpacity)) {
      patch.overlayOpacity = Math.max(15, Math.min(100, Math.round(parsed.overlayOpacity)));
    }
    if (typeof parsed.overlayAutoColor === 'boolean') {
      patch.overlayAutoColor = parsed.overlayAutoColor;
    }
    if (typeof parsed.overlayTextColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.overlayTextColor)) {
      patch.overlayTextColor = parsed.overlayTextColor;
    }
    if (parsed.overlayItems && typeof parsed.overlayItems === 'object') {
      patch.overlayItems = parsed.overlayItems;
    }
    return Object.keys(patch).length > 0 ? patch : null;
  } catch {
    return null;
  }
}

export function formatBenchmarkCsv(run: BenchmarkRun): string {
  const header = 'FrameIndex,FPS,FrameTimeMs';
  const rows = run.fpsSamples.map((fps, i) => `${i + 1},${fps.toFixed(1)},${(run.frameTimesMs[i] ?? 1000 / Math.max(fps, 1)).toFixed(2)}`);
  const meta = [
    `# CorePulse v0.3 Benchmark Report`,
    `# Run: ${run.name}`,
    `# Machine: ${run.machineLabel} (${run.platform})`,
    `# Avg FPS: ${run.avgFps}, 1% Low: ${run.low1Fps}, 0.1% Low: ${run.low01Fps}, Avg Frame Time: ${run.avgFrameTimeMs}ms`,
  ];
  return [...meta, header, ...rows].join('\n');
}

export function loadBenchmarkRuns(): BenchmarkRun[] {
  try {
    const raw = window.localStorage.getItem(BENCHMARK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveBenchmarkRuns(runs: BenchmarkRun[]): void {
  try {
    window.localStorage.setItem(BENCHMARK_STORAGE_KEY, JSON.stringify(runs.slice(0, 20)));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadTuningProfiles(): TuningProfile[] {
  try {
    const raw = window.localStorage.getItem(TUNING_STORAGE_KEY);
    if (!raw) return DEFAULT_TUNING_PROFILES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_TUNING_PROFILES;
  } catch {
    return DEFAULT_TUNING_PROFILES;
  }
}

export function saveTuningProfiles(profiles: TuningProfile[]): void {
  try {
    window.localStorage.setItem(TUNING_STORAGE_KEY, JSON.stringify(profiles));
  } catch {
    // Ignore storage quota errors
  }
}
