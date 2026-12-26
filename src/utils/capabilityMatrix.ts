export interface RoutingMatrixRow {
  id: string;
  os: 'Windows' | 'macOS' | 'Linux';
  configLabel: string;
  vendorTag: string;
  primaryCollector: string;
  fallbackCollector: string;
  precision: 'hardware_sensor' | 'os_counter';
  installHint: string;
  officialUrl: string;
}

export const GLOBAL_ROUTING_MATRIX: RoutingMatrixRow[] = [
  {
    id: 'win-cpu-pawnio',
    os: 'Windows',
    configLabel: 'Windows + Admin + PawnIO',
    vendorTag: 'Intel / AMD CPU',
    primaryCollector: 'LibreHardwareMonitorLib (MSR power, VRM/board, fans)',
    fallbackCollector: 'Windows PDH counters + WMI thermal zone',
    precision: 'hardware_sensor',
    installHint: 'winget install namazso.PawnIO && winget install LibreHardwareMonitor.LibreHardwareMonitor',
    officialUrl: 'https://pawnio.eu/',
  },
  {
    id: 'win-nvidia',
    os: 'Windows',
    configLabel: 'Windows + NVIDIA GPU',
    vendorTag: 'PCI 0x10DE',
    primaryCollector: 'Dynamic nvml.dll (clocks, VRAM, power limit, fan %)',
    fallbackCollector: 'nvidia-smi CSV / LHM GPU provider / DXGI',
    precision: 'hardware_sensor',
    installHint: 'Standard NVIDIA Game Ready or Studio Driver',
    officialUrl: 'https://www.nvidia.com/drivers',
  },
  {
    id: 'win-amd',
    os: 'Windows',
    configLabel: 'Windows + AMD GPU',
    vendorTag: 'PCI 0x1002',
    primaryCollector: 'Dynamic atiadlxx.dll / ADLX SDK (hotspot, fan curve)',
    fallbackCollector: 'LHM AMD provider / DXGI',
    precision: 'hardware_sensor',
    installHint: 'AMD Software: Adrenalin + LHM Remote Web Server',
    officialUrl: 'https://www.amd.com/en/support',
  },
  {
    id: 'win-intel',
    os: 'Windows',
    configLabel: 'Windows + Intel GPU',
    vendorTag: 'PCI 0x8086',
    primaryCollector: 'Intel Control Library (IGCL) (Arc/Xe clocks, power, temps)',
    fallbackCollector: 'LHM Intel provider / Intel PresentMon / DXGI',
    precision: 'hardware_sensor',
    installHint: 'winget install Intel.PresentMon',
    officialUrl: 'https://github.com/GameTechDev/PresentMon/releases/latest',
  },
  {
    id: 'win-baseline',
    os: 'Windows',
    configLabel: 'Windows Standard User (No Driver)',
    vendorTag: 'All PCs',
    primaryCollector: 'sysinfo + Win32 PDH (dynamic Turbo GHz, Disk R/W)',
    fallbackCollector: 'Basic OS memory, network & volume telemetry',
    precision: 'os_counter',
    installHint: 'Built in — zero install or admin rights needed',
    officialUrl: 'https://learn.microsoft.com/en-us/windows/win32/perfctrs/performance-counters-portal',
  },
  {
    id: 'mac-apple',
    os: 'macOS',
    configLabel: 'macOS + Apple Silicon (M1–M4)',
    vendorTag: 'Apple ARM64',
    primaryCollector: 'IOHIDEventSystem / IOReport (macmon die temps & W)',
    fallbackCollector: 'sysctl + Mach host_processor_info / vm_statistics64',
    precision: 'hardware_sensor',
    installHint: 'brew install vladkens/tap/macmon',
    officialUrl: 'https://github.com/vladkens/macmon',
  },
  {
    id: 'mac-intel',
    os: 'macOS',
    configLabel: 'macOS + Intel CPU / AMD GPU',
    vendorTag: 'x86_64 Mac',
    primaryCollector: 'AppleSMC (iSMC / osx-cpu-temp) + IOAccelerator',
    fallbackCollector: 'sysctl + IOPMrootDomain battery/thermal state',
    precision: 'hardware_sensor',
    installHint: 'brew install osx-cpu-temp',
    officialUrl: 'https://github.com/lavoiesl/osx-cpu-temp',
  },
  {
    id: 'linux-cpu',
    os: 'Linux',
    configLabel: 'Linux + Root / cap_sys_rawio',
    vendorTag: 'coretemp / k10temp / zenpower',
    primaryCollector: 'sysfs hwmon + intel-rapl (live microjoules → Watts)',
    fallbackCollector: 'hwmon temps & fan RPM without RAPL energy counters',
    precision: 'hardware_sensor',
    installHint: 'sudo apt install -y lm-sensors nvme-cli && sudo sensors-detect --auto',
    officialUrl: 'https://github.com/lm-sensors/lm-sensors',
  },
  {
    id: 'linux-nvidia',
    os: 'Linux',
    configLabel: 'Linux + NVIDIA GPU',
    vendorTag: 'PCI 0x10DE',
    primaryCollector: 'Dynamic libnvidia-ml.so.1 (NVML)',
    fallbackCollector: 'nvidia-smi --query-gpu CSV poller',
    precision: 'hardware_sensor',
    installHint: 'sudo apt install -y nvidia-utils-550',
    officialUrl: 'https://www.nvidia.com/drivers',
  },
  {
    id: 'linux-amd-intel',
    os: 'Linux',
    configLabel: 'Linux + AMD / Intel GPU',
    vendorTag: 'amdgpu / i915 / xe',
    primaryCollector: '/sys/class/drm/card*/device/ + hwmon',
    fallbackCollector: 'DRM gpu_busy_percent, mem_info_vram_used & MangoHud',
    precision: 'hardware_sensor',
    installHint: 'sudo apt install -y mangohud intel-gpu-tools',
    officialUrl: 'https://github.com/flightlessmango/MangoHud',
  },
];

export function filterCapabilityMatrix(query: string, osFilter: 'All' | 'Windows' | 'macOS' | 'Linux' = 'All'): RoutingMatrixRow[] {
  const q = query.trim().toLowerCase();
  return GLOBAL_ROUTING_MATRIX.filter((row) => {
    if (osFilter !== 'All' && row.os !== osFilter) return false;
    if (!q) return true;
    return (
      row.configLabel.toLowerCase().includes(q) ||
      row.vendorTag.toLowerCase().includes(q) ||
      row.primaryCollector.toLowerCase().includes(q) ||
      row.fallbackCollector.toLowerCase().includes(q) ||
      row.installHint.toLowerCase().includes(q) ||
      row.os.toLowerCase().includes(q)
    );
  });
}

export function formatPrecisionLabel(precision?: string): { label: string; isHardware: boolean } {
  switch (precision) {
    case 'hardware_sensor':
      return { label: 'HW Sensor', isHardware: true };
    case 'os_counter':
      return { label: 'OS Counter', isHardware: false };
    case 'os_estimate':
      return { label: 'OS Estimate', isHardware: false };
    default:
      return { label: 'Not Exposed', isHardware: false };
  }
}

const ONBOARDING_STORAGE_KEY = 'statdeck_onboarding_v1_done';

export function hasCompletedOnboarding(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(ONBOARDING_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markOnboardingDone(accuracyFeedback?: 'accurate' | 'needs_help' | 'skipped'): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ONBOARDING_STORAGE_KEY, '1');
    if (accuracyFeedback) {
      window.localStorage.setItem('statdeck_onboarding_feedback', accuracyFeedback);
    }
  } catch {
    // Ignore storage quota errors
  }
}
