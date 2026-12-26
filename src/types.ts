export type TemperatureUnit = 'C' | 'F';
export type GpuDisplayMode = 'auto' | 'discrete' | 'all' | 'hidden';
export type OverlayLayout = 'stacked' | 'bar' | 'compact' | 'graph' | 'pill' | 'grid' | 'ticker';
export type OsdEngineMode = 'builtin-safe' | 'external-rtss';
export type OverlayThemeId = 'obsidian' | 'glass' | 'contrast' | 'emerald' | 'amber';
export type WorkloadMode = 'idle' | 'productivity' | 'gaming' | 'stress';
export type UiComplexityMode = 'simple' | 'pro';
export type PlatformTarget = 'windows' | 'macos-arm' | 'macos-intel' | 'linux';
export type StressTierId = 'budget' | 'mid' | 'high';
export type AccentThemeId = 'blue' | 'emerald' | 'indigo' | 'amber' | 'crimson';
export type CardDensity = 'comfortable' | 'compact';

export interface SystemVerdict {
  status: 'healthy' | 'warm' | 'hot';
  headline: string;
  summary: string;
  color: string;
}
export type ActiveTab =
  | 'monitor'
  | 'sensors'
  | 'benchmark'
  | 'tuning'
  | 'overlay'
  | 'sysinfo'
  | 'downloads'
  | 'settings'
  | 'source';

export type HardwarePresetId =
  | 'i7-13700k'
  | 'ryzen-7800x3d'
  | 'apple-m4-pro'
  | 'mac-intel-i9'
  | 'linux-7950x'
  | 'ultra7-laptop'
  | 'legacy-dual';

export type OverlayFontSize = 'compact' | 'standard' | 'large';

export interface TelemetrySample {
  timestamp: number;
  cpuTempC: number;
  cpuLoadPct: number;
  cpuPowerW: number;
  cpuClockGhz: number;
  gpuTempC: number | null;
  gpuLoadPct: number | null;
  ramLoadPct: number;
  fps: number | null;
  frameTimeMs: number | null;
}

export interface StatTracker {
  min: number;
  max: number;
  avg: number;
  count: number;
}

export interface CoreReading {
  id: string;
  label: string;
  kind: 'P' | 'E' | 'C' | 'PKG';
  tempC: number;
  clockGhz: number;
  loadPct: number;
  tempStats: StatTracker;
}

export interface GpuReading {
  id: string;
  name: string;
  isDiscrete: boolean;
  tempC: number;
  loadPct: number;
  clockMhz: number;
  memClockMhz?: number;
  fanPct?: number;
  powerW: number;
  powerLimitW?: number;
  vramUsedGb: number;
  vramTotalGb: number;
  tempStats: StatTracker;
}

export interface MemoryReading {
  usedGb: number;
  totalGb: number;
  loadPct: number;
}

export interface BatteryReading {
  present: boolean;
  percent: number;
  charging: boolean;
  dischargeW: number;
  remainingMinutes: number;
  cycleCount?: number;
  healthPct?: number;
}

export interface DiskReading {
  name: string;
  mountPoint: string;
  usedGb: number;
  totalGb: number;
  usedPct: number;
}

export interface ProcessReading {
  pid: number;
  name: string;
  cpuPct: number;
  memoryMb: number;
}

export interface HardwareSnapshot {
  presetId: HardwarePresetId;
  platform: PlatformTarget;
  osLabel: string;
  cpuName: string;
  cpuShortName: string;
  cpuVendor: 'Intel' | 'AMD' | 'Apple';
  cpuClockGhz: number;
  cpuPackageTempC: number;
  cpuPackageTempStats: StatTracker;
  cpuPowerW: number;
  cpuTdpW: number;
  tjMaxC: number;
  cpuLoadPct: number;
  storageTempC: number;
  fanRpm: number;
  hasPerCoreTemps: boolean;
  isUnifiedMemory: boolean;
  cores: CoreReading[];
  gpus: GpuReading[];
  memory: MemoryReading;
  battery: BatteryReading;
  fps: number | null;
  fpsLow1: number | null;
  frameTimeMs: number | null;
  fpsAppName: string | null;
  isNative?: boolean;
  cpuTempAvailable?: boolean;
  cpuPowerAvailable?: boolean;
  gpuTempAvailable?: boolean;
  storageTempAvailable?: boolean;
  fanRpmAvailable?: boolean;
  netRxKbps?: number;
  netTxKbps?: number;
  diskReadMbs?: number;
  diskWriteMbs?: number;
  disks?: DiskReading[];
  processCount?: number;
  topProcesses?: ProcessReading[];
  uptimeSeconds?: number;
  timestamp: number;
}

export interface SystemSpecInfo {
  osName: string;
  osBuild: string;
  architecture: string;
  platform: PlatformTarget;
  cpuName: string;
  cpuTopology: string;
  cpuSocket: string;
  cpuStepping: string;
  cpuCache: string;
  cpuTdp: string;
  cpuTjMax: string;
  ramConfig: string;
  ramTimings: string;
  motherboard: string;
  biosVersion: string;
  securityFlags: string;
  gpuSummary: string;
  gpuLink: string;
  displaySummary: string;
  storageSummary: string;
  storageHealth: string;
  networkSummary: string;
  audioSummary: string;
  powerProfile: string;
  batteryHealth: string;
  driverBackend: string;
  elevationStatus: string;
  antiCheatMode: string;
}

export type OverlayItemKey =
  | 'cpuTemp'
  | 'cpuTjDelta'
  | 'cpuUsage'
  | 'cpuClock'
  | 'cpuEffectiveClock'
  | 'cpuPower'
  | 'cpuVoltage'
  | 'cpuThrottle'
  | 'gpuTemp'
  | 'gpuHotspot'
  | 'gpuMemTemp'
  | 'gpuUsage'
  | 'gpuClock'
  | 'gpuMemClock'
  | 'gpuPower'
  | 'gpuVoltage'
  | 'gpuVram'
  | 'ram'
  | 'ramSpeed'
  | 'ramLatency'
  | 'pcieLink'
  | 'vrmTemp'
  | 'storageTemp'
  | 'diskIo'
  | 'netPing'
  | 'renderApi'
  | 'totalPower'
  | 'fanRpm'
  | 'bottleneck'
  | 'battery'
  | 'fps'
  | 'fpsLow1'
  | 'fpsLow01'
  | 'frameTime'
  | 'frameTimeMax'
  | 'frameGraph';

export interface FanCurvePoint {
  tempC: number;
  fanPct: number;
}

export interface TuningProfile {
  id: string;
  name: string;
  description: string;
  powerLimitPct: number;
  coreOffsetMhz: number;
  memOffsetMhz: number;
  undervoltMv: number;
  fanCurve: FanCurvePoint[];
}

export interface BenchmarkRun {
  id: string;
  name: string;
  presetId: HardwarePresetId;
  machineLabel: string;
  platform: PlatformTarget;
  workload: WorkloadMode;
  durationSec: number;
  createdAt: number;
  avgFps: number;
  low1Fps: number;
  low01Fps: number;
  minFps: number;
  maxFps: number;
  avgFrameTimeMs: number;
  maxFrameTimeMs: number;
  peakCpuTempC: number;
  peakGpuTempC: number | null;
  peakCpuPowerW: number;
  peakGpuPowerW: number | null;
  throttled: boolean;
  fpsSamples: number[];
  frameTimesMs: number[];
}

export type SnowFlakeSize = 'small' | 'medium' | 'large';
export type SnowFlakeStyle = 'flakes' | 'dots' | 'mixed';
export type LightsStyle = 'warm' | 'classic' | 'icy';
export type SeasonalTint = 'none' | 'winter' | 'festive';

export interface ChristmasConfig {
  enabled: boolean;
  snowEnabled: boolean;
  snowIntensity: number;
  snowSpeed: number;
  snowSize: SnowFlakeSize;
  snowDrift: number;
  snowStyle: SnowFlakeStyle;
  lightsEnabled: boolean;
  lightsStyle: LightsStyle;
  paletteTint: SeasonalTint;
  greetingEnabled: boolean;
  greetingText: string;
}

export interface AppSettings {
  tempUnit: TemperatureUnit;
  pollingMs: number;
  gpuDisplayMode: GpuDisplayMode;
  uiMode: UiComplexityMode;
  safeMode: boolean;
  accentTheme: AccentThemeId;
  cardDensity: CardDensity;
  overlayLayout: OverlayLayout;
  overlayTheme: OverlayThemeId;
  overlayFontSize: OverlayFontSize;
  overlayRadius: number;
  overlayAlwaysOnTop: boolean;
  overlayClickThrough: boolean;
  overlayOpacity: number;
  overlayAutoColor: boolean;
  overlayTextColor: string;
  overlayX: number;
  overlayY: number;
  overlayItems: Record<OverlayItemKey, boolean>;
  osdEngine: OsdEngineMode;
  rtssDetectedSim: boolean;
  companionHudEnabled: boolean;
  alertTempC: number;
  startWithWindows: boolean;
  minimizeToTray: boolean;
  showFpsInOverlay: boolean;
  simulateNonAdmin: boolean;
  gpuPowerLimitPct: number;
  gpuCoreOffsetMhz: number;
  gpuMemOffsetMhz: number;
  gpuUndervoltMv: number;
  fanCurve: FanCurvePoint[];
  presetId: HardwarePresetId;
  workload: WorkloadMode;
  christmas: ChristmasConfig;
}

export interface CSharpProjectFile {
  path: string;
  folder: string;
  name: string;
  language: 'csharp' | 'xml' | 'markdown' | 'yaml' | 'text' | 'binary';
  description: string;
  content: string;
  binaryUrl?: string;
}
