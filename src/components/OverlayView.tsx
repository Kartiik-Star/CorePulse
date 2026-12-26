import { Fragment, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  Layers,
  Lock,
  Move,
  Plus,
  ShieldCheck,
  Smartphone,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  HardwareSnapshot,
  OsdEngineMode,
  OverlayItemKey,
  OverlayLayout,
  OverlayThemeId,
  TelemetrySample,
} from '../types';
import { OVERLAY_THEMES, parseOverlayPreset, serializeOverlayPreset } from '../utils/benchmark';
import {
  closeOverlayWindow,
  getPhoneHudStatus,
  isOverlayWindowOpen,
  openExternalUrl,
  openOverlayWindow,
  setOverlayClickThrough,
  startPhoneHud,
  stopPhoneHud,
  syncOverlayState,
  type PhoneHudStatus,
} from '../utils/nativeTelemetry';
import { COLOR_SWATCHES, DEFAULT_OVERLAY_ITEMS, formatTemperature, getThermalVisual, selectVisibleGpus } from '../utils/telemetry';
import type { StatDeckSkin } from '../utils/overlaySkins';
import { SkinStudioPanel } from './SkinStudioPanel';

function hexToRgbTriplet(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '10, 19, 32';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `${r}, ${g}, ${b}`;
}

interface OverlayViewProps {
  snapshot: HardwareSnapshot;
  history: TelemetrySample[];
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onNotice: (message: string) => void;
}

const ITEM_GROUPS: Array<{ title: string; items: Array<{ key: OverlayItemKey; label: string }> }> = [
  {
    title: 'CPU & Core Health',
    items: [
      { key: 'cpuTemp', label: 'Temp' },
      { key: 'cpuTjDelta', label: 'TjMax Δ' },
      { key: 'cpuUsage', label: 'Usage %' },
      { key: 'cpuClock', label: 'Peak GHz' },
      { key: 'cpuEffectiveClock', label: 'Eff. GHz' },
      { key: 'cpuPower', label: 'Power (W)' },
      { key: 'cpuVoltage', label: 'Vcore (V)' },
      { key: 'cpuThrottle', label: 'Throttle Flag' },
    ],
  },
  {
    title: 'GPU & VRAM',
    items: [
      { key: 'gpuTemp', label: 'Temp' },
      { key: 'gpuHotspot', label: 'Hotspot' },
      { key: 'gpuMemTemp', label: 'VRAM Junc' },
      { key: 'gpuUsage', label: 'Usage %' },
      { key: 'gpuClock', label: 'Core MHz' },
      { key: 'gpuMemClock', label: 'Mem MHz' },
      { key: 'gpuPower', label: 'Power (W)' },
      { key: 'gpuVoltage', label: 'Core mV' },
      { key: 'gpuVram', label: 'VRAM GB' },
    ],
  },
  {
    title: 'Frame Pacing & API',
    items: [
      { key: 'fps', label: 'FPS' },
      { key: 'fpsLow1', label: '1% Low' },
      { key: 'fpsLow01', label: '0.1% Low' },
      { key: 'frameTime', label: 'Frame ms' },
      { key: 'frameTimeMax', label: 'Max Spike' },
      { key: 'frameGraph', label: 'FT Graph' },
      { key: 'renderApi', label: 'API / Link' },
    ],
  },
  {
    title: 'Memory & Bus',
    items: [
      { key: 'ram', label: 'RAM GB/%' },
      { key: 'ramSpeed', label: 'MT/s Speed' },
      { key: 'ramLatency', label: 'Est. Latency' },
      { key: 'pcieLink', label: 'PCIe Link' },
      { key: 'bottleneck', label: 'Bottleneck' },
    ],
  },
  {
    title: 'System, Cooling & I/O',
    items: [
      { key: 'totalPower', label: 'Total W' },
      { key: 'fanRpm', label: 'Fan RPM' },
      { key: 'vrmTemp', label: 'VRM Temp' },
      { key: 'storageTemp', label: 'NVMe Temp' },
      { key: 'diskIo', label: 'Disk MB/s' },
      { key: 'netPing', label: 'Ping ms' },
      { key: 'battery', label: 'Battery' },
    ],
  },
];

const ALL_KEYS = ITEM_GROUPS.flatMap((g) => g.items.map((i) => i.key));

function buildPreset(enabled: OverlayItemKey[]): Record<OverlayItemKey, boolean> {
  const set = new Set<OverlayItemKey>(enabled);
  const out = {} as Record<OverlayItemKey, boolean>;
  for (const k of ALL_KEYS) out[k] = set.has(k);
  return out;
}

const PRESET_DEFS: Record<'minimal' | 'esports' | 'reviewer' | 'overclocker' | 'thermals' | 'ultra', Record<OverlayItemKey, boolean>> = {
  minimal: buildPreset(['cpuTemp', 'cpuUsage', 'gpuTemp', 'fps']),
  esports: buildPreset(['cpuTemp', 'cpuUsage', 'gpuTemp', 'gpuUsage', 'fps', 'fpsLow1', 'fpsLow01', 'frameTime', 'frameTimeMax', 'frameGraph', 'netPing', 'bottleneck']),
  reviewer: buildPreset([
    'cpuTemp', 'cpuTjDelta', 'cpuUsage', 'cpuClock', 'cpuEffectiveClock', 'cpuPower', 'cpuVoltage',
    'gpuTemp', 'gpuHotspot', 'gpuUsage', 'gpuClock', 'gpuPower', 'gpuVram',
    'ram', 'ramSpeed', 'pcieLink', 'totalPower', 'fanRpm', 'bottleneck',
    'fps', 'fpsLow1', 'fpsLow01', 'frameTime', 'frameTimeMax', 'frameGraph', 'renderApi',
  ]),
  overclocker: buildPreset([
    'cpuTemp', 'cpuTjDelta', 'cpuClock', 'cpuEffectiveClock', 'cpuPower', 'cpuVoltage', 'cpuThrottle',
    'gpuTemp', 'gpuHotspot', 'gpuMemTemp', 'gpuClock', 'gpuMemClock', 'gpuPower', 'gpuVoltage',
    'ramSpeed', 'ramLatency', 'vrmTemp', 'totalPower', 'fanRpm', 'pcieLink',
  ]),
  thermals: buildPreset([
    'cpuTemp', 'cpuTjDelta', 'cpuPower', 'cpuThrottle',
    'gpuTemp', 'gpuHotspot', 'gpuMemTemp', 'gpuPower',
    'vrmTemp', 'storageTemp', 'totalPower', 'fanRpm', 'battery',
  ]),
  ultra: buildPreset(ALL_KEYS),
};

const LAYOUT_OPTIONS: Array<{ id: OverlayLayout; label: string }> = [
  { id: 'stacked', label: 'Stacked' },
  { id: 'grid', label: 'Pro Grid Deck' },
  { id: 'bar', label: 'Top Bar' },
  { id: 'ticker', label: 'Esports Ticker' },
  { id: 'compact', label: 'Corner Mini' },
  { id: 'graph', label: 'Graph + Stats' },
  { id: 'pill', label: 'Compact Pill' },
];

const THEME_LIST: OverlayThemeId[] = ['obsidian', 'glass', 'contrast', 'emerald', 'amber'];

export function OverlayView({ snapshot, history, settings, onUpdateSettings, onNotice }: OverlayViewProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [activeSkin, setActiveSkin] = useState<StatDeckSkin | null>(null);
  const [overlayOpen, setOverlayOpen] = useState(false);
  const [phoneHud, setPhoneHud] = useState<PhoneHudStatus | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const dragOffsetRef = useRef({ x: 0, y: 0 });
  const lastOverlayJsonRef = useRef('');

  const items = { ...DEFAULT_OVERLAY_ITEMS, ...(settings.overlayItems ?? {}) };
  const activeCount = ALL_KEYS.filter((k) => items[k]).length;
  const baseTheme = OVERLAY_THEMES[settings.overlayTheme] ?? OVERLAY_THEMES.obsidian;
  const theme = activeSkin
    ? {
        ...baseTheme,
        label: activeSkin.name,
        bgRgb: hexToRgbTriplet(activeSkin.bgColor),
        borderColor: activeSkin.borderColor,
        labelColor: activeSkin.labelColor,
        valueColor: activeSkin.valueColor,
        accent: activeSkin.accentColor,
      }
    : baseTheme;
  const visibleGpus = selectVisibleGpus(snapshot.gpus, settings.gpuDisplayMode);
  const primaryGpu = visibleGpus[0] ?? null;

  const handleApplySkin = (skin: StatDeckSkin | null) => {
    setActiveSkin(skin);
    if (skin) {
      const nextPatch: Partial<AppSettings> = {
        overlayLayout: skin.layout,
        overlayOpacity: skin.opacityPct,
        overlayRadius: skin.borderRadius,
        overlayFontSize: skin.fontScale,
      };
      if (skin.activeItems && skin.activeItems.length > 0) {
        const enabledSet = new Set<OverlayItemKey>(skin.activeItems);
        const mapped = {} as Record<OverlayItemKey, boolean>;
        for (const k of ALL_KEYS) mapped[k] = enabledSet.has(k);
        nextPatch.overlayItems = mapped;
      }
      onUpdateSettings(nextPatch);
    }
  };

  const osdEngine: OsdEngineMode = settings.osdEngine ?? 'builtin-safe';
  const isNative = Boolean(snapshot.isNative);

  const buildFloatingPayload = () =>
    JSON.stringify({
      layout: settings.overlayLayout,
      fontSize: settings.overlayFontSize,
      bgColor: activeSkin?.bgColor ?? '#0A1320',
      borderColor: activeSkin?.borderColor ?? theme.borderColor,
      accentColor: activeSkin?.accentColor ?? '#38BDF8',
      labelColor: activeSkin?.labelColor ?? theme.labelColor,
      valueColor: activeSkin?.valueColor ?? theme.valueColor,
      opacityPct: activeSkin ? activeSkin.opacityPct : settings.overlayOpacity,
      borderRadius: activeSkin ? activeSkin.borderRadius : settings.overlayRadius,
      tempUnit: settings.tempUnit,
      headerTitle: activeSkin?.headerTitle ?? 'STATDECK HUD',
      showCpu: Boolean(items.cpuTemp || items.cpuUsage || items.cpuClock),
      showGpu: Boolean(items.gpuTemp || items.gpuUsage || items.gpuPower || items.gpuVram),
      showRam: Boolean(items.ram),
      showDisk: Boolean(items.diskIo),
      showNet: Boolean(items.netPing || items.diskIo),
    });

  useEffect(() => {
    if (!isNative) return;
    void isOverlayWindowOpen().then(setOverlayOpen);
    void getPhoneHudStatus().then((st) => {
      if (st) setPhoneHud(st);
    });
  }, [isNative]);

  useEffect(() => {
    if (!isNative || !overlayOpen) return;
    const payload = buildFloatingPayload();
    if (payload === lastOverlayJsonRef.current) return;
    lastOverlayJsonRef.current = payload;
    void syncOverlayState(payload);
  });

  useEffect(() => {
    if (!isNative || !overlayOpen) return;
    void setOverlayClickThrough(settings.overlayClickThrough);
  }, [isNative, overlayOpen, settings.overlayClickThrough]);

  const cpuTempMissing = isNative && snapshot.cpuTempAvailable === false;
  const cpuPowerMissing = isNative && snapshot.cpuPowerAvailable === false;
  const gpuTempMissing = isNative && snapshot.gpuTempAvailable === false;
  const storageTempMissing = isNative && snapshot.storageTempAvailable === false;
  const fanRpmMissing = isNative && snapshot.fanRpmAvailable === false;

  const cpuVisual = getThermalVisual(cpuTempMissing ? 45 : snapshot.cpuPackageTempC, snapshot.tjMaxC);
  const gpuVisual = primaryGpu ? getThermalVisual(gpuTempMissing ? 45 : primaryGpu.tempC, 95) : null;

  const cpuColor = settings.overlayAutoColor ? cpuVisual.overlayColor : settings.overlayTextColor;
  const gpuColor = settings.overlayAutoColor && gpuVisual ? gpuVisual.overlayColor : settings.overlayTextColor;

  // Honest readings in native mode; derived estimates only in browser demo mode
  const tjDeltaC = cpuTempMissing ? null : Math.max(0, snapshot.tjMaxC - snapshot.cpuPackageTempC);
  const isThrottling = cpuTempMissing ? null : snapshot.cpuPackageTempC >= snapshot.tjMaxC - 5;
  const effClockGhz = isNative ? null : Number(Math.max(0.8, snapshot.cpuClockGhz - (100 - snapshot.cpuLoadPct) * 0.008).toFixed(2));
  const cpuVoltageV = isNative
    ? null
    : Number(
        (snapshot.platform === 'macos-arm' ? 0.80 + (snapshot.cpuLoadPct / 100) * 0.30 : 0.94 + (snapshot.cpuLoadPct / 100) * 0.36).toFixed(3),
      );
  const gpuHotspotC = !isNative && primaryGpu ? Math.min(108, primaryGpu.tempC + Math.round(9 + (primaryGpu.loadPct / 100) * 6)) : null;
  const gpuMemTempC = !isNative && primaryGpu ? Math.min(104, primaryGpu.tempC + Math.round(13 + (primaryGpu.loadPct / 100) * 8)) : null;
  const gpuMemClockMhz = !isNative && primaryGpu ? (primaryGpu.isDiscrete ? 10502 : 2400) : null;
  const gpuVoltageMv = !isNative && primaryGpu ? Math.round(780 + (primaryGpu.loadPct / 100) * 295) : null;
  const vrmTempC = isNative ? null : Math.round(38 + (snapshot.cpuPowerW / Math.max(65, snapshot.cpuTdpW)) * 22);
  const totalSystemPowerW = cpuPowerMissing ? null : Math.round(snapshot.cpuPowerW + (primaryGpu?.powerW ?? 0) + (isNative ? 0 : 36));
  const ramSpeedStr = isNative ? '—' : snapshot.platform === 'macos-arm' ? 'LPDDR5X 7467' : snapshot.presetId === 'legacy-dual' ? 'DDR3-1600' : 'DDR5-6000';
  const ramLatencyNs = isNative ? null : snapshot.platform === 'macos-arm' ? 54 : snapshot.presetId === 'legacy-dual' ? 68 : 61;
  const pcieLinkStr = isNative ? '—' : snapshot.platform === 'macos-arm' ? 'Unified Fabric' : primaryGpu?.isDiscrete ? 'PCIe 4.0 ×16' : 'iGPU Bus';
  const renderApiStr = snapshot.platform === 'macos-arm' || snapshot.platform === 'macos-intel' ? 'Metal 3' : snapshot.platform === 'linux' ? 'Vulkan' : 'DX12';
  const diskReadMbs = isNative
    ? snapshot.diskReadMbs !== undefined
      ? Number(snapshot.diskReadMbs.toFixed(1))
      : null
    : Math.round(42 + snapshot.cpuLoadPct * 3.8);
  const netPingMs = isNative ? null : Math.round(14 + Math.abs(Math.sin(snapshot.timestamp / 1400)) * 7);
  const fpsLow01 = snapshot.fpsLow1 !== null ? Math.max(12, Math.round(snapshot.fpsLow1 * 0.82)) : null;
  const frameTimeMaxMs = snapshot.frameTimeMs !== null ? Number((snapshot.frameTimeMs * 1.62).toFixed(1)) : null;
  const bottleneckPct = primaryGpu ? Math.max(0, snapshot.cpuLoadPct - primaryGpu.loadPct) : snapshot.cpuLoadPct;
  const bottleneckLabel = primaryGpu
    ? snapshot.cpuLoadPct > primaryGpu.loadPct + 12
      ? `CPU ${bottleneckPct}%`
      : primaryGpu.loadPct >= 82
        ? 'GPU Bound'
        : 'Balanced'
    : `CPU ${snapshot.cpuLoadPct}%`;

  const toggleItem = (key: OverlayItemKey) => {
    onUpdateSettings({ overlayItems: { ...items, [key]: !items[key] } });
  };

  const applyPresetItems = (preset: keyof typeof PRESET_DEFS, label: string) => {
    onUpdateSettings({ overlayItems: { ...PRESET_DEFS[preset] } });
    onNotice(`Applied ${label} overlay preset (${ALL_KEYS.filter((k) => PRESET_DEFS[preset][k]).length} sensors).`);
  };

  const handleExportPreset = () => {
    const json = serializeOverlayPreset(settings);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `statdeck-overlay-${settings.overlayTheme}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onNotice('Exported custom overlay preset JSON.');
  };

  const handleImportFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const patch = parseOverlayPreset(text);
      if (!patch) {
        onNotice('Could not import overlay JSON (invalid format).');
        return;
      }
      onUpdateSettings({
        ...patch,
        overlayItems: patch.overlayItems ? { ...DEFAULT_OVERLAY_ITEMS, ...patch.overlayItems } : items,
      });
      onNotice('Imported overlay layout & theme.');
    };
    reader.readAsText(file);
  };

  // Flat structured entries for Pro Grid Deck & Ticker
  const gridSections: Array<{ heading: string; color: string; rows: Array<[string, string]> }> = [];
  const cpuRows: Array<[string, string]> = [];
  if (items.cpuTemp) cpuRows.push(['PKG', cpuTempMissing ? '—' : formatTemperature(snapshot.cpuPackageTempC, settings.tempUnit)]);
  if (items.cpuTjDelta) cpuRows.push(['TjΔ', tjDeltaC !== null ? `${tjDeltaC}°` : '—']);
  if (items.cpuUsage) cpuRows.push(['LOAD', `${snapshot.cpuLoadPct}%`]);
  if (items.cpuClock) cpuRows.push(['CLK', `${snapshot.cpuClockGhz.toFixed(1)}G`]);
  if (items.cpuEffectiveClock) cpuRows.push(['EFF', effClockGhz !== null ? `${effClockGhz}G` : '—']);
  if (items.cpuPower) cpuRows.push(['PWR', cpuPowerMissing ? '—' : `${snapshot.cpuPowerW}W`]);
  if (items.cpuVoltage) cpuRows.push(['VCOR', cpuVoltageV !== null ? `${cpuVoltageV}V` : '—']);
  if (items.cpuThrottle) cpuRows.push(['THRT', isThrottling === null ? '—' : isThrottling ? 'YES' : 'NO']);
  if (cpuRows.length > 0) gridSections.push({ heading: 'CPU', color: cpuColor, rows: cpuRows });

  const gpuRows: Array<[string, string]> = [];
  if (primaryGpu) {
    if (items.gpuTemp) gpuRows.push(['TEMP', gpuTempMissing ? '—' : formatTemperature(primaryGpu.tempC, settings.tempUnit)]);
    if (items.gpuHotspot && gpuHotspotC !== null) gpuRows.push(['HOT', formatTemperature(gpuHotspotC, settings.tempUnit)]);
    if (items.gpuMemTemp && gpuMemTempC !== null) gpuRows.push(['VJNC', formatTemperature(gpuMemTempC, settings.tempUnit)]);
    if (items.gpuUsage) gpuRows.push(['LOAD', `${primaryGpu.loadPct}%`]);
    if (items.gpuClock) gpuRows.push(['CORE', primaryGpu.clockMhz > 0 ? `${primaryGpu.clockMhz}` : '—']);
    if (items.gpuMemClock && gpuMemClockMhz !== null) gpuRows.push(['MEM', `${gpuMemClockMhz}`]);
    if (items.gpuPower) gpuRows.push(['PWR', primaryGpu.powerW > 0 ? `${primaryGpu.powerW}W` : '—']);
    if (items.gpuVoltage && gpuVoltageMv !== null) gpuRows.push(['mV', `${gpuVoltageMv}`]);
    if (items.gpuVram) gpuRows.push(['VRAM', primaryGpu.vramTotalGb > 0 ? `${primaryGpu.vramUsedGb.toFixed(1)}G` : '—']);
  }
  if (gpuRows.length > 0) gridSections.push({ heading: primaryGpu?.isDiscrete ? 'GPU' : 'iGPU', color: gpuColor, rows: gpuRows });

  const sysRows: Array<[string, string]> = [];
  if (items.ram) sysRows.push(['RAM', `${snapshot.memory.usedGb.toFixed(0)}/${snapshot.memory.totalGb}G`]);
  if (items.ramSpeed && ramSpeedStr !== '—') sysRows.push(['SPD', ramSpeedStr]);
  if (items.ramLatency && ramLatencyNs !== null) sysRows.push(['LAT', `${ramLatencyNs}ns`]);
  if (items.pcieLink && pcieLinkStr !== '—') sysRows.push(['BUS', pcieLinkStr]);
  if (items.totalPower) sysRows.push(['SYSW', totalSystemPowerW !== null ? `${totalSystemPowerW}W` : '—']);
  if (items.fanRpm) sysRows.push(['FAN', fanRpmMissing ? '—' : `${snapshot.fanRpm}`]);
  if (items.vrmTemp && vrmTempC !== null) sysRows.push(['VRM', formatTemperature(vrmTempC, settings.tempUnit)]);
  if (items.storageTemp) sysRows.push(['SSD', storageTempMissing ? '—' : formatTemperature(snapshot.storageTempC, settings.tempUnit)]);
  if (items.diskIo) sysRows.push(['IO', diskReadMbs !== null ? `${diskReadMbs}MB/s` : '—']);
  if (items.netPing && netPingMs !== null) sysRows.push(['PING', `${netPingMs}ms`]);
  if (items.bottleneck) sysRows.push(['LIM', bottleneckLabel]);
  if (items.renderApi) sysRows.push(['API', renderApiStr]);
  if (items.battery && snapshot.battery.present) sysRows.push(['BAT', `${snapshot.battery.percent}%`]);
  if (sysRows.length > 0) gridSections.push({ heading: 'SYS / IO', color: theme.valueColor, rows: sysRows });

  const fpsRows: Array<[string, string]> = [];
  if (items.fps && snapshot.fps !== null) fpsRows.push(['FPS', `${snapshot.fps}`]);
  if (items.fpsLow1 && snapshot.fpsLow1 !== null) fpsRows.push(['1%', `${snapshot.fpsLow1}`]);
  if (items.fpsLow01 && fpsLow01 !== null) fpsRows.push(['0.1%', `${fpsLow01}`]);
  if (items.frameTime && snapshot.frameTimeMs !== null) fpsRows.push(['FT', `${snapshot.frameTimeMs.toFixed(1)}ms`]);
  if (items.frameTimeMax && frameTimeMaxMs !== null) fpsRows.push(['MAX', `${frameTimeMaxMs}ms`]);
  if (fpsRows.length > 0) gridSections.push({ heading: 'FRAMES', color: '#6EE7B7', rows: fpsRows });

  const barSegments: Array<{ id: string; text: string; color: string; bold?: boolean }> = [];
  if (cpuRows.length > 0) {
    barSegments.push({ id: 'cpu', text: `CPU ${cpuRows.map(([, v]) => v).join(' ')}`, color: cpuColor, bold: true });
  }
  if (gpuRows.length > 0) {
    barSegments.push({ id: 'gpu', text: `GPU ${gpuRows.map(([, v]) => v).join(' ')}`, color: gpuColor, bold: true });
  }
  if (fpsRows.length > 0) {
    barSegments.push({ id: 'fps', text: fpsRows.map(([k, v]) => `${k} ${v}`).join(' · '), color: '#6EE7B7', bold: true });
  }
  if (sysRows.length > 0) {
    barSegments.push({ id: 'sys', text: sysRows.slice(0, 6).map(([k, v]) => `${k} ${v}`).join(' · '), color: theme.valueColor });
  }

  const sparkValues = history.slice(-24).map((s) => s.cpuTempC);
  const sparkPath = sparkValues
    .map((v, i) => {
      const x = sparkValues.length <= 1 ? 180 : (i / (sparkValues.length - 1)) * 180;
      const y = 34 - ((Math.max(25, Math.min(100, v)) - 25) / 75) * 30;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const ftValues = history.slice(-24).map((s) => s.frameTimeMs ?? (snapshot.frameTimeMs ?? 8.2));
  const maxFt = Math.max(18, ...ftValues, 22);
  const ftPath = ftValues
    .map((v, i) => {
      const x = ftValues.length <= 1 ? 180 : (i / (ftValues.length - 1)) * 180;
      const y = 30 - (Math.min(v, maxFt) / maxFt) * 26;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (settings.overlayClickThrough || !stageRef.current) return;
    const overlayRect = e.currentTarget.getBoundingClientRect();
    dragOffsetRef.current = { x: e.clientX - overlayRect.left, y: e.clientY - overlayRect.top };
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging || !stageRef.current) return;
    const stageRect = stageRef.current.getBoundingClientRect();
    const estWidth = settings.overlayLayout === 'grid' ? 540 : settings.overlayLayout === 'bar' || settings.overlayLayout === 'ticker' ? 500 : 250;
    const estHeight = settings.overlayLayout === 'bar' || settings.overlayLayout === 'pill' || settings.overlayLayout === 'ticker' ? 54 : 210;
    const maxX = Math.max(12, stageRect.width - estWidth);
    const maxY = Math.max(12, stageRect.height - estHeight);
    const nextX = Math.max(12, Math.min(maxX, Math.round(e.clientX - stageRect.left - dragOffsetRef.current.x)));
    const nextY = Math.max(12, Math.min(maxY, Math.round(e.clientY - stageRect.top - dragOffsetRef.current.y)));
    onUpdateSettings({ overlayX: nextX, overlayY: nextY });
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    e.currentTarget.releasePointerCapture(e.pointerId);
    setDragging(false);
  };

  const bgAlpha = Math.max(0.15, Math.min(1, settings.overlayOpacity / 100));
  const fontClass =
    settings.overlayFontSize === 'compact'
      ? 'text-[10px]'
      : settings.overlayFontSize === 'large'
        ? 'text-[13px]'
        : 'text-[11px]';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap lg:flex-nowrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-[18px] font-bold text-[#0E1D30]">Overclock &amp; Reviewer OSD Studio</h2>
          <p className="text-[12px] text-[#64748B] mt-0.5">
            <strong>{activeCount} / {ALL_KEYS.length}</strong> live telemetry sensors active — Vcore, VRAM junction, effective clocks, PCIe link, latency, VRM, disk I/O, ping, throttle flags, and live frame-time graphs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isNative && (
            <button
              type="button"
              onClick={() => {
                if (overlayOpen) {
                  void closeOverlayWindow().then(() => {
                    setOverlayOpen(false);
                    onNotice('Floating desktop overlay closed.');
                  });
                } else {
                  void openOverlayWindow(buildFloatingPayload())
                    .then(() => {
                      setOverlayOpen(true);
                      onNotice('Floating desktop overlay launched! Drag its top bar anywhere.');
                    })
                    .catch((err) => onNotice(err instanceof Error ? err.message : 'Could not open overlay window.'));
                }
              }}
              style={{ backgroundColor: overlayOpen ? '#B91C1C' : 'var(--cp-accent, #1652A8)' }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-white text-[11.5px] font-semibold hover:opacity-95 cursor-pointer whitespace-nowrap"
            >
              <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              {overlayOpen ? 'Close Desktop Overlay' : 'Launch Desktop Overlay'}
            </button>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              handleImportFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D4DCE6] bg-white text-[11.5px] font-semibold text-[#0E1D30] hover:bg-[#F4F7FB] cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            Import JSON
          </button>
          <button
            type="button"
            onClick={handleExportPreset}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0E1D30] text-white text-[11.5px] font-semibold hover:bg-[#1B3352] cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export JSON
          </button>
        </div>
      </div>

      {/* OSD Engine / RTSS Mode Selector */}
      <section className="bg-white rounded-xl border border-[#DCE3EC] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#1652A8]" aria-hidden="true" />
            <h3 className="text-[13.5px] font-bold text-[#0E1D30]">OSD Engine — Built-In vs External RTSS</h3>
          </div>
          <span className="text-[11px] font-semibold text-[#64748B]">No external download needed for Safe Mode</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              onUpdateSettings({ osdEngine: 'builtin-safe' });
              onNotice('Switched to Built-in Safe Desktop Overlay (no download needed).');
            }}
            className={`text-left rounded-xl border p-3.5 transition-colors cursor-pointer ${
              osdEngine === 'builtin-safe'
                ? 'border-[#15803D] bg-emerald-50/60 ring-1 ring-[#15803D]/20'
                : 'border-[#DCE3EC] bg-[#F8FAFC] hover:bg-white'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12.5px] font-bold text-[#0E1D30] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0" aria-hidden="true" />
                Built-in Safe Desktop Overlay
              </span>
              <span className="text-[10.5px] font-mono font-semibold text-[#15803D]">Default · Included</span>
            </div>
            <p className="mt-1.5 text-[11.5px] text-[#475569] leading-relaxed">
              Ships inside StatDeck — <strong>no external download needed</strong>. Renders as a borderless always-on-top bar, Pro Grid Deck, or phone/second-screen LAN HUD with zero DLL injection.
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              onUpdateSettings({ osdEngine: 'external-rtss' });
              onNotice('External RTSS Hook mode selected — requires separate download from Guru3D.');
            }}
            className={`text-left rounded-xl border p-3.5 transition-colors cursor-pointer ${
              osdEngine === 'external-rtss'
                ? 'border-[#B45309] bg-amber-50/60 ring-1 ring-[#B45309]/25'
                : 'border-[#DCE3EC] bg-[#F8FAFC] hover:bg-white'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12.5px] font-bold text-[#0E1D30] flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0" aria-hidden="true" />
                External RTSS Hook (Optional)
              </span>
              <span className="text-[10.5px] font-mono font-semibold text-[#B45309]">Separate Download</span>
            </div>
            <p className="mt-1.5 text-[11.5px] text-[#475569] leading-relaxed">
              For exclusive-fullscreen DX12/Vulkan injection, <strong>RivaTuner Statistics Server (RTSS)</strong> must be downloaded separately from Guru3D (cannot be legally bundled inside StatDeck).
            </p>
          </button>
        </div>

        {osdEngine === 'external-rtss' && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-[11.5px] text-amber-950">
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
              <span>
                <strong>Anti-cheat caution:</strong> RTSS hooks game rendering pipelines. Avoid using it in strict anti-cheat multiplayer titles.
              </span>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              {!isNative && (
                <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={Boolean(settings.rtssDetectedSim)}
                    onChange={(e) => onUpdateSettings({ rtssDetectedSim: e.target.checked })}
                    className="rounded accent-amber-700"
                  />
                  {settings.rtssDetectedSim ? 'RTSS Detected (Sim)' : 'Simulate RTSS Found'}
                </label>
              )}
              <a
                href="https://www.guru3d.com/download/rtss-rivatuner-statistics-server-download/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-amber-900 underline whitespace-nowrap"
              >
                Guru3D RTSS
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            </div>
          </div>
        )}
      </section>

      {/* Layout + Font Size Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex flex-wrap items-center p-0.5 rounded-lg bg-[#E4EAF1]" role="tablist" aria-label="Overlay layout">
          {LAYOUT_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              role="tab"
              aria-selected={settings.overlayLayout === opt.id}
              onClick={() => onUpdateSettings({ overlayLayout: opt.id })}
              className={`px-2.5 py-1.5 text-[11.5px] font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                settings.overlayLayout === opt.id ? 'bg-white text-[#0E1D30] shadow-xs' : 'text-[#5B6B7F] hover:text-[#0E1D30]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="inline-flex items-center p-0.5 rounded-lg bg-[#E4EAF1]" role="group" aria-label="Overlay text size">
          {(['compact', 'standard', 'large'] as const).map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={() => onUpdateSettings({ overlayFontSize: sz })}
              className={`px-2.5 py-1.5 text-[11.5px] font-semibold rounded-md transition-colors capitalize whitespace-nowrap cursor-pointer ${
                settings.overlayFontSize === sz ? 'bg-white text-[#0E1D30] shadow-xs' : 'text-[#5B6B7F] hover:text-[#0E1D30]'
              }`}
            >
              {sz}
            </button>
          ))}
        </div>
      </div>

      {/* Simulated Desktop / Game Viewport Stage */}
      <div
        ref={stageRef}
        className="relative h-[380px] sm:h-[410px] w-full rounded-xl overflow-hidden border border-[#1E2E42] select-none"
        style={{
          background:
            'radial-gradient(circle at 75% 22%, rgba(30, 88, 168, 0.42), transparent 48%), linear-gradient(135deg, #09131F 0%, #112236 52%, #0A1624 100%)',
        }}
      >
        <svg className="absolute inset-0 w-full h-full opacity-20 pointer-events-none" viewBox="0 0 800 320" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 245 Q220 190 460 225 T800 185 L800 320 L0 320 Z" fill="#1C3D63" />
          <path d="M0 272 Q300 228 540 260 T800 232 L800 320 L0 320 Z" fill="#0F253E" />
          <g stroke="#6BA3E3" strokeWidth="0.6" opacity="0.25">
            <line x1="0" y1="80" x2="800" y2="80" />
            <line x1="0" y1="160" x2="800" y2="160" />
            <line x1="0" y1="240" x2="800" y2="240" />
            <line x1="200" y1="0" x2="200" y2="320" />
            <line x1="400" y1="0" x2="400" y2="320" />
            <line x1="600" y1="0" x2="600" y2="320" />
          </g>
        </svg>

        <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between gap-3 text-[11px] text-slate-400/80 font-mono pointer-events-none">
          <span className="truncate">
            POS ({settings.overlayX}, {settings.overlayY}) · {theme.label}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-black/45 text-[10.5px] font-sans font-medium shrink-0 ${
              osdEngine === 'external-rtss' ? 'text-amber-200' : 'text-emerald-200'
            }`}
          >
            {osdEngine === 'external-rtss' ? (
              <>
                <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                {isNative
                  ? 'External RTSS Hook — Separate Download'
                  : settings.rtssDetectedSim
                    ? 'External RTSS Bridge Active (Sim)'
                    : 'RTSS Missing — Download Required'}
              </>
            ) : (
              <>
                <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                Built-in Safe Layer · {activeCount} Sensors
              </>
            )}
          </span>
          <span className="hidden sm:inline shrink-0">
            {settings.overlayClickThrough ? 'Click-through locked — unlock from Tray icon' : 'Drag HUD to reposition'}
          </span>
        </div>

        {/* Draggable Overlay */}
        <div
          data-testid="overlay-preview"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{
            left: `${settings.overlayX}px`,
            top: `${settings.overlayY}px`,
            borderRadius: settings.overlayLayout === 'pill' ? '9999px' : `${activeSkin ? activeSkin.borderRadius : settings.overlayRadius}px`,
            borderColor: theme.borderColor,
            borderStyle: activeSkin?.borderStyle === 'dashed' ? 'dashed' : activeSkin?.borderStyle === 'none' ? 'none' : 'solid',
            borderWidth: activeSkin
              ? activeSkin.borderStyle === 'none'
                ? '0px'
                : `${activeSkin.borderWidth}px`
              : '1px',
            backgroundColor: `rgba(${theme.bgRgb}, ${activeSkin ? activeSkin.opacityPct / 100 : bgAlpha})`,
            backdropFilter: activeSkin && activeSkin.backdropBlur === false ? 'none' : 'blur(6px)',
            boxShadow:
              activeSkin && (activeSkin.glowStrength ?? 0) > 0
                ? `0 0 ${activeSkin.glowStrength}px ${activeSkin.accentColor}55, 0 12px 30px rgba(0, 0, 0, 0.35)`
                : undefined,
            fontFamily:
              activeSkin?.fontFamily === 'sans'
                ? '"Plus Jakarta Sans", system-ui, sans-serif'
                : activeSkin?.fontFamily === 'system-mono'
                  ? 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
                  : undefined,
          }}
          className={`absolute max-w-[calc(100%-24px)] max-h-[calc(100%-64px)] overflow-auto border ${
            activeSkin?.paddingScale === 'tight'
              ? 'px-2.5 py-1.5'
              : activeSkin?.paddingScale === 'comfortable'
                ? 'px-4.5 py-3.5'
                : 'px-3.5 py-2.5'
          } shadow-lg font-mono tabular-nums transition-shadow ${
            settings.overlayClickThrough ? 'cursor-default ring-1 ring-amber-400/40' : 'cursor-grab active:cursor-grabbing hover:brightness-110'
          }`}
        >
          {activeSkin && (
            <div
              className="flex items-center justify-between gap-3 text-[9.5px] font-bold tracking-[0.1em] pb-1 mb-1.5 border-b"
              style={{ color: activeSkin.accentColor, borderColor: `${activeSkin.borderColor}66` }}
            >
              <span>{activeSkin.headerTitle}</span>
              <span className="font-normal opacity-75">{activeSkin.name}</span>
            </div>
          )}
          {gridSections.length === 0 ? (
            <span className="text-[12px] text-slate-300">Select items below to display</span>
          ) : settings.overlayLayout === 'grid' ? (
            <div className={`space-y-2.5 ${fontClass} min-w-[320px] sm:min-w-[520px]`}>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {gridSections.map((sec) => (
                  <div key={sec.heading} className="space-y-1">
                    <div className="text-[9.5px] font-bold tracking-[0.08em] pb-0.5 border-b border-white/15" style={{ color: sec.color }}>
                      {sec.heading}
                    </div>
                    {sec.rows.map(([k, v]) => (
                      <div key={k} className="flex items-center justify-between gap-2 leading-tight">
                        <span style={{ color: theme.labelColor }}>{k}</span>
                        <span className="font-bold whitespace-nowrap" style={{ color: sec.heading === 'FRAMES' ? '#6EE7B7' : theme.valueColor }}>
                          {v}
                        </span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
              {items.frameGraph && ftPath && (
                <div className="pt-1.5 border-t border-white/10">
                  <div className="flex items-center justify-between text-[9.5px] mb-0.5" style={{ color: theme.labelColor }}>
                    <span>FRAME TIME GRAPH (ms)</span>
                    <span className="text-emerald-300">
                      {snapshot.frameTimeMs ? `${snapshot.frameTimeMs.toFixed(1)}ms avg` : 'Live'}
                    </span>
                  </div>
                  <svg viewBox="0 0 180 28" className="w-full h-7 block" aria-hidden="true">
                    <polyline points={ftPath} fill="none" stroke="#34D399" strokeWidth="1.8" strokeLinejoin="round" />
                  </svg>
                </div>
              )}
            </div>
          ) : settings.overlayLayout === 'ticker' ? (
            <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 ${fontClass}`}>
              {gridSections.flatMap((s) => s.rows.map(([k, v]) => ({ id: `${s.heading}-${k}`, k, v, c: s.color }))).slice(0, 14).map((item) => (
                <span key={item.id} className="inline-flex items-center gap-1 whitespace-nowrap">
                  <span style={{ color: theme.labelColor }} className="text-[9.5px]">{item.k}</span>
                  <span style={{ color: item.c }} className="font-bold">{item.v}</span>
                </span>
              ))}
            </div>
          ) : settings.overlayLayout === 'pill' ? (
            <div className={`flex flex-wrap items-center gap-1.5 ${fontClass}`}>
              {barSegments.map((seg) => (
                <span
                  key={seg.id}
                  className="px-2.5 py-0.5 rounded-full bg-white/10 font-semibold whitespace-nowrap"
                  style={{ color: seg.color }}
                >
                  {seg.text}
                </span>
              ))}
            </div>
          ) : settings.overlayLayout === 'compact' ? (
            <div className={`flex flex-col gap-0.5 leading-tight min-w-[165px] ${fontClass}`}>
              <div className="flex items-center justify-between gap-3">
                <span style={{ color: theme.labelColor }}>CPU</span>
                <span className="font-bold whitespace-nowrap" style={{ color: cpuColor }}>
                  {cpuTempMissing ? '—' : formatTemperature(snapshot.cpuPackageTempC, settings.tempUnit)} {snapshot.cpuLoadPct}%
                </span>
              </div>
              {primaryGpu && (
                <div className="flex items-center justify-between gap-3">
                  <span style={{ color: theme.labelColor }}>GPU</span>
                  <span className="font-bold whitespace-nowrap" style={{ color: gpuColor }}>
                    {gpuTempMissing ? '—' : formatTemperature(primaryGpu.tempC, settings.tempUnit)} {primaryGpu.loadPct}%
                  </span>
                </div>
              )}
              {items.totalPower && (
                <div className="flex items-center justify-between gap-3">
                  <span style={{ color: theme.labelColor }}>PWR</span>
                  <span className="font-bold text-amber-300">{totalSystemPowerW !== null ? `${totalSystemPowerW}W` : '—'}</span>
                </div>
              )}
              {items.netPing && netPingMs !== null && (
                <div className="flex items-center justify-between gap-3">
                  <span style={{ color: theme.labelColor }}>PING</span>
                  <span className="font-bold text-sky-300">{netPingMs}ms</span>
                </div>
              )}
              {snapshot.fps !== null && items.fps && (
                <div className="flex items-center justify-between gap-3">
                  <span style={{ color: theme.labelColor }}>FPS</span>
                  <span className="font-bold text-emerald-300">
                    {snapshot.fps}
                    {items.fpsLow01 && fpsLow01 !== null ? ` / ${fpsLow01}` : ''}
                  </span>
                </div>
              )}
            </div>
          ) : settings.overlayLayout === 'bar' ? (
            <div className={`flex flex-wrap items-center gap-x-2.5 gap-y-1 ${fontClass}`}>
              {barSegments.map((seg, i) => (
                <Fragment key={seg.id}>
                  {i > 0 && <span className="text-white/25" aria-hidden="true">|</span>}
                  <span className={seg.bold ? 'font-bold whitespace-nowrap' : 'font-semibold whitespace-nowrap'} style={{ color: seg.color }}>
                    {seg.text}
                  </span>
                </Fragment>
              ))}
            </div>
          ) : (
            <div className={`space-y-1 leading-snug min-w-[260px] ${fontClass}`}>
              {settings.overlayLayout === 'graph' && sparkPath && !cpuTempMissing && (
                <div className="pb-1.5 border-b border-white/10">
                  <div className="flex items-center justify-between text-[10px] mb-1" style={{ color: theme.labelColor }}>
                    <span>CPU Temp Trend</span>
                    <span style={{ color: cpuColor }}>{formatTemperature(snapshot.cpuPackageTempC, settings.tempUnit)}</span>
                  </div>
                  <svg viewBox="0 0 180 34" className="w-full h-7 block" aria-hidden="true">
                    <polyline points={sparkPath} fill="none" stroke={cpuColor} strokeWidth="2" strokeLinejoin="round" />
                  </svg>
                </div>
              )}
              {gridSections.map((sec) => (
                <div key={sec.heading} className="flex items-start justify-between gap-3">
                  <span className="font-semibold shrink-0" style={{ color: theme.labelColor }}>{sec.heading}</span>
                  <span className="font-bold text-right" style={{ color: sec.color }}>
                    {sec.rows.map(([k, v]) => `${k} ${v}`).join(' · ')}
                  </span>
                </div>
              ))}
              {items.frameGraph && ftPath && (
                <div className="pt-1 border-t border-white/10">
                  <svg viewBox="0 0 180 30" className="w-full h-6 block" aria-hidden="true">
                    <polyline points={ftPath} fill="none" stroke="#34D399" strokeWidth="1.8" strokeLinejoin="round" />
                  </svg>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Themes + Grouped Reviewer Metric Chips */}
      <div className="bg-white rounded-xl border border-[#DCE3EC] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold tracking-[0.04em] text-[#5B6B7F]">HUD Theme Presets</h3>
          <div className="flex flex-wrap items-center gap-1.5">
            {THEME_LIST.map((id) => {
              const t = OVERLAY_THEMES[id];
              const active = settings.overlayTheme === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onUpdateSettings({ overlayTheme: id })}
                  className={`px-3 py-1.5 rounded-lg text-[11.5px] font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                    active ? 'bg-[#0E1D30] text-white border-[#0E1D30]' : 'bg-[#F8FAFC] text-[#475569] border-[#D4DCE6] hover:bg-[#EEF2F6]'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="border-t border-[#EEF2F6] pt-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold tracking-[0.04em] text-[#5B6B7F]">
              Overclock &amp; Reviewer Presets ({activeCount}/{ALL_KEYS.length} active)
            </h3>
            <div className="flex flex-wrap items-center gap-2 text-[11.5px] font-semibold">
              <button type="button" onClick={() => applyPresetItems('minimal', 'Minimal')} className="text-[#1652A8] hover:underline cursor-pointer whitespace-nowrap">
                Minimal
              </button>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <button type="button" onClick={() => applyPresetItems('esports', 'Esports FPS')} className="text-[#1652A8] hover:underline cursor-pointer whitespace-nowrap">
                Esports FPS
              </button>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <button type="button" onClick={() => applyPresetItems('reviewer', 'HW Reviewer')} className="text-[#1652A8] hover:underline cursor-pointer whitespace-nowrap">
                HW Reviewer
              </button>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <button type="button" onClick={() => applyPresetItems('overclocker', 'Overclocker')} className="text-[#1652A8] hover:underline cursor-pointer whitespace-nowrap">
                Overclocker
              </button>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <button type="button" onClick={() => applyPresetItems('thermals', 'Thermals & Power')} className="text-[#1652A8] hover:underline cursor-pointer whitespace-nowrap">
                Thermals
              </button>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <button type="button" onClick={() => applyPresetItems('ultra', 'Ultra Full Telemetry')} className="text-[#B45309] hover:underline cursor-pointer whitespace-nowrap">
                Ultra (All 36)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5" role="group" aria-label="Toggle overlay metrics">
            {ITEM_GROUPS.map((group) => (
              <div key={group.title} className="space-y-1.5">
                <div className="text-[11px] font-bold text-[#64748B] tracking-[0.03em]">{group.title}</div>
                <div className="flex flex-wrap gap-1.5">
                  {group.items.map((meta) => {
                    const active = Boolean(items[meta.key]);
                    return (
                      <button
                        key={meta.key}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleItem(meta.key)}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                          active ? 'bg-[#0E1D30] text-white border-[#0E1D30]' : 'bg-[#F8FAFC] text-[#475569] border-[#D4DCE6] hover:bg-[#EEF2F6]'
                        }`}
                      >
                        {active ? <X className="w-2.5 h-2.5 opacity-80" aria-hidden="true" /> : <Plus className="w-2.5 h-2.5" aria-hidden="true" />}
                        <span>{meta.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Style & Second-Screen Companion Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-[#DCE3EC] p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-[#0E1D30]">Click-Through Lock</div>
              <div className="text-[11px] text-slate-500">Passes mouse clicks straight through to your game</div>
            </div>
            <button
              type="button"
              onClick={() => onUpdateSettings({ overlayClickThrough: !settings.overlayClickThrough })}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                settings.overlayClickThrough
                  ? 'bg-amber-100 text-amber-900 border border-amber-300'
                  : 'bg-[#F0F4F8] text-[#0E1D30] border border-[#DCE3EC]'
              }`}
            >
              {settings.overlayClickThrough ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              {settings.overlayClickThrough ? 'Locked' : 'Unlocked'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11.5px]">
                <label htmlFor="overlay-opacity" className="font-semibold text-[#0E1D30]">Opacity</label>
                <span className="font-mono tabular-nums text-slate-600">{settings.overlayOpacity}%</span>
              </div>
              <input
                id="overlay-opacity"
                type="range"
                min={15}
                max={100}
                value={settings.overlayOpacity}
                onChange={(e) => onUpdateSettings({ overlayOpacity: Number(e.target.value) })}
                className="w-full core-slider"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11.5px]">
                <label htmlFor="overlay-radius" className="font-semibold text-[#0E1D30]">Corners</label>
                <span className="font-mono tabular-nums text-slate-600">{settings.overlayRadius}px</span>
              </div>
              <input
                id="overlay-radius"
                type="range"
                min={0}
                max={20}
                value={settings.overlayRadius}
                onChange={(e) => onUpdateSettings({ overlayRadius: Number(e.target.value) })}
                className="w-full core-slider"
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-xs pt-1">
            <span className="text-slate-600 flex items-center gap-1.5">
              <Move className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              Position
            </span>
            <button
              type="button"
              onClick={() => onUpdateSettings({ overlayX: 28, overlayY: 28 })}
              className="text-xs font-semibold text-[#1652A8] hover:underline cursor-pointer"
            >
              Reset coordinates
            </button>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#DCE3EC] p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-[#0E1D30]">Dynamic Auto-Color</div>
              <div className="text-[11px] text-slate-500">Shifts green, blue, amber, red by temp</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.overlayAutoColor}
              aria-label="Toggle dynamic auto-color shifting"
              onClick={() => onUpdateSettings({ overlayAutoColor: !settings.overlayAutoColor })}
              className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
                settings.overlayAutoColor ? 'bg-[#0E1D30]' : 'bg-slate-300'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                  settings.overlayAutoColor ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className={settings.overlayAutoColor ? 'opacity-50 pointer-events-none' : ''}>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-[#0E1D30]">Custom Text Color</span>
              <label className="inline-flex items-center gap-1.5 text-[11px] font-mono text-slate-600 cursor-pointer">
                <span>{settings.overlayTextColor.toUpperCase()}</span>
                <input
                  type="color"
                  aria-label="Pick custom overlay text color"
                  value={settings.overlayTextColor}
                  onChange={(e) => onUpdateSettings({ overlayTextColor: e.target.value })}
                  className="w-5 h-5 rounded cursor-pointer border border-slate-300 bg-white p-0"
                />
              </label>
            </div>
            <div className="flex items-center gap-2">
              {COLOR_SWATCHES.map((swatch) => (
                <button
                  key={swatch.hex}
                  type="button"
                  title={swatch.name}
                  aria-label={`Select ${swatch.name} overlay color`}
                  onClick={() => onUpdateSettings({ overlayTextColor: swatch.hex, overlayAutoColor: false })}
                  style={{ backgroundColor: swatch.hex }}
                  className={`w-6 h-6 rounded-full border cursor-pointer transition-transform hover:scale-110 ${
                    settings.overlayTextColor.toLowerCase() === swatch.hex.toLowerCase()
                      ? 'border-[#0E1D30] ring-2 ring-[#1652A8]/30'
                      : 'border-slate-300'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-[#EEF2F6] space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#0E1D30] flex items-center gap-1.5">
                  <Smartphone className="w-3.5 h-3.5 text-[#1652A8] shrink-0" aria-hidden="true" />
                  Second-Screen / Phone HUD
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  {isNative
                    ? phoneHud?.running && phoneHud.url
                      ? `Live on local Wi-Fi: ${phoneHud.url}`
                      : 'Start a local server to view live stats on your phone'
                    : settings.companionHudEnabled
                      ? 'Demo preview only — use desktop app for real LAN HUD'
                      : 'Zero game-window contact on phone or tablet'}
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={isNative ? Boolean(phoneHud?.running) : settings.companionHudEnabled}
                aria-label="Toggle companion phone HUD"
                onClick={() => {
                  if (isNative) {
                    if (phoneHud?.running) {
                      void stopPhoneHud().then((st) => {
                        setPhoneHud(st);
                        onUpdateSettings({ companionHudEnabled: false });
                        onNotice('Phone HUD server stopped.');
                      });
                    } else {
                      void startPhoneHud()
                        .then((st) => {
                          if (st) {
                            setPhoneHud(st);
                            onUpdateSettings({ companionHudEnabled: true });
                            onNotice(`Phone HUD live at ${st.url}`);
                          }
                        })
                        .catch((err) => onNotice(err instanceof Error ? err.message : 'Could not start Phone HUD server.'));
                    }
                  } else {
                    onUpdateSettings({ companionHudEnabled: !settings.companionHudEnabled });
                  }
                }}
                className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
                  (isNative ? phoneHud?.running : settings.companionHudEnabled) ? 'bg-[#1652A8]' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                    (isNative ? phoneHud?.running : settings.companionHudEnabled) ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {isNative && phoneHud?.running && phoneHud.url && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#C9DDF8] bg-[#F0F6FE] px-2.5 py-2 text-[11px]">
                <span className="font-mono font-semibold text-[#0B3F7A] break-all flex-1">{phoneHud.url}</span>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(phoneHud.url).catch(() => {});
                    setCopiedUrl(true);
                    window.setTimeout(() => setCopiedUrl(false), 1600);
                    onNotice('Copied Phone HUD link!');
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white border border-[#D4DCE6] text-[#0E1D30] font-semibold cursor-pointer"
                >
                  {copiedUrl ? <Check className="w-3 h-3 text-[#1F7A4C]" /> : <Copy className="w-3 h-3" />}
                  {copiedUrl ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={() => void openExternalUrl(phoneHud.url)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#1652A8] text-white font-semibold cursor-pointer"
                >
                  <ExternalLink className="w-3 h-3" />
                  Open
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <SkinStudioPanel
        activeSkin={activeSkin}
        currentLayout={settings.overlayLayout}
        currentOpacityPct={settings.overlayOpacity}
        currentRadius={settings.overlayRadius}
        onApplySkin={handleApplySkin}
        onNotice={onNotice}
      />
    </div>
  );
}
