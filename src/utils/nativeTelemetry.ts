import type { DiskReading, HardwareSnapshot, PlatformTarget, ProcessReading, SystemSpecInfo } from '../types';
import { createStatTracker, updateStatTracker } from './telemetry';

export interface NativeCoreReading {
  id: string;
  label: string;
  loadPct: number;
  clockGhz: number;
  tempC: number | null;
}

export interface NativeGpuReading {
  id: string;
  name: string;
  isDiscrete: boolean;
  tempC: number | null;
  loadPct: number | null;
  clockMhz: number | null;
  memClockMhz?: number | null;
  fanPct?: number | null;
  powerW: number | null;
  powerLimitW?: number | null;
  vramUsedGb: number | null;
  vramTotalGb: number | null;
}

export interface NativeTelemetryPayload {
  isDesktop: boolean;
  platform: PlatformTarget;
  osLabel: string;
  cpuName: string;
  cpuShortName: string;
  cpuVendor: 'Intel' | 'AMD' | 'Apple';
  cpuClockGhz: number;
  cpuBaseGhz?: number;
  cpuLoadPct: number;
  cpuPackageTempC: number | null;
  cpuPowerW: number | null;
  storageTempC: number | null;
  fanRpm: number | null;
  isUnifiedMemory: boolean;
  cores: NativeCoreReading[];
  gpus: NativeGpuReading[];
  memUsedGb: number;
  memTotalGb: number;
  memLoadPct: number;
  battery: {
    present: boolean;
    percent: number;
    charging: boolean;
    dischargeW: number;
  };
  netRxKbps?: number;
  netTxKbps?: number;
  diskReadMbs?: number;
  diskWriteMbs?: number;
  disks?: DiskReading[];
  processCount?: number;
  topProcesses?: ProcessReading[];
  uptimeSeconds?: number;
  timestamp: number;
  sourceMeta?: MetricSourceMeta;
}

export interface PhoneHudStatus {
  running: boolean;
  url: string;
  port: number;
  lanIp: string;
}

export interface SensorToolEntry {
  id: string;
  name: string;
  component: string;
  license: string;
  status: 'active' | 'installed' | 'missing';
  detail: string;
  detectedPath: string | null;
  downloadUrl: string;
  oneLineCmd: string;
  steps: string[];
  unlocksTemps: boolean;
}

export interface MetricSourceMeta {
  cpuClockSource: string;
  cpuClockPrecision: string;
  cpuTempSource: string;
  cpuTempPrecision: string;
  cpuPowerSource: string;
  cpuPowerPrecision: string;
  gpuSource: string;
  gpuPrecision: string;
  diskIoSource: string;
  diskIoPrecision: string;
  fanSource: string;
  fanPrecision: string;
}

export interface PciGpuDevice {
  vendorId: string;
  vendorName: string;
  name: string;
  primaryBackend: string;
  fallbackBackend: string;
  runtimeLibLoaded: boolean;
}

export interface CollectorChainStatus {
  subsystem: string;
  activeSource: string;
  precision: string;
  chain: string[];
  detail: string;
}

export interface CapabilityProfile {
  os: string;
  arch: string;
  virtualization: string;
  elevation: string;
  cpuVendorId: string;
  cpuVendorLabel: string;
  gpuDevices: PciGpuDevice[];
  nvmlRuntimeLoaded: boolean;
  adlRuntimeLoaded: boolean;
  igclRuntimeLoaded: boolean;
  raplAvailable: boolean;
  hwmonAvailable: boolean;
  pawnioPresent: boolean;
  lhmBridgeReady: boolean;
  collectorChains: CollectorChainStatus[];
  probeDurationMs: number;
}

export interface HardwareSensorHubReport {
  platform: string;
  cpuVendor: string;
  detectedStack: string;
  gpuVendors: string[];
  deepSourceActive: string | null;
  lhmBridgeActive: boolean;
  pawnioInstalled: boolean;
  localPawnioSetupFound?: boolean;
  tools: SensorToolEntry[];
}

type TauriInvoke = <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;

function getTauriInvoke(): TauriInvoke | null {
  const demoOnly =
    typeof import.meta !== 'undefined' &&
    (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_DEMO_ONLY === 'true';
  if (demoOnly) return null;
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    __TAURI__?: { core?: { invoke?: TauriInvoke } };
    __TAURI_INTERNALS__?: { invoke?: TauriInvoke };
  };
  return win.__TAURI__?.core?.invoke ?? win.__TAURI_INTERNALS__?.invoke ?? null;
}

export function isNativeTauriDesktop(): boolean {
  return getTauriInvoke() !== null;
}

export async function fetchNativeTelemetry(): Promise<NativeTelemetryPayload | null> {
  const invoke = getTauriInvoke();
  if (!invoke) return null;
  return invoke<NativeTelemetryPayload>('get_native_telemetry');
}

export async function fetchNativeSpecs(): Promise<SystemSpecInfo | null> {
  const invoke = getTauriInvoke();
  if (!invoke) return null;
  return invoke<SystemSpecInfo>('get_native_specs');
}

export async function fetchHardwareSensorHub(): Promise<HardwareSensorHubReport | null> {
  const invoke = getTauriInvoke();
  if (!invoke) return null;
  try {
    return await invoke<HardwareSensorHubReport>('get_hardware_sensor_hub');
  } catch {
    return null;
  }
}

export async function fetchCapabilityProfile(): Promise<CapabilityProfile | null> {
  const invoke = getTauriInvoke();
  if (!invoke) return null;
  try {
    return await invoke<CapabilityProfile>('get_capability_profile');
  } catch {
    return null;
  }
}

export async function launchSensorHelper(): Promise<{ ok: boolean; message: string }> {
  const invoke = getTauriInvoke();
  if (!invoke) return { ok: false, message: 'Available in the StatDeck desktop app.' };
  try {
    const message = await invoke<string>('launch_sensor_helper');
    return { ok: true, message };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : String(err) };
  }
}

export const PAWNIO_RELEASES_URL = 'https://github.com/namazso/PawnIO.Setup/releases/latest';

export async function launchPawnioInstaller(): Promise<{ ok: boolean; openedBrowser: boolean; message: string }> {
  const invoke = getTauriInvoke();
  if (!invoke) {
    await openExternalUrl(PAWNIO_RELEASES_URL);
    return { ok: true, openedBrowser: true, message: 'Opened PawnIO official releases page.' };
  }
  try {
    const message = await invoke<string>('launch_pawnio_installer');
    return { ok: true, openedBrowser: false, message };
  } catch (err) {
    const txt = err instanceof Error ? err.message : String(err);
    await openExternalUrl(PAWNIO_RELEASES_URL);
    return {
      ok: true,
      openedBrowser: true,
      message: txt === 'NO_LOCAL_SETUP'
        ? 'Opened PawnIO official releases page. Download & run PawnIO_setup.exe, then click Re-check.'
        : 'Opened PawnIO official releases page.',
    };
  }
}

export async function openExternalUrl(url: string): Promise<boolean> {
  const trimmed = url.trim();
  if (!(trimmed.startsWith('https://') || trimmed.startsWith('http://'))) return false;
  const invoke = getTauriInvoke();
  if (invoke) {
    try {
      await invoke<void>('open_external_url', { url: trimmed });
      return true;
    } catch {
      return false;
    }
  }
  if (typeof window !== 'undefined') {
    window.open(trimmed, '_blank', 'noopener,noreferrer');
    return true;
  }
  return false;
}

export async function startPhoneHud(): Promise<PhoneHudStatus | null> {
  const invoke = getTauriInvoke();
  if (!invoke) return null;
  return invoke<PhoneHudStatus>('start_phone_hud');
}

export async function stopPhoneHud(): Promise<PhoneHudStatus | null> {
  const invoke = getTauriInvoke();
  if (!invoke) return null;
  return invoke<PhoneHudStatus>('stop_phone_hud');
}

export async function getPhoneHudStatus(): Promise<PhoneHudStatus | null> {
  const invoke = getTauriInvoke();
  if (!invoke) return null;
  try {
    return await invoke<PhoneHudStatus>('get_phone_hud_status');
  } catch {
    return null;
  }
}

export async function openOverlayWindow(settingsJson?: string): Promise<boolean> {
  const invoke = getTauriInvoke();
  if (!invoke) return false;
  return invoke<boolean>('open_overlay_window', { settingsJson: settingsJson ?? null });
}

export async function closeOverlayWindow(): Promise<boolean> {
  const invoke = getTauriInvoke();
  if (!invoke) return false;
  try {
    return await invoke<boolean>('close_overlay_window');
  } catch {
    return false;
  }
}

export async function isOverlayWindowOpen(): Promise<boolean> {
  const invoke = getTauriInvoke();
  if (!invoke) return false;
  try {
    return await invoke<boolean>('is_overlay_open');
  } catch {
    return false;
  }
}

export async function setOverlayClickThrough(enabled: boolean): Promise<boolean> {
  const invoke = getTauriInvoke();
  if (!invoke) return false;
  try {
    await invoke<void>('set_overlay_click_through', { enabled });
    return true;
  } catch {
    return false;
  }
}

export async function syncOverlayState(settingsJson: string): Promise<void> {
  const invoke = getTauriInvoke();
  if (!invoke) return;
  try {
    await invoke<void>('sync_overlay_state', { settingsJson });
  } catch {
    // Ignore sync errors if overlay is not active
  }
}

export async function getOverlayState(): Promise<string | null> {
  const invoke = getTauriInvoke();
  if (!invoke) return null;
  try {
    return await invoke<string | null>('get_overlay_state');
  } catch {
    return null;
  }
}

export async function windowMinimize(): Promise<void> {
  const invoke = getTauriInvoke();
  if (!invoke) return;
  await invoke<void>('window_minimize').catch(() => {});
}

export async function windowToggleMaximize(): Promise<boolean> {
  const invoke = getTauriInvoke();
  if (!invoke) return false;
  try {
    return await invoke<boolean>('window_toggle_maximize');
  } catch {
    return false;
  }
}

export async function windowIsMaximized(): Promise<boolean> {
  const invoke = getTauriInvoke();
  if (!invoke) return false;
  try {
    return await invoke<boolean>('window_is_maximized');
  } catch {
    return false;
  }
}

export async function windowClose(): Promise<void> {
  const invoke = getTauriInvoke();
  if (!invoke) return;
  await invoke<void>('window_close').catch(() => {});
}

export async function setNativeAlwaysOnTop(enabled: boolean): Promise<boolean> {
  const invoke = getTauriInvoke();
  if (!invoke) return false;
  try {
    await invoke<void>('set_always_on_top', { enabled });
    return true;
  } catch {
    return false;
  }
}

export async function fetchNativeInstallInfo(): Promise<import('./installerState').NativeInstallInfo | null> {
  const invoke = getTauriInvoke();
  if (!invoke) return null;
  try {
    return await invoke<import('./installerState').NativeInstallInfo>('get_install_info');
  } catch {
    return null;
  }
}

export function formatUptime(seconds?: number): string {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return '—';
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

export function formatNetRate(kbps?: number): string {
  if (kbps === undefined || !Number.isFinite(kbps) || kbps < 0) return '0 KB/s';
  if (kbps >= 1024) return `${(kbps / 1024).toFixed(2)} MB/s`;
  return `${Math.round(kbps)} KB/s`;
}

export function nativePayloadToSnapshot(
  payload: NativeTelemetryPayload,
  prev?: HardwareSnapshot,
): HardwareSnapshot {
  const prevIsNative = prev?.isNative === true;
  const pkgTemp = payload.cpuPackageTempC ?? 0;
  const pkgStats =
    prevIsNative && prev && payload.cpuPackageTempC !== null
      ? updateStatTracker(prev.cpuPackageTempStats, pkgTemp)
      : createStatTracker(pkgTemp);

  const rawCores = Array.isArray(payload.cores) ? payload.cores : [];
  const rawGpus = Array.isArray(payload.gpus) ? payload.gpus : [];
  const rawBattery = payload.battery ?? { present: false, percent: 100, charging: true, dischargeW: 0 };

  const cores = rawCores.map((c) => {
    const t = c.tempC ?? payload.cpuPackageTempC ?? 0;
    const prevCore = prevIsNative ? prev?.cores.find((pc) => pc.id === c.id) : undefined;
    return {
      id: c.id,
      label: c.label,
      kind: 'C' as const,
      tempC: t,
      clockGhz: c.clockGhz,
      loadPct: c.loadPct,
      tempStats: prevCore ? updateStatTracker(prevCore.tempStats, t) : createStatTracker(t),
    };
  });

  const gpus = rawGpus.map((g) => {
    const t = g.tempC ?? 0;
    const prevGpu = prevIsNative ? prev?.gpus.find((pg) => pg.id === g.id) : undefined;
    return {
      id: g.id,
      name: g.name,
      isDiscrete: g.isDiscrete,
      tempC: t,
      loadPct: g.loadPct ?? 0,
      clockMhz: g.clockMhz ?? 0,
      memClockMhz: g.memClockMhz ?? undefined,
      fanPct: g.fanPct ?? undefined,
      powerW: Math.round(g.powerW ?? 0),
      powerLimitW: g.powerLimitW ?? undefined,
      vramUsedGb: g.vramUsedGb ?? 0,
      vramTotalGb: g.vramTotalGb ?? 0,
      tempStats: prevGpu ? updateStatTracker(prevGpu.tempStats, t) : createStatTracker(t),
    };
  });

  return {
    presetId: 'i7-13700k',
    platform: payload.platform,
    osLabel: payload.osLabel,
    cpuName: payload.cpuName,
    cpuShortName: payload.cpuShortName,
    cpuVendor: payload.cpuVendor,
    cpuClockGhz: payload.cpuClockGhz,
    cpuPackageTempC: pkgTemp,
    cpuPackageTempStats: pkgStats,
    cpuPowerW: payload.cpuPowerW !== null ? Math.round(payload.cpuPowerW) : 0,
    cpuTdpW: 0,
    tjMaxC: 100,
    cpuLoadPct: payload.cpuLoadPct,
    storageTempC: payload.storageTempC ?? 0,
    fanRpm: payload.fanRpm ?? 0,
    hasPerCoreTemps: rawCores.some((c) => c.tempC !== null),
    isUnifiedMemory: payload.isUnifiedMemory,
    cores,
    gpus,
    memory: {
      usedGb: payload.memUsedGb,
      totalGb: payload.memTotalGb,
      loadPct: payload.memLoadPct,
    },
    battery: {
      present: rawBattery.present,
      percent: rawBattery.percent,
      charging: rawBattery.charging,
      dischargeW: rawBattery.dischargeW,
      remainingMinutes: 0,
    },
    fps: null,
    fpsLow1: null,
    frameTimeMs: null,
    fpsAppName: null,
    isNative: true,
    cpuTempAvailable: payload.cpuPackageTempC !== null,
    cpuPowerAvailable: payload.cpuPowerW !== null,
    gpuTempAvailable: rawGpus.some((g) => g.tempC !== null),
    storageTempAvailable: payload.storageTempC !== null,
    fanRpmAvailable: payload.fanRpm !== null,
    netRxKbps: payload.netRxKbps,
    netTxKbps: payload.netTxKbps,
    diskReadMbs: payload.diskReadMbs,
    diskWriteMbs: payload.diskWriteMbs,
    disks: payload.disks,
    processCount: payload.processCount,
    topProcesses: payload.topProcesses,
    uptimeSeconds: payload.uptimeSeconds,
    timestamp: payload.timestamp,
  };
}
