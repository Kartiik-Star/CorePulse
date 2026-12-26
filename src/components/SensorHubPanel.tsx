import { useEffect, useMemo, useState } from 'react';
import { Check, CheckCircle2, Copy, Cpu, Download, ExternalLink, Play, RefreshCw, Search, Wrench } from 'lucide-react';
import type { HardwareSnapshot } from '../types';
import { filterCapabilityMatrix } from '../utils/capabilityMatrix';
import {
  fetchHardwareSensorHub,
  launchPawnioInstaller,
  launchSensorHelper,
  openExternalUrl,
  type HardwareSensorHubReport,
  type SensorToolEntry,
} from '../utils/nativeTelemetry';

interface SensorHubPanelProps {
  snapshot: HardwareSnapshot;
}

function buildPlatformPreviewTools(snapshot: HardwareSnapshot): SensorToolEntry[] {
  if (snapshot.platform === 'windows') {
    const tools: SensorToolEntry[] = [
      {
        id: 'win-pdh',
        name: 'Win32 PDH Live Counters',
        component: 'CPU Turbo GHz · Disk R/W · Network',
        license: 'Built-in OS',
        status: 'active',
        detail: 'Built into StatDeck with zero drivers for live Turbo clock % and physical disk bytes/sec.',
        detectedPath: 'pdh.dll',
        downloadUrl: 'https://learn.microsoft.com/en-us/windows/win32/perfctrs/performance-counters-portal',
        oneLineCmd: '',
        steps: ['Built in — works automatically on Windows 11.'],
        unlocksTemps: false,
      },
      {
        id: 'win-lhm',
        name: 'LibreHardwareMonitor (Local Sensor Bridge)',
        component: `${snapshot.cpuVendor} CPU Die Temp · Power W · NVMe · Fan RPM`,
        license: 'MPL-2.0 (Open Source)',
        status: 'missing',
        detail: 'Recommended optional open-source sensor bridge. StatDeck auto-connects on 127.0.0.1:8085.',
        detectedPath: null,
        downloadUrl: 'https://github.com/LibreHardwareMonitor/LibreHardwareMonitor/releases/latest',
        oneLineCmd: 'winget install --id LibreHardwareMonitor.LibreHardwareMonitor -e',
        steps: [
          'Install LibreHardwareMonitor using winget or GitHub Releases.',
          'Open it as Administrator → Options → Remote Web Server → Run (port 8085).',
          'StatDeck automatically streams real CPU temp, W, NVMe temp, and fan RPM.',
        ],
        unlocksTemps: true,
      },
      {
        id: 'win-pawnio',
        name: 'PawnIO Signed Sensor Driver',
        component: 'Modern Signed MSR / SuperIO Driver',
        license: 'GPL-2.0-or-later · namazso',
        status: 'missing',
        detail: 'Official signed driver by namazso (GPL-2.0-or-later, github.com/namazso/PawnIO) used by LibreHardwareMonitor & FanControl.',
        detectedPath: null,
        downloadUrl: 'https://pawnio.eu/',
        oneLineCmd: 'winget install --id namazso.PawnIO -e',
        steps: ['Install PawnIO with winget or from pawnio.eu for Defender-friendly hardware access.'],
        unlocksTemps: true,
      },
      {
        id: 'win-presentmon',
        name: 'Intel PresentMon (Open Source)',
        component: 'FPS · 1% Low · Frame-Time Telemetry',
        license: 'MIT (Intel)',
        status: 'missing',
        detail: 'Optional MIT-licensed ETW frame pacing collector (zero game DLL hooks).',
        detectedPath: null,
        downloadUrl: 'https://github.com/GameTechDev/PresentMon/releases/latest',
        oneLineCmd: 'winget install --id Intel.PresentMon -e',
        steps: ['Install Intel PresentMon via winget for Intel Arc/iGPU & frame-time diagnostics.'],
        unlocksTemps: false,
      },
    ];
    return tools;
  }

  if (snapshot.platform === 'linux') {
    return [
      {
        id: 'linux-hwmon',
        name: 'Linux Kernel hwmon & sysfs',
        component: 'CPU Die Temp · NVMe · Fan RPM · AMD/Intel GPU',
        license: 'Built-in Kernel',
        status: 'active',
        detail: 'Direct kernel reads (/sys/class/hwmon & /sys/class/drm) with zero drivers.',
        detectedPath: '/sys/class/hwmon',
        downloadUrl: 'https://github.com/lm-sensors/lm-sensors',
        oneLineCmd: '',
        steps: ['Works automatically out of the box on Linux.'],
        unlocksTemps: true,
      },
      {
        id: 'linux-lm-sensors',
        name: 'lm-sensors + nvme-cli',
        component: 'Extra Motherboard & NVMe Chips',
        license: 'GPL / Open Source',
        status: 'missing',
        detail: 'Detects additional motherboard voltage, temperature, and fan controllers.',
        detectedPath: null,
        downloadUrl: 'https://github.com/lm-sensors/lm-sensors',
        oneLineCmd: 'sudo apt install -y lm-sensors nvme-cli && sudo sensors-detect --auto',
        steps: ['Run the command above (or scripts/setup-linux-sensors.sh) once.'],
        unlocksTemps: true,
      },
      {
        id: 'linux-mangohud',
        name: 'MangoHud',
        component: 'Vulkan / OpenGL In-Game FPS HUD',
        license: 'MIT',
        status: 'missing',
        detail: 'Best MIT-licensed native Linux FPS & frame-time overlay.',
        detectedPath: null,
        downloadUrl: 'https://github.com/flightlessmango/MangoHud',
        oneLineCmd: 'sudo apt install -y mangohud',
        steps: ['Install MangoHud and launch games with mangohud %command%.'],
        unlocksTemps: false,
      },
    ];
  }

  return [
    {
      id: 'mac-sysctl',
      name: 'macOS sysctl & pmset',
      component: 'CPU Load · Unified Memory · Battery',
      license: 'Built-in OS',
      status: 'active',
      detail: 'Native read-only macOS telemetry with zero sudo.',
      detectedPath: '/usr/sbin/sysctl',
      downloadUrl: 'https://github.com/Kartiik-Star/StatDeck',
      oneLineCmd: '',
      steps: ['Works automatically on macOS Apple Silicon and Intel.'],
      unlocksTemps: false,
    },
    {
      id: 'mac-helper',
      name: snapshot.platform === 'macos-arm' ? 'macmon (Apple Silicon MIT)' : 'osx-cpu-temp (Intel Mac MIT)',
      component: snapshot.platform === 'macos-arm' ? 'M1–M4 CPU/GPU Temp & Power (No Sudo)' : 'Intel Mac SMC CPU Temp',
      license: 'MIT',
      status: 'missing',
      detail: 'StatDeck auto-detects this open-source Homebrew helper for real die temperatures.',
      detectedPath: null,
      downloadUrl:
        snapshot.platform === 'macos-arm'
          ? 'https://github.com/vladkens/macmon'
          : 'https://github.com/lavoiesl/osx-cpu-temp',
      oneLineCmd: snapshot.platform === 'macos-arm' ? 'brew install vladkens/tap/macmon' : 'brew install osx-cpu-temp',
      steps: ['Install via Homebrew — StatDeck picks it up automatically.'],
      unlocksTemps: true,
    },
  ];
}

export function SensorHubPanel({ snapshot }: SensorHubPanelProps) {
  const isNative = snapshot.isNative === true;
  const [report, setReport] = useState<HardwareSensorHubReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [launchNotice, setLaunchNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [launching, setLaunching] = useState(false);
  const [showMatrix, setShowMatrix] = useState(false);
  const [matrixQuery, setMatrixQuery] = useState('');

  const matrixRows = useMemo(() => filterCapabilityMatrix(matrixQuery), [matrixQuery]);

  const handleLaunchLhm = async () => {
    setLaunching(true);
    setLaunchNotice(null);
    const res = await launchSensorHelper();
    setLaunchNotice({
      ok: res.ok,
      text: res.ok
        ? 'LibreHardwareMonitor started. Enable Options → Remote Web Server → Run (port 8085), then click Re-scan.'
        : res.message,
    });
    setLaunching(false);
    if (res.ok) {
      window.setTimeout(() => void refresh(), 2500);
    }
  };

  const refresh = async () => {
    if (!isNative) return;
    setLoading(true);
    const data = await fetchHardwareSensorHub();
    if (data) setReport(data);
    setLoading(false);
  };

  useEffect(() => {
    if (isNative) void refresh();
  }, [isNative]);

  const tools = isNative && report ? report.tools : buildPlatformPreviewTools(snapshot);
  const stackLabel =
    isNative && report
      ? report.detectedStack
      : `${snapshot.cpuVendor} CPU · ${snapshot.gpus[0]?.name ? snapshot.gpus[0].name.split(' ')[0] : 'Integrated'} GPU`;

  const copyCommand = async (id: string, cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  return (
    <section className="bg-white rounded-xl border border-[#DCE3EC] p-4 space-y-3.5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Cpu className="w-4 h-4 text-[#0B3F7A] shrink-0" aria-hidden="true" />
            <h3 className="text-[13.5px] font-bold text-[#0E1D30]">
              Hardware-Aware Sensor Hub
            </h3>
            <span className="text-[11px] font-mono font-semibold text-[#0B3F7A]">
              {stackLabel}
            </span>
          </div>
          <p className="text-[11.5px] text-[#64748B] mt-0.5">
            {isNative
              ? 'StatDeck detects your CPU and GPU vendors and automatically activates the best open-source sensor backend available on this PC.'
              : 'Preview of the open-source sensor backends StatDeck auto-detects per OS and vendor in the desktop app.'}
          </p>
        </div>

        {isNative && (
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D4DCE6] bg-[#F8FAFC] hover:bg-white text-[11.5px] font-semibold text-[#0E1D30] cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Re-scan
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {tools.map((tool) => {
          const badgeClass =
            tool.status === 'active'
              ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
              : tool.status === 'installed'
                ? 'text-sky-700 bg-sky-50 border-sky-200'
                : 'text-slate-600 bg-slate-50 border-slate-200';
          const badgeLabel =
            tool.status === 'active' ? 'Active' : tool.status === 'installed' ? 'Installed' : 'Optional';

          return (
            <div
              key={tool.id}
              className="rounded-lg border border-[#DCE3EC] bg-[#F9FBFD] p-3.5 flex flex-col justify-between gap-2.5"
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-bold text-[#0E1D30] flex items-center gap-1.5">
                      {tool.status === 'active' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                      ) : (
                        <Wrench className="w-3.5 h-3.5 text-[#64748B] shrink-0" aria-hidden="true" />
                      )}
                      <span className="truncate">{tool.name}</span>
                    </div>
                    <div className="text-[11px] text-[#64748B] mt-0.5">
                      {tool.component} · <span className="font-mono">{tool.license}</span>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 text-[10.5px] font-semibold rounded border shrink-0 ${badgeClass}`}
                  >
                    {badgeLabel}
                  </span>
                </div>

                <p className="text-[11.5px] text-[#475569] leading-relaxed">{tool.detail}</p>

                {tool.oneLineCmd && tool.status !== 'active' && (
                  <div className="flex items-center gap-2 rounded-md border border-[#DCE3EC] bg-white px-2.5 py-1.5">
                    <code className="text-[10.5px] font-mono text-[#0E1D30] truncate flex-1">
                      {tool.oneLineCmd}
                    </code>
                    <button
                      type="button"
                      onClick={() => void copyCommand(tool.id, tool.oneLineCmd)}
                      className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#0B3F7A] hover:underline whitespace-nowrap cursor-pointer shrink-0"
                    >
                      {copiedId === tool.id ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" aria-hidden="true" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>

              {launchNotice && tool.id === 'win-lhm' && (
                <p
                  className={`text-[11px] rounded-md px-2.5 py-1.5 border ${
                    launchNotice.ok
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-amber-50 border-amber-200 text-amber-800'
                  }`}
                >
                  {launchNotice.text}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#E6ECF3]">
                <span className="text-[10.5px] text-[#64748B] truncate max-w-[60%]">
                  {tool.steps[0]}
                </span>
                <div className="flex items-center gap-2.5 shrink-0">
                  {tool.id === 'win-pawnio' && isNative && tool.status !== 'active' && (
                    <button
                      type="button"
                      onClick={() => void launchPawnioInstaller().then(() => window.setTimeout(() => void refresh(), 2500))}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#0E1D30] hover:bg-[#19304D] text-white text-[10.5px] font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <Download className="w-3 h-3" aria-hidden="true" />
                      Install PawnIO
                    </button>
                  )}
                  {tool.id === 'win-lhm' && isNative && tool.status === 'installed' && (
                    <button
                      type="button"
                      onClick={() => void handleLaunchLhm()}
                      disabled={launching}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#0B3F7A] hover:bg-[#1652A8] text-white text-[10.5px] font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60"
                    >
                      <Play className="w-3 h-3" aria-hidden="true" />
                      {launching ? 'Starting…' : 'Launch LHM'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void openExternalUrl(tool.downloadUrl)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0B3F7A] hover:underline whitespace-nowrap cursor-pointer shrink-0"
                  >
                    Official Source
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Expandable Searchable Global Sensor & GPU Matrix */}
      <div className="pt-2 border-t border-[#E6ECF3] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowMatrix((v) => !v)}
            className="text-[11.5px] font-semibold text-[#0B3F7A] hover:underline cursor-pointer"
          >
            {showMatrix ? 'Hide Complete Sensor & GPU Matrix ▲' : 'Browse & Search Complete Sensor & GPU Matrix (All PCs) ▼'}
          </button>
          <span className="text-[10.5px] text-[#64748B] font-mono">
            Win · macOS · Linux · NVIDIA · AMD · Intel · Apple
          </span>
        </div>

        {showMatrix && (
          <div className="space-y-2">
            <div className="relative max-w-[360px]">
              <Search className="w-3.5 h-3.5 text-[#8A97A8] absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="search"
                value={matrixQuery}
                onChange={(e) => setMatrixQuery(e.target.value)}
                placeholder="Search PawnIO, NVML, ADL, IGCL, hwmon, macmon…"
                className="w-full rounded-lg border border-[#D4DCE6] bg-white pl-8 pr-3 py-1.5 text-[11.5px] text-[#0E1D30] outline-none focus:border-[#1652A8]"
              />
            </div>
            <div className="border border-[#DCE3EC] rounded-lg overflow-x-auto">
              <table className="w-full text-left border-collapse text-[11.5px] min-w-[620px]">
                <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[10.5px] font-semibold text-[#5B6B7F]">
                  <tr>
                    <th className="py-2 px-3">OS / Hardware Config</th>
                    <th className="py-2 px-3">Primary Collector</th>
                    <th className="py-2 px-3">Automatic Fallback</th>
                    <th className="py-2 px-3">Tag</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F6]">
                  {matrixRows.map((r) => (
                    <tr key={r.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-2 px-3">
                        <div className="font-semibold text-[#0E1D30]">{r.configLabel}</div>
                        <div className="text-[10px] font-mono text-[#64748B]">{r.vendorTag}</div>
                      </td>
                      <td className="py-2 px-3 text-[#0B3F7A] font-medium">{r.primaryCollector}</td>
                      <td className="py-2 px-3 text-[#475569]">{r.fallbackCollector}</td>
                      <td className="py-2 px-3 font-mono text-[10px] text-[#64748B]">{r.precision}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
