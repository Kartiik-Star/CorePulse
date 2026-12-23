import type {
  AppSettings,
  BatteryReading,
  CoreReading,
  GpuDisplayMode,
  GpuReading,
  HardwarePresetId,
  HardwareSnapshot,
  OverlayItemKey,
  PlatformTarget,
  StatTracker,
  SystemSpecInfo,
  TemperatureUnit,
  WorkloadMode,
} from '../types';
import { FAN_CURVE_PRESETS, interpolateFanPwm } from './benchmark';
import { DEFAULT_CHRISTMAS_CONFIG, sanitizeChristmasConfig } from './seasonalTheme';

export const DEFAULT_OVERLAY_ITEMS: Record<OverlayItemKey, boolean> = {
  cpuTemp: true,
  cpuTjDelta: false,
  cpuUsage: true,
  cpuClock: false,
  cpuEffectiveClock: false,
  cpuPower: false,
  cpuVoltage: false,
  cpuThrottle: false,
  gpuTemp: true,
  gpuHotspot: false,
  gpuMemTemp: false,
  gpuUsage: true,
  gpuClock: false,
  gpuMemClock: false,
  gpuPower: false,
  gpuVoltage: false,
  gpuVram: false,
  ram: true,
  ramSpeed: false,
  ramLatency: false,
  pcieLink: false,
  vrmTemp: false,
  storageTemp: false,
  diskIo: false,
  netPing: false,
  renderApi: false,
  totalPower: false,
  fanRpm: false,
  bottleneck: false,
  battery: true,
  fps: true,
  fpsLow1: true,
  fpsLow01: false,
  frameTime: false,
  frameTimeMax: false,
  frameGraph: false,
};

export const DEFAULT_SETTINGS: AppSettings = {
  tempUnit: 'C',
  pollingMs: 1000,
  gpuDisplayMode: 'auto',
  uiMode: 'pro',
  safeMode: true,
  accentTheme: 'blue',
  cardDensity: 'comfortable',
  overlayLayout: 'stacked',
  overlayTheme: 'obsidian',
  overlayFontSize: 'standard',
  overlayRadius: 10,
  overlayAlwaysOnTop: true,
  overlayClickThrough: false,
  overlayOpacity: 86,
  overlayAutoColor: true,
  overlayTextColor: '#E2E8F0',
  overlayX: 28,
  overlayY: 28,
  overlayItems: { ...DEFAULT_OVERLAY_ITEMS },
  osdEngine: 'builtin-safe',
  rtssDetectedSim: false,
  companionHudEnabled: false,
  alertTempC: 85,
  startWithWindows: false,
  minimizeToTray: true,
  showFpsInOverlay: true,
  simulateNonAdmin: false,
  gpuPowerLimitPct: 100,
  gpuCoreOffsetMhz: 0,
  gpuMemOffsetMhz: 0,
  gpuUndervoltMv: 0,
  fanCurve: FAN_CURVE_PRESETS.balanced,
  presetId: 'i7-13700k',
  workload: 'productivity',
  christmas: { ...DEFAULT_CHRISTMAS_CONFIG },
};

export const SETTINGS_STORAGE_KEY = 'corepulse.settings.v2';

export const COLOR_SWATCHES = [
  { name: 'Ice White', hex: '#F1F5F9' },
  { name: 'Emerald', hex: '#34D399' },
  { name: 'Sky Cyan', hex: '#38BDF8' },
  { name: 'Amber', hex: '#FBBF24' },
  { name: 'Coral', hex: '#FB7185' },
  { name: 'Soft Mint', hex: '#A7F3D0' },
];

export interface HardwarePreset {
  id: HardwarePresetId;
  platform: PlatformTarget;
  osLabel: string;
  label: string;
  shortLabel: string;
  formFactor: string;
  cpuName: string;
  cpuShortName: string;
  cpuVendor: 'Intel' | 'AMD' | 'Apple';
  baseClockGhz: number;
  boostClockGhz: number;
  tdpW: number;
  tjMaxC: number;
  hasPerCoreTemps: boolean;
  isUnifiedMemory: boolean;
  storageBaseTempC: number;
  coreDefs: Array<{ id: string; label: string; kind: 'P' | 'E' | 'C' | 'PKG'; baseTemp: number; tempOffset: number }>;
  gpuDefs: Array<{
    id: string;
    name: string;
    isDiscrete: boolean;
    baseTemp: number;
    baseClockMhz: number;
    boostClockMhz: number;
    tdpW: number;
    vramTotalGb: number;
  }>;
  ramTotalGb: number;
  batteryPresent: boolean;
  batteryCycleCount?: number;
  batteryHealthPct?: number;
  driverBackendLabel: string;
  specs: Omit<SystemSpecInfo, 'driverBackend' | 'elevationStatus' | 'antiCheatMode'>;
}

export const HARDWARE_PRESETS: Record<HardwarePresetId, HardwarePreset> = {
  'i7-13700k': {
    id: 'i7-13700k',
    platform: 'windows',
    osLabel: 'Windows 11',
    label: 'Windows 11 · Intel i7-13700K Desktop',
    shortLabel: 'Win 11 · i7-13700K',
    formFactor: 'Windows 11 · ATX Desktop',
    cpuName: 'Intel Core i7-13700K',
    cpuShortName: 'i7-13700K',
    cpuVendor: 'Intel',
    baseClockGhz: 3.4,
    boostClockGhz: 5.3,
    tdpW: 125,
    tjMaxC: 100,
    hasPerCoreTemps: true,
    isUnifiedMemory: false,
    storageBaseTempC: 39,
    coreDefs: [
      { id: 'c0', label: 'CORE #0 (P)', kind: 'P', baseTemp: 42, tempOffset: 0 },
      { id: 'c1', label: 'CORE #1 (P)', kind: 'P', baseTemp: 45, tempOffset: 3 },
      { id: 'c2', label: 'CORE #2 (P)', kind: 'P', baseTemp: 53, tempOffset: 11 },
      { id: 'c3', label: 'CORE #3 (P)', kind: 'P', baseTemp: 49, tempOffset: 7 },
      { id: 'c4', label: 'CORE #4 (P)', kind: 'P', baseTemp: 47, tempOffset: 5 },
      { id: 'c5', label: 'CORE #5 (P)', kind: 'P', baseTemp: 51, tempOffset: 9 },
      { id: 'c6', label: 'CORE #6 (P)', kind: 'P', baseTemp: 44, tempOffset: 2 },
      { id: 'c7', label: 'CORE #7 (P)', kind: 'P', baseTemp: 46, tempOffset: 4 },
      { id: 'c8', label: 'CORE #8 (E)', kind: 'E', baseTemp: 38, tempOffset: -4 },
      { id: 'c9', label: 'CORE #9 (E)', kind: 'E', baseTemp: 37, tempOffset: -5 },
      { id: 'c10', label: 'CORE #10 (E)', kind: 'E', baseTemp: 39, tempOffset: -3 },
      { id: 'c11', label: 'CORE #11 (E)', kind: 'E', baseTemp: 36, tempOffset: -6 },
      { id: 'c12', label: 'CORE #12 (E)', kind: 'E', baseTemp: 38, tempOffset: -4 },
      { id: 'c13', label: 'CORE #13 (E)', kind: 'E', baseTemp: 40, tempOffset: -2 },
      { id: 'c14', label: 'CORE #14 (E)', kind: 'E', baseTemp: 37, tempOffset: -5 },
      { id: 'c15', label: 'CORE #15 (E)', kind: 'E', baseTemp: 36, tempOffset: -6 },
    ],
    gpuDefs: [
      {
        id: 'gpu-d',
        name: 'NVIDIA GeForce RTX 4070 Ti',
        isDiscrete: true,
        baseTemp: 46,
        baseClockMhz: 960,
        boostClockMhz: 2670,
        tdpW: 285,
        vramTotalGb: 12,
      },
      {
        id: 'gpu-i',
        name: 'Intel UHD Graphics 770',
        isDiscrete: false,
        baseTemp: 37,
        baseClockMhz: 300,
        boostClockMhz: 1600,
        tdpW: 18,
        vramTotalGb: 2,
      },
    ],
    ramTotalGb: 32,
    batteryPresent: false,
    driverBackendLabel: 'NVML + PDH + WMI + LibreHardwareMonitor (Read-Only)',
    specs: {
      osName: 'Windows 11 Pro 24H2',
      osBuild: '26100.2894 (64-bit)',
      architecture: 'x64 (Raptor Lake)',
      platform: 'windows',
      cpuName: '13th Gen Intel Core i7-13700K',
      cpuTopology: '16 Cores (8P + 8E) / 24 Threads',
      cpuSocket: 'LGA 1700',
      cpuStepping: 'B0 (Family 6, Model 183)',
      cpuCache: 'L1 1.4 MB · L2 24 MB · L3 30 MB',
      cpuTdp: '125 W Base / 253 W Turbo',
      cpuTjMax: '100 °C (Direct MSR)',
      ramConfig: '32 GB (2×16 GB) DDR5-6000 Dual Channel',
      ramTimings: 'CL30-36-36-76 · 1.35 V · XMP 3.0',
      motherboard: 'ASUS ROG Strix Z790-E Gaming WiFi',
      biosVersion: 'AMI 2703 · 10/14/2025',
      securityFlags: 'UEFI · Secure Boot ON · TPM 2.0 · Resizable BAR ON',
      gpuSummary: 'RTX 4070 Ti 12 GB + Intel UHD 770',
      gpuLink: 'PCIe 4.0 ×16 · Driver 572.42 WHQL',
      displaySummary: '2560×1440 @ 240 Hz · HDR10 · G-SYNC Compatible',
      storageSummary: 'Samsung 990 Pro 2 TB NVMe (PCIe 4.0 ×4)',
      storageHealth: '99% Health · 18.4 TB Written · SMART OK',
      networkSummary: 'Intel I226-V 2.5 GbE · Wi-Fi 6E AX211',
      audioSummary: 'Realtek ALC4080 HD Audio · USB DAC Ready',
      powerProfile: 'AC Mains · Balanced High Perf',
      batteryHealth: 'Desktop System (No Battery)',
    },
  },
  'ryzen-7800x3d': {
    id: 'ryzen-7800x3d',
    platform: 'windows',
    osLabel: 'Windows 11',
    label: 'Windows 11 · AMD Ryzen 7 7800X3D Gaming Rig',
    shortLabel: 'Win 11 · 7800X3D',
    formFactor: 'Windows 11 · Gaming Rig',
    cpuName: 'AMD Ryzen 7 7800X3D',
    cpuShortName: '7800X3D',
    cpuVendor: 'AMD',
    baseClockGhz: 4.2,
    boostClockGhz: 5.05,
    tdpW: 120,
    tjMaxC: 89,
    hasPerCoreTemps: true,
    isUnifiedMemory: false,
    storageBaseTempC: 42,
    coreDefs: [
      { id: 'ccd0-c0', label: 'CORE #0', kind: 'C', baseTemp: 47, tempOffset: 0 },
      { id: 'ccd0-c1', label: 'CORE #1', kind: 'C', baseTemp: 51, tempOffset: 4 },
      { id: 'ccd0-c2', label: 'CORE #2', kind: 'C', baseTemp: 49, tempOffset: 2 },
      { id: 'ccd0-c3', label: 'CORE #3', kind: 'C', baseTemp: 54, tempOffset: 7 },
      { id: 'ccd0-c4', label: 'CORE #4', kind: 'C', baseTemp: 46, tempOffset: -1 },
      { id: 'ccd0-c5', label: 'CORE #5', kind: 'C', baseTemp: 52, tempOffset: 5 },
      { id: 'ccd0-c6', label: 'CORE #6', kind: 'C', baseTemp: 48, tempOffset: 1 },
      { id: 'ccd0-c7', label: 'CORE #7', kind: 'C', baseTemp: 50, tempOffset: 3 },
    ],
    gpuDefs: [
      {
        id: 'gpu-d',
        name: 'AMD Radeon RX 7900 XTX',
        isDiscrete: true,
        baseTemp: 50,
        baseClockMhz: 1050,
        boostClockMhz: 2520,
        tdpW: 355,
        vramTotalGb: 24,
      },
      {
        id: 'gpu-i',
        name: 'AMD Radeon Graphics (iGPU)',
        isDiscrete: false,
        baseTemp: 39,
        baseClockMhz: 400,
        boostClockMhz: 2200,
        tdpW: 15,
        vramTotalGb: 2,
      },
    ],
    ramTotalGb: 64,
    batteryPresent: false,
    driverBackendLabel: 'ADL/ADLX + PDH + WMI (Read-Only Safe Path)',
    specs: {
      osName: 'Windows 11 Home 24H2',
      osBuild: '26100.2894 (64-bit)',
      architecture: 'x64 (Zen 4 · 3D V-Cache)',
      platform: 'windows',
      cpuName: 'AMD Ryzen 7 7800X3D 8-Core Processor',
      cpuTopology: '8 Cores / 16 Threads · 3D V-Cache',
      cpuSocket: 'AM5',
      cpuStepping: 'B2 (Family 25, Model 97)',
      cpuCache: 'L1 512 KB · L2 8 MB · L3 96 MB',
      cpuTdp: '120 W Base / 162 W PPT',
      cpuTjMax: '89 °C (Tctl/Tdie Sensor)',
      ramConfig: '64 GB (2×32 GB) DDR5-6000 Dual Channel',
      ramTimings: 'CL30-38-38-96 · 1.35 V · AMD EXPO',
      motherboard: 'MSI MAG X670E Tomahawk WiFi',
      biosVersion: 'AMI 1.K2 · 08/22/2025',
      securityFlags: 'UEFI · Secure Boot ON · fTPM 2.0 · Smart Access Memory ON',
      gpuSummary: 'Radeon RX 7900 XTX 24 GB + iGPU',
      gpuLink: 'PCIe 4.0 ×16 · Adrenalin 25.11.1',
      displaySummary: '3440×1440 @ 175 Hz QD-OLED · FreeSync Premium Pro',
      storageSummary: 'WD_BLACK SN850X 4 TB NVMe (PCIe 4.0 ×4)',
      storageHealth: '100% Health · 9.2 TB Written · SMART OK',
      networkSummary: 'Realtek 2.5 GbE · Wi-Fi 6E',
      audioSummary: 'Realtek ALC4080 · HDMI Audio',
      powerProfile: 'AC Mains · AMD Balanced',
      batteryHealth: 'Desktop System (No Battery)',
    },
  },
  'apple-m4-pro': {
    id: 'apple-m4-pro',
    platform: 'macos-arm',
    osLabel: 'macOS Apple Silicon',
    label: 'macOS · MacBook Pro 16" (Apple M4 Pro)',
    shortLabel: 'Mac ARM · M4 Pro',
    formFactor: 'macOS 15 · Apple Silicon',
    cpuName: 'Apple M4 Pro (14-Core)',
    cpuShortName: 'M4 Pro',
    cpuVendor: 'Apple',
    baseClockGhz: 2.6,
    boostClockGhz: 4.5,
    tdpW: 45,
    tjMaxC: 105,
    hasPerCoreTemps: true,
    isUnifiedMemory: true,
    storageBaseTempC: 35,
    coreDefs: [
      { id: 'mp0', label: 'CORE #0 (P)', kind: 'P', baseTemp: 41, tempOffset: 0 },
      { id: 'mp1', label: 'CORE #1 (P)', kind: 'P', baseTemp: 43, tempOffset: 2 },
      { id: 'mp2', label: 'CORE #2 (P)', kind: 'P', baseTemp: 44, tempOffset: 3 },
      { id: 'mp3', label: 'CORE #3 (P)', kind: 'P', baseTemp: 42, tempOffset: 1 },
      { id: 'mp4', label: 'CORE #4 (P)', kind: 'P', baseTemp: 45, tempOffset: 4 },
      { id: 'mp5', label: 'CORE #5 (P)', kind: 'P', baseTemp: 43, tempOffset: 2 },
      { id: 'mp6', label: 'CORE #6 (P)', kind: 'P', baseTemp: 41, tempOffset: 0 },
      { id: 'mp7', label: 'CORE #7 (P)', kind: 'P', baseTemp: 42, tempOffset: 1 },
      { id: 'mp8', label: 'CORE #8 (P)', kind: 'P', baseTemp: 44, tempOffset: 3 },
      { id: 'mp9', label: 'CORE #9 (P)', kind: 'P', baseTemp: 42, tempOffset: 1 },
      { id: 'me0', label: 'CORE #10 (E)', kind: 'E', baseTemp: 34, tempOffset: -7 },
      { id: 'me1', label: 'CORE #11 (E)', kind: 'E', baseTemp: 33, tempOffset: -8 },
      { id: 'me2', label: 'CORE #12 (E)', kind: 'E', baseTemp: 34, tempOffset: -7 },
      { id: 'me3', label: 'CORE #13 (E)', kind: 'E', baseTemp: 33, tempOffset: -8 },
    ],
    gpuDefs: [
      {
        id: 'gpu-m4',
        name: 'Apple M4 Pro GPU (20-Core Unified)',
        isDiscrete: false,
        baseTemp: 40,
        baseClockMhz: 450,
        boostClockMhz: 1580,
        tdpW: 32,
        vramTotalGb: 36,
      },
    ],
    ramTotalGb: 48,
    batteryPresent: true,
    batteryCycleCount: 42,
    batteryHealthPct: 98,
    driverBackendLabel: 'IOKit + IOReport + SMC (Read-Only Native ARM64)',
    specs: {
      osName: 'macOS Sequoia 15.3',
      osBuild: '24D60 (arm64)',
      architecture: 'ARM64 (Apple Silicon SoC)',
      platform: 'macos-arm',
      cpuName: 'Apple M4 Pro (10P + 4E)',
      cpuTopology: '14 Cores (10 Performance + 4 Efficiency)',
      cpuSocket: 'Integrated SoC Package',
      cpuStepping: 'TSMC 3nm (2nd Gen)',
      cpuCache: 'SLC 32 MB · 273 GB/s Memory Bandwidth',
      cpuTdp: '45 W Sustained Package Envelope',
      cpuTjMax: '105 °C (Die Thermal Sensor)',
      ramConfig: '48 GB Unified Memory (LPDDR5X)',
      ramTimings: 'Shared CPU/GPU/NPU Pool · 273 GB/s',
      motherboard: 'MacBook Pro 16" (Mac16,7)',
      biosVersion: 'iBoot 11881.81.4',
      securityFlags: 'Apple Silicon Secure Enclave · SIP Active',
      gpuSummary: '20-Core Apple GPU (Metal 3 Hardware RT)',
      gpuLink: 'On-Die Unified Fabric · Metal 3.2',
      displaySummary: '3456×2234 Liquid Retina XDR · 120 Hz ProMotion',
      storageSummary: 'Apple Fabric 1 TB NVMe SSD',
      storageHealth: '99% Health · 4.1 TB Written · SMART Verified',
      networkSummary: 'Wi-Fi 6E · Thunderbolt 5 (120 Gbps)',
      audioSummary: '6-Speaker Spatial Audio · 3.5mm Hi-Z',
      powerProfile: 'On Battery · Automatic Power Mode',
      batteryHealth: '98% Max Capacity · 42 Cycles · Normal',
    },
  },
  'mac-intel-i9': {
    id: 'mac-intel-i9',
    platform: 'macos-intel',
    osLabel: 'macOS Intel',
    label: 'macOS · MacBook Pro 16" (Intel i9-9980HK)',
    shortLabel: 'Mac Intel · i9-9980HK',
    formFactor: 'macOS 15 · Intel x86_64',
    cpuName: 'Intel Core i9-9980HK',
    cpuShortName: 'i9-9980HK',
    cpuVendor: 'Intel',
    baseClockGhz: 2.4,
    boostClockGhz: 5.0,
    tdpW: 45,
    tjMaxC: 100,
    hasPerCoreTemps: true,
    isUnifiedMemory: false,
    storageBaseTempC: 41,
    coreDefs: [
      { id: 'mi0', label: 'CORE #0', kind: 'C', baseTemp: 52, tempOffset: 0 },
      { id: 'mi1', label: 'CORE #1', kind: 'C', baseTemp: 55, tempOffset: 3 },
      { id: 'mi2', label: 'CORE #2', kind: 'C', baseTemp: 57, tempOffset: 5 },
      { id: 'mi3', label: 'CORE #3', kind: 'C', baseTemp: 54, tempOffset: 2 },
      { id: 'mi4', label: 'CORE #4', kind: 'C', baseTemp: 53, tempOffset: 1 },
      { id: 'mi5', label: 'CORE #5', kind: 'C', baseTemp: 58, tempOffset: 6 },
      { id: 'mi6', label: 'CORE #6', kind: 'C', baseTemp: 51, tempOffset: -1 },
      { id: 'mi7', label: 'CORE #7', kind: 'C', baseTemp: 52, tempOffset: 0 },
    ],
    gpuDefs: [
      {
        id: 'gpu-amd-m',
        name: 'AMD Radeon Pro 5500M',
        isDiscrete: true,
        baseTemp: 54,
        baseClockMhz: 500,
        boostClockMhz: 1300,
        tdpW: 50,
        vramTotalGb: 8,
      },
      {
        id: 'gpu-uhd-m',
        name: 'Intel UHD Graphics 630',
        isDiscrete: false,
        baseTemp: 44,
        baseClockMhz: 350,
        boostClockMhz: 1250,
        tdpW: 15,
        vramTotalGb: 1.5,
      },
    ],
    ramTotalGb: 32,
    batteryPresent: true,
    batteryCycleCount: 286,
    batteryHealthPct: 86,
    driverBackendLabel: 'AppleSMC + IOKit + Intel Power Gadget (Read-Only x64)',
    specs: {
      osName: 'macOS Sequoia 15.3',
      osBuild: '24D60 (x86_64)',
      architecture: 'x86_64 (Coffee Lake-H)',
      platform: 'macos-intel',
      cpuName: 'Intel Core i9-9980HK @ 2.40GHz',
      cpuTopology: '8 Cores / 16 Threads',
      cpuSocket: 'BGA 1440',
      cpuStepping: 'R0 (Family 6, Model 158)',
      cpuCache: 'L2 2 MB · L3 16 MB SmartCache',
      cpuTdp: '45 W Base / 90 W Short Burst',
      cpuTjMax: '100 °C (SMC CPU Proximity / PECI)',
      ramConfig: '32 GB DDR4-2666 Dual Channel',
      ramTimings: 'CL19 · 1.20 V (Soldered)',
      motherboard: 'MacBook Pro 16" (MacBookPro16,1)',
      biosVersion: '2069.80.1 (T2 BridgeOS)',
      securityFlags: 'Apple T2 Security Chip · Secure Boot Full',
      gpuSummary: 'Radeon Pro 5500M 8 GB + Intel UHD 630',
      gpuLink: 'PCIe 3.0 ×8 · Automatic Graphics Switching',
      displaySummary: '3072×1920 Retina P3 · 60 Hz True Tone',
      storageSummary: 'Apple SSD AP1024N 1 TB NVMe',
      storageHealth: '94% Health · 24.8 TB Written · SMART OK',
      networkSummary: 'Wi-Fi 5 (802.11ac) · 4× Thunderbolt 3',
      audioSummary: '6-Speaker Force-Cancelling · T2 DSP',
      powerProfile: 'On Battery · Graphics Switching Enabled',
      batteryHealth: '86% Max Capacity · 286 Cycles · Good',
    },
  },
  'linux-7950x': {
    id: 'linux-7950x',
    platform: 'linux',
    osLabel: 'Linux',
    label: 'Linux · Ryzen 9 7950X + RTX 4090 Workstation',
    shortLabel: 'Linux · 7950X + 4090',
    formFactor: 'Linux 6.12 · Workstation',
    cpuName: 'AMD Ryzen 9 7950X',
    cpuShortName: '7950X',
    cpuVendor: 'AMD',
    baseClockGhz: 4.5,
    boostClockGhz: 5.7,
    tdpW: 170,
    tjMaxC: 95,
    hasPerCoreTemps: true,
    isUnifiedMemory: false,
    storageBaseTempC: 37,
    coreDefs: [
      { id: 'l0', label: 'CCD0 CORE #0', kind: 'C', baseTemp: 48, tempOffset: 0 },
      { id: 'l1', label: 'CCD0 CORE #1', kind: 'C', baseTemp: 52, tempOffset: 4 },
      { id: 'l2', label: 'CCD0 CORE #2', kind: 'C', baseTemp: 50, tempOffset: 2 },
      { id: 'l3', label: 'CCD0 CORE #3', kind: 'C', baseTemp: 54, tempOffset: 6 },
      { id: 'l4', label: 'CCD0 CORE #4', kind: 'C', baseTemp: 49, tempOffset: 1 },
      { id: 'l5', label: 'CCD0 CORE #5', kind: 'C', baseTemp: 51, tempOffset: 3 },
      { id: 'l6', label: 'CCD0 CORE #6', kind: 'C', baseTemp: 47, tempOffset: -1 },
      { id: 'l7', label: 'CCD0 CORE #7', kind: 'C', baseTemp: 50, tempOffset: 2 },
      { id: 'l8', label: 'CCD1 CORE #8', kind: 'C', baseTemp: 45, tempOffset: -3 },
      { id: 'l9', label: 'CCD1 CORE #9', kind: 'C', baseTemp: 46, tempOffset: -2 },
      { id: 'l10', label: 'CCD1 CORE #10', kind: 'C', baseTemp: 44, tempOffset: -4 },
      { id: 'l11', label: 'CCD1 CORE #11', kind: 'C', baseTemp: 46, tempOffset: -2 },
      { id: 'l12', label: 'CCD1 CORE #12', kind: 'C', baseTemp: 43, tempOffset: -5 },
      { id: 'l13', label: 'CCD1 CORE #13', kind: 'C', baseTemp: 45, tempOffset: -3 },
      { id: 'l14', label: 'CCD1 CORE #14', kind: 'C', baseTemp: 44, tempOffset: -4 },
      { id: 'l15', label: 'CCD1 CORE #15', kind: 'C', baseTemp: 42, tempOffset: -6 },
    ],
    gpuDefs: [
      {
        id: 'gpu-4090',
        name: 'NVIDIA GeForce RTX 4090',
        isDiscrete: true,
        baseTemp: 45,
        baseClockMhz: 900,
        boostClockMhz: 2625,
        tdpW: 450,
        vramTotalGb: 24,
      },
    ],
    ramTotalGb: 96,
    batteryPresent: false,
    driverBackendLabel: 'sysfs hwmon (k10temp/zenpower) + NVML + smartctl',
    specs: {
      osName: 'Fedora 41 / Arch / Ubuntu Compatible',
      osBuild: 'Linux Kernel 6.12.7-200.fc41.x86_64',
      architecture: 'x86_64 (Wayland & X11)',
      platform: 'linux',
      cpuName: 'AMD Ryzen 9 7950X 16-Core Processor',
      cpuTopology: '16 Cores (2 CCDs) / 32 Threads',
      cpuSocket: 'AM5',
      cpuStepping: 'B2 (Zen 4 Raphael)',
      cpuCache: 'L1 1 MB · L2 16 MB · L3 64 MB',
      cpuTdp: '170 W Base / 230 W PPT',
      cpuTjMax: '95 °C (hwmon k10temp Tctl)',
      ramConfig: '96 GB (2×48 GB) DDR5-6000 Dual Channel',
      ramTimings: 'CL32-39-39-102 · 1.35 V · On-Die ECC',
      motherboard: 'ASRock X670E Taichi',
      biosVersion: 'UEFI 3.12 · AGESA 1.2.0.2',
      securityFlags: 'Secure Boot ON · TPM 2.0 · Kernel Lockdown Integrity',
      gpuSummary: 'NVIDIA GeForce RTX 4090 24 GB',
      gpuLink: 'PCIe 4.0 ×16 · Driver 570.86 Open Kernel',
      displaySummary: '3840×2160 @ 144 Hz · Wayland VRR Enabled',
      storageSummary: 'Crucial T700 2 TB NVMe (PCIe 5.0 ×4)',
      storageHealth: '99% Health · 11.7 TB Written · NVMe OK',
      networkSummary: 'Killer E3100G 2.5 GbE · Wi-Fi 6E',
      audioSummary: 'PipeWire 1.2.7 · Realtek ALC4082',
      powerProfile: 'AC Mains · amd_pstate=active',
      batteryHealth: 'Workstation System (No Battery)',
    },
  },
  'ultra7-laptop': {
    id: 'ultra7-laptop',
    platform: 'windows',
    osLabel: 'Windows 11',
    label: 'Windows 11 · Intel Core Ultra 7 Laptop',
    shortLabel: 'Win 11 · Ultra 7',
    formFactor: 'Windows 11 · Ultrabook',
    cpuName: 'Intel Core Ultra 7 155H',
    cpuShortName: 'Ultra 7 155H',
    cpuVendor: 'Intel',
    baseClockGhz: 1.4,
    boostClockGhz: 4.8,
    tdpW: 28,
    tjMaxC: 110,
    hasPerCoreTemps: true,
    isUnifiedMemory: false,
    storageBaseTempC: 38,
    coreDefs: [
      { id: 'c0', label: 'CORE #0 (P)', kind: 'P', baseTemp: 45, tempOffset: 0 },
      { id: 'c1', label: 'CORE #1 (P)', kind: 'P', baseTemp: 49, tempOffset: 4 },
      { id: 'c2', label: 'CORE #2 (P)', kind: 'P', baseTemp: 52, tempOffset: 7 },
      { id: 'c3', label: 'CORE #3 (P)', kind: 'P', baseTemp: 47, tempOffset: 2 },
      { id: 'c4', label: 'CORE #4 (P)', kind: 'P', baseTemp: 46, tempOffset: 1 },
      { id: 'c5', label: 'CORE #5 (P)', kind: 'P', baseTemp: 48, tempOffset: 3 },
      { id: 'c6', label: 'CORE #6 (E)', kind: 'E', baseTemp: 39, tempOffset: -6 },
      { id: 'c7', label: 'CORE #7 (E)', kind: 'E', baseTemp: 38, tempOffset: -7 },
      { id: 'c8', label: 'CORE #8 (E)', kind: 'E', baseTemp: 40, tempOffset: -5 },
      { id: 'c9', label: 'CORE #9 (E)', kind: 'E', baseTemp: 37, tempOffset: -8 },
      { id: 'c10', label: 'CORE #10 (E)', kind: 'E', baseTemp: 39, tempOffset: -6 },
      { id: 'c11', label: 'CORE #11 (E)', kind: 'E', baseTemp: 36, tempOffset: -9 },
    ],
    gpuDefs: [
      {
        id: 'gpu-i',
        name: 'Intel Arc Graphics (iGPU)',
        isDiscrete: false,
        baseTemp: 42,
        baseClockMhz: 450,
        boostClockMhz: 2250,
        tdpW: 22,
        vramTotalGb: 8,
      },
    ],
    ramTotalGb: 16,
    batteryPresent: true,
    batteryCycleCount: 78,
    batteryHealthPct: 95,
    driverBackendLabel: 'IGCL + PDH + WMI (Read-Only)',
    specs: {
      osName: 'Windows 11 Pro 24H2',
      osBuild: '26100.2894 (64-bit)',
      architecture: 'x64 (Meteor Lake)',
      platform: 'windows',
      cpuName: 'Intel Core Ultra 7 155H',
      cpuTopology: '16 Cores (6P + 8E + 2LPE) / 22 Threads',
      cpuSocket: 'FCBGA2049',
      cpuStepping: 'C0 (Family 6, Model 170)',
      cpuCache: 'L2 18 MB · L3 24 MB SmartCache',
      cpuTdp: '28 W Base / 64 W PL2',
      cpuTjMax: '110 °C (Distance Fallback)',
      ramConfig: '16 GB LPDDR5x-7467 (Soldered)',
      ramTimings: 'Dual Channel · 1.05 V',
      motherboard: 'Lenovo ThinkPad X1 Carbon Gen 12',
      biosVersion: 'N3ZET39W · 11/05/2025',
      securityFlags: 'UEFI · Secure Boot ON · Pluton TPM 2.0',
      gpuSummary: 'Intel Arc Integrated Graphics',
      gpuLink: 'Shared System Bus · Driver 32.0.101.6458',
      displaySummary: '2880×1800 OLED @ 120 Hz · HDR True Black 500',
      storageSummary: 'SK hynix PC801 1 TB NVMe (PCIe 4.0 ×4)',
      storageHealth: '97% Health · 6.5 TB Written · SMART OK',
      networkSummary: 'Intel Wi-Fi 7 BE200 · Bluetooth 5.4',
      audioSummary: 'Dolby Atmos Stereo · 3.5mm Combo',
      powerProfile: 'On Battery · Balanced Efficiency',
      batteryHealth: '95% Max Capacity · 78 Cycles · Healthy',
    },
  },
  'legacy-dual': {
    id: 'legacy-dual',
    platform: 'windows',
    osLabel: 'Windows 10/7',
    label: 'Windows 10/7 · Dual-Core Fallback',
    shortLabel: 'Legacy Dual-Core',
    formFactor: 'Legacy · Package Fallback',
    cpuName: 'Intel Core i3-4160',
    cpuShortName: 'i3-4160',
    cpuVendor: 'Intel',
    baseClockGhz: 3.6,
    boostClockGhz: 3.6,
    tdpW: 54,
    tjMaxC: 72,
    hasPerCoreTemps: false,
    isUnifiedMemory: false,
    storageBaseTempC: 34,
    coreDefs: [
      { id: 'pkg', label: 'CPU PACKAGE (FALLBACK)', kind: 'PKG', baseTemp: 46, tempOffset: 0 },
    ],
    gpuDefs: [],
    ramTotalGb: 8,
    batteryPresent: false,
    driverBackendLabel: 'PDH + WMI Thermal Zone Fallback',
    specs: {
      osName: 'Windows 10 / 7 SP1 x64',
      osBuild: 'Compatible Legacy Profile',
      architecture: 'x64 (Haswell)',
      platform: 'windows',
      cpuName: 'Intel Core i3-4160 @ 3.60GHz',
      cpuTopology: '2 Cores / 4 Threads',
      cpuSocket: 'LGA 1150',
      cpuStepping: 'C0 (Family 6, Model 60)',
      cpuCache: 'L2 512 KB · L3 3 MB',
      cpuTdp: '54 W Rated TDP',
      cpuTjMax: '72 °C (Tcase Estimate)',
      ramConfig: '8 GB (2×4 GB) DDR3-1600',
      ramTimings: 'CL11-11-11-28 · 1.50 V',
      motherboard: 'Gigabyte GA-H81M-DS2V',
      biosVersion: 'F6 · 04/18/2018',
      securityFlags: 'Legacy BIOS / UEFI',
      gpuSummary: 'No discrete sensor reported',
      gpuLink: 'Intel HD 4400 Integrated',
      displaySummary: '1920×1080 @ 60 Hz IPS',
      storageSummary: 'Crucial MX500 500 GB SATA III SSD',
      storageHealth: '91% Health · 19.2 TB Written · SMART OK',
      networkSummary: 'Realtek RTL8111G 1 GbE',
      audioSummary: 'Realtek ALC887 HD Audio',
      powerProfile: 'AC Mains · Standard',
      batteryHealth: 'Desktop System (No Battery)',
    },
  },
};

export function createStatTracker(initial: number): StatTracker {
  return { min: initial, max: initial, avg: initial, count: 1 };
}

export function updateStatTracker(tracker: StatTracker, sample: number): StatTracker {
  const count = tracker.count + 1;
  const avg = tracker.avg + (sample - tracker.avg) / count;
  return {
    min: Math.min(tracker.min, sample),
    max: Math.max(tracker.max, sample),
    avg,
    count,
  };
}

export function resetStatTracker(currentValue: number): StatTracker {
  return createStatTracker(currentValue);
}

export function celsiusToFahrenheit(tempC: number): number {
  return (tempC * 9) / 5 + 32;
}

export function formatTemperature(tempC: number, unit: TemperatureUnit, decimals = 0): string {
  const val = unit === 'F' ? celsiusToFahrenheit(tempC) : tempC;
  return `${val.toFixed(decimals)}°${unit}`;
}

export interface ThermalVisual {
  label: string;
  textColor: string;
  barColor: string;
  overlayColor: string;
  level: 'cool' | 'nominal' | 'warm' | 'critical';
}

export function getThermalVisual(tempC: number, tjMaxC: number): ThermalVisual {
  const safeMax = Math.max(tjMaxC, 50);
  const ratio = tempC / safeMax;

  if (tempC >= safeMax - 10 || ratio >= 0.9) {
    return {
      label: 'Critical',
      textColor: '#B91C1C',
      barColor: '#DC2626',
      overlayColor: '#F87171',
      level: 'critical',
    };
  }
  if (tempC >= 70 || ratio >= 0.72) {
    return {
      label: 'Warm',
      textColor: '#B45309',
      barColor: '#D97706',
      overlayColor: '#FBBF24',
      level: 'warm',
    };
  }
  if (tempC >= 50 || ratio >= 0.52) {
    return {
      label: 'Moderate',
      textColor: '#0B3F7A',
      barColor: '#0B3F7A',
      overlayColor: '#60A5FA',
      level: 'nominal',
    };
  }
  return {
    label: 'Cool',
    textColor: '#1F7A4C',
    barColor: '#1F7A4C',
    overlayColor: '#34D399',
    level: 'cool',
  };
}

export function selectVisibleGpus(gpus: GpuReading[], mode: GpuDisplayMode): GpuReading[] {
  if (mode === 'hidden' || gpus.length === 0) {
    return [];
  }
  if (mode === 'all') {
    return gpus;
  }
  const discrete = gpus.filter((g) => g.isDiscrete);
  if (mode === 'discrete') {
    return discrete;
  }
  return discrete.length > 0 ? discrete : gpus.slice(0, 1);
}

export function deriveTjMax(reportedTjMax: number | null, currentTempC: number | null, distanceToTjMax: number | null): number {
  if (reportedTjMax !== null && reportedTjMax >= 50 && reportedTjMax <= 125) {
    return Math.round(reportedTjMax);
  }
  if (currentTempC !== null && distanceToTjMax !== null) {
    const derived = currentTempC + distanceToTjMax;
    if (derived >= 50 && derived <= 125) {
      return Math.round(derived);
    }
  }
  return 100;
}

const WORKLOAD_PROFILES: Record<
  WorkloadMode,
  { loadBase: number; loadSwing: number; tempBoost: number; gpuLoad: number; powerRatio: number; fpsBase: number }
> = {
  idle: { loadBase: 5, loadSwing: 4, tempBoost: -6, gpuLoad: 4, powerRatio: 0.22, fpsBase: 0 },
  productivity: { loadBase: 23, loadSwing: 9, tempBoost: 0, gpuLoad: 19, powerRatio: 1.0, fpsBase: 0 },
  gaming: { loadBase: 62, loadSwing: 14, tempBoost: 24, gpuLoad: 92, powerRatio: 1.28, fpsBase: 164 },
  stress: { loadBase: 98, loadSwing: 2, tempBoost: 41, gpuLoad: 78, powerRatio: 1.85, fpsBase: 0 },
};

function wave(seed: number, tick: number, freq: number): number {
  return Math.sin(tick * freq + seed * 1.73) * 0.65 + Math.cos(tick * (freq * 0.43) + seed * 2.19) * 0.35;
}

function getGameTitleForPreset(preset: HardwarePreset): string {
  if (preset.platform === 'macos-arm') return 'Resident Evil 4 (Metal 3)';
  if (preset.platform === 'macos-intel') return 'Shadow of the Tomb Raider';
  if (preset.platform === 'linux') return 'Cyberpunk 2077 (Proton / MangoHud)';
  return 'Forza Horizon 6 (Safe Read-Only)';
}

function getFpsScaleForPreset(preset: HardwarePreset): number {
  if (preset.id === 'linux-7950x') return 1.25;
  if (preset.id === 'ryzen-7800x3d') return 1.15;
  if (preset.id === 'apple-m4-pro') return 0.72;
  if (preset.id === 'mac-intel-i9') return 0.46;
  return 1.0;
}

export function createInitialSnapshot(presetId: HardwarePresetId, workload: WorkloadMode = 'productivity'): HardwareSnapshot {
  const preset = HARDWARE_PRESETS[presetId];
  const prof = WORKLOAD_PROFILES[workload];

  const cores: CoreReading[] = preset.coreDefs.map((def, idx) => {
    const kindBias = def.kind === 'E' ? -6 : def.kind === 'P' ? 2 : 0;
    const temp = clamp(
      Math.round(def.baseTemp + prof.tempBoost + (def.kind === 'E' ? -2 : 0) + (idx % 3 === 2 ? 2 : 0)),
      26,
      preset.tjMaxC - 2,
    );
    const load = clamp(Math.round(prof.loadBase + kindBias + ((idx * 7) % 13) - 4), 1, 100);
    const maxForKind = def.kind === 'E' ? preset.boostClockGhz * 0.78 : preset.boostClockGhz;
    const clockBase = def.kind === 'E' ? preset.baseClockGhz * 0.78 : preset.baseClockGhz;
    return {
      id: def.id,
      label: def.label,
      kind: def.kind,
      tempC: temp,
      clockGhz: Number((clockBase + (maxForKind - clockBase) * (workload === 'idle' ? 0.25 : 0.92)).toFixed(1)),
      loadPct: load,
      tempStats: createStatTracker(temp),
    };
  });

  const pkgTemp = Math.round(Math.max(...cores.map((c) => c.tempC)));
  const gpus: GpuReading[] = preset.gpuDefs.map((def) => {
    const load = def.isDiscrete || preset.isUnifiedMemory ? prof.gpuLoad : Math.min(prof.gpuLoad, 32);
    const temp = clamp(Math.round(def.baseTemp + (load / 100) * 28), 30, 92);
    const clock = Math.round(def.baseClockMhz + (def.boostClockMhz - def.baseClockMhz) * (load / 100));
    const power = Math.round(def.tdpW * (0.09 + (load / 100) * 0.88));
    const vramUsed = Number((def.vramTotalGb * (0.12 + (load / 100) * 0.62)).toFixed(1));
    return {
      id: def.id,
      name: def.name,
      isDiscrete: def.isDiscrete,
      tempC: temp,
      loadPct: load,
      clockMhz: clock,
      powerW: power,
      vramUsedGb: vramUsed,
      vramTotalGb: def.vramTotalGb,
      tempStats: createStatTracker(temp),
    };
  });

  const memUsed = Number((preset.ramTotalGb * (workload === 'gaming' ? 0.58 : workload === 'stress' ? 0.72 : 0.36)).toFixed(1));
  const battery: BatteryReading = preset.batteryPresent
    ? {
        present: true,
        percent: 76,
        charging: workload === 'stress',
        dischargeW: workload === 'gaming' ? 42 : 14,
        remainingMinutes: 248,
        cycleCount: preset.batteryCycleCount,
        healthPct: preset.batteryHealthPct,
      }
    : { present: false, percent: 0, charging: false, dischargeW: 0, remainingMinutes: 0 };

  const supportsFps = prof.fpsBase > 0 && preset.gpuDefs.some((g) => g.isDiscrete || preset.isUnifiedMemory);
  const fps = supportsFps ? Math.round(prof.fpsBase * getFpsScaleForPreset(preset)) : null;
  const fanPct = interpolateFanPwm(FAN_CURVE_PRESETS.balanced, pkgTemp);

  return {
    presetId,
    platform: preset.platform,
    osLabel: preset.osLabel,
    cpuName: preset.cpuName,
    cpuShortName: preset.cpuShortName,
    cpuVendor: preset.cpuVendor,
    cpuClockGhz: preset.boostClockGhz,
    cpuPackageTempC: pkgTemp,
    cpuPackageTempStats: createStatTracker(pkgTemp),
    cpuPowerW: Math.round(preset.tdpW * prof.powerRatio),
    cpuTdpW: preset.tdpW,
    tjMaxC: preset.tjMaxC,
    cpuLoadPct: clamp(Math.round(prof.loadBase), 1, 100),
    storageTempC: preset.storageBaseTempC + (workload === 'gaming' ? 6 : workload === 'stress' ? 9 : 0),
    fanRpm: Math.round(450 + fanPct * 24),
    hasPerCoreTemps: preset.hasPerCoreTemps,
    isUnifiedMemory: preset.isUnifiedMemory,
    cores,
    gpus,
    memory: {
      usedGb: memUsed,
      totalGb: preset.ramTotalGb,
      loadPct: Math.round((memUsed / preset.ramTotalGb) * 100),
    },
    battery,
    fps,
    fpsLow1: fps !== null ? Math.round(fps * 0.78) : null,
    frameTimeMs: fps !== null ? Number((1000 / fps).toFixed(1)) : null,
    fpsAppName: fps !== null ? getGameTitleForPreset(preset) : null,
    timestamp: Date.now(),
  };
}

export function stepSnapshot(prev: HardwareSnapshot, workload: WorkloadMode, tick: number): HardwareSnapshot {
  const preset = HARDWARE_PRESETS[prev.presetId];
  const prof = WORKLOAD_PROFILES[workload];

  const cores: CoreReading[] = prev.cores.map((core, idx) => {
    const def = preset.coreDefs[idx];
    const kindLoadBias = def.kind === 'E' ? -8 : def.kind === 'P' ? 4 : 0;
    const kindTempBias = def.kind === 'E' ? -4 : 0;
    const targetTemp = def.baseTemp + prof.tempBoost + kindTempBias + wave(idx + 1, tick, 0.55) * (workload === 'stress' ? 2.8 : 3.6);
    const nextTemp = clamp(Math.round(core.tempC * 0.45 + targetTemp * 0.55), 25, preset.tjMaxC - 1);
    const nextLoad = clamp(
      Math.round(prof.loadBase + kindLoadBias + wave(idx + 5, tick, 0.8) * prof.loadSwing + (idx % 3 === 2 ? 8 : -3)),
      1,
      100,
    );
    const maxForKind = def.kind === 'E' ? preset.boostClockGhz * 0.79 : preset.boostClockGhz;
    const baseForKind = def.kind === 'E' ? preset.baseClockGhz * 0.76 : preset.baseClockGhz;
    const clockTarget = baseForKind + (maxForKind - baseForKind) * clamp(nextLoad / 45, 0.25, 1.0);
    const nextClock = Number((clockTarget + wave(idx + 9, tick, 0.4) * 0.08).toFixed(1));

    return {
      ...core,
      tempC: nextTemp,
      loadPct: nextLoad,
      clockGhz: clamp(nextClock, baseForKind * 0.65, maxForKind + 0.1),
      tempStats: updateStatTracker(core.tempStats, nextTemp),
    };
  });

  const pkgTemp = Math.max(...cores.map((c) => c.tempC));
  const avgLoad = Math.round(cores.reduce((acc, c) => acc + c.loadPct, 0) / cores.length);
  const maxClock = Number(Math.max(...cores.map((c) => c.clockGhz)).toFixed(1));
  const targetPower = preset.tdpW * prof.powerRatio + wave(3, tick, 0.5) * (preset.tdpW * 0.06);
  const cpuPowerW = clamp(Math.round(targetPower), Math.round(preset.tdpW * 0.1), Math.round(preset.tdpW * 2.05));

  const gpus: GpuReading[] = prev.gpus.map((gpu, idx) => {
    const def = preset.gpuDefs[idx];
    const baseLoad = def.isDiscrete || preset.isUnifiedMemory ? prof.gpuLoad : Math.min(prof.gpuLoad, 36);
    const nextLoad = clamp(Math.round(baseLoad + wave(idx + 12, tick, 0.6) * (workload === 'idle' ? 3 : 6)), 1, 100);
    const targetTemp = def.baseTemp + (nextLoad / 100) * 30 + wave(idx + 15, tick, 0.3) * 2.1;
    const nextTemp = clamp(Math.round(gpu.tempC * 0.5 + targetTemp * 0.5), 29, 93);
    const nextClock = Math.round(def.baseClockMhz + (def.boostClockMhz - def.baseClockMhz) * (nextLoad / 100));
    const nextPower = Math.round(def.tdpW * (0.08 + (nextLoad / 100) * 0.9));
    const nextVram = Number(clamp(def.vramTotalGb * (0.12 + (nextLoad / 100) * 0.64), 0.4, def.vramTotalGb).toFixed(1));

    return {
      ...gpu,
      tempC: nextTemp,
      loadPct: nextLoad,
      clockMhz: nextClock,
      powerW: nextPower,
      vramUsedGb: nextVram,
      tempStats: updateStatTracker(gpu.tempStats, nextTemp),
    };
  });

  const memDrift = wave(21, tick, 0.25) * 0.4;
  const memTarget =
    preset.ramTotalGb * (workload === 'gaming' ? 0.58 : workload === 'stress' ? 0.72 : workload === 'idle' ? 0.24 : 0.36) + memDrift;
  const memUsed = Number(clamp(memTarget, 1.8, preset.ramTotalGb - 0.5).toFixed(1));

  const battery: BatteryReading = prev.battery.present
    ? {
        ...prev.battery,
        percent: workload === 'stress' ? Math.min(100, prev.battery.percent) : prev.battery.percent,
        charging: workload === 'stress',
        dischargeW:
          workload === 'gaming'
            ? 41 + Math.round(wave(7, tick, 0.4) * 3)
            : workload === 'stress'
              ? 0
              : 13 + Math.round(wave(7, tick, 0.4) * 2),
      }
    : prev.battery;

  const supportsFps = prof.fpsBase > 0 && prev.gpus.some((g) => g.isDiscrete || preset.isUnifiedMemory);
  const fpsBase = prof.fpsBase * getFpsScaleForPreset(preset);
  const fps = supportsFps ? clamp(Math.round(fpsBase + wave(33, tick, 0.9) * (fpsBase * 0.085)), 38, 280) : null;
  const fpsLow1 = fps !== null ? clamp(Math.round(fps * (0.76 + Math.sin(tick * 0.6) * 0.04)), 24, fps) : null;
  const frameTimeMs = fps !== null ? Number((1000 / fps).toFixed(1)) : null;

  const fanPct = interpolateFanPwm(FAN_CURVE_PRESETS.balanced, pkgTemp);
  const storageTempC = Math.round(
    preset.storageBaseTempC + (workload === 'gaming' ? 6 : workload === 'stress' ? 10 : workload === 'idle' ? -2 : 1) + wave(19, tick, 0.2) * 1.2,
  );

  return {
    ...prev,
    cpuClockGhz: maxClock,
    cpuPackageTempC: pkgTemp,
    cpuPackageTempStats: updateStatTracker(prev.cpuPackageTempStats, pkgTemp),
    cpuPowerW,
    cpuLoadPct: avgLoad,
    storageTempC,
    fanRpm: Math.round(450 + fanPct * 24),
    cores,
    gpus,
    memory: {
      usedGb: memUsed,
      totalGb: preset.ramTotalGb,
      loadPct: Math.round((memUsed / preset.ramTotalGb) * 100),
    },
    battery,
    fps,
    fpsLow1,
    frameTimeMs,
    fpsAppName: fps !== null ? getGameTitleForPreset(preset) : null,
    timestamp: Date.now(),
  };
}

export function resetSnapshotStats(snapshot: HardwareSnapshot): HardwareSnapshot {
  return {
    ...snapshot,
    cpuPackageTempStats: resetStatTracker(snapshot.cpuPackageTempC),
    cores: snapshot.cores.map((c) => ({ ...c, tempStats: resetStatTracker(c.tempC) })),
    gpus: snapshot.gpus.map((g) => ({ ...g, tempStats: resetStatTracker(g.tempC) })),
  };
}

export function getSystemSpecs(presetId: HardwarePresetId, isAdmin: boolean, safeMode = true): SystemSpecInfo {
  const preset = HARDWARE_PRESETS[presetId];
  return {
    ...preset.specs,
    driverBackend: preset.driverBackendLabel,
    elevationStatus: isAdmin ? 'Elevated Read-Only Sensor Access' : 'Standard User (Limited Hardware Sensors)',
    antiCheatMode: safeMode
      ? 'ON · Zero DLL injection, zero DXGI/Vulkan hooks, read-only APIs'
      : 'OFF · Tuning controls unlocked for offline testing only',
  };
}

export function formatSpecsForClipboard(specs: SystemSpecInfo): string {
  return [
    'CorePulse v0.3 System Specification Report',
    '----------------------------------------',
    `OS:              ${specs.osName} (${specs.osBuild})`,
    `Architecture:    ${specs.architecture}`,
    `Processor:       ${specs.cpuName}`,
    `Topology:        ${specs.cpuTopology}`,
    `Socket:          ${specs.cpuSocket}`,
    `Stepping:        ${specs.cpuStepping}`,
    `Cache:           ${specs.cpuCache}`,
    `TDP:             ${specs.cpuTdp}`,
    `Tj. Max:         ${specs.cpuTjMax}`,
    `Memory:          ${specs.ramConfig}`,
    `Timings:         ${specs.ramTimings}`,
    `Motherboard:     ${specs.motherboard}`,
    `BIOS / Firmware: ${specs.biosVersion}`,
    `Security Flags:  ${specs.securityFlags}`,
    `Graphics:        ${specs.gpuSummary}`,
    `GPU Interface:   ${specs.gpuLink}`,
    `Display:         ${specs.displaySummary}`,
    `Storage:         ${specs.storageSummary}`,
    `Storage Health:  ${specs.storageHealth}`,
    `Network:         ${specs.networkSummary}`,
    `Audio:           ${specs.audioSummary}`,
    `Power Profile:   ${specs.powerProfile}`,
    `Battery Health:  ${specs.batteryHealth}`,
    `Sensor Backend:  ${specs.driverBackend}`,
    `Privileges:      ${specs.elevationStatus}`,
    `Safe Mode:       ${specs.antiCheatMode}`,
  ].join('\n');
}

export function loadSettings(): AppSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY) ?? window.localStorage.getItem('corepulse.settings.v1');
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const validPreset = parsed.presetId && parsed.presetId in HARDWARE_PRESETS ? parsed.presetId : DEFAULT_SETTINGS.presetId;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      presetId: validPreset,
      overlayItems: {
        ...DEFAULT_OVERLAY_ITEMS,
        ...(parsed.overlayItems ?? {}),
      },
      fanCurve: Array.isArray(parsed.fanCurve) && parsed.fanCurve.length >= 2 ? parsed.fanCurve : DEFAULT_SETTINGS.fanCurve,
      overlayOpacity: typeof parsed.overlayOpacity === 'number' ? clamp(parsed.overlayOpacity, 15, 100) : DEFAULT_SETTINGS.overlayOpacity,
      christmas: sanitizeChristmasConfig(parsed.christmas),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}
