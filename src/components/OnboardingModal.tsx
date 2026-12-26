import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Cpu,
  ExternalLink,
  Layers,
  Search,
  ShieldCheck,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Wrench,
  X,
} from 'lucide-react';
import type { HardwareSnapshot } from '../types';
import {
  filterCapabilityMatrix,
  formatPrecisionLabel,
  markOnboardingDone,
} from '../utils/capabilityMatrix';
import {
  fetchCapabilityProfile,
  openExternalUrl,
  type CapabilityProfile,
} from '../utils/nativeTelemetry';

interface OnboardingModalProps {
  open: boolean;
  snapshot: HardwareSnapshot;
  onClose: (nextTab?: 'overlay' | 'sensors') => void;
}

type Step = 0 | 1 | 2 | 3;

const STEP_TITLES = [
  '1. Hardware Probe',
  '2. Verify Your Data',
  '3. Quick Tour & Overlay',
  '4. Global PC Matrix',
];

export function OnboardingModal({ open, snapshot, onClose }: OnboardingModalProps) {
  const isNative = snapshot.isNative === true;
  const [step, setStep] = useState<Step>(0);
  const [profile, setProfile] = useState<CapabilityProfile | null>(null);
  const [feedback, setFeedback] = useState<'accurate' | 'needs_help' | null>(null);
  const [matrixQuery, setMatrixQuery] = useState('');
  const [osFilter, setOsFilter] = useState<'All' | 'Windows' | 'macOS' | 'Linux'>('All');

  useEffect(() => {
    if (!open) return;
    setStep(0);
    setFeedback(null);
    if (isNative) {
      void fetchCapabilityProfile().then((p) => {
        if (p) setProfile(p);
      });
    }
  }, [open, isNative]);

  const filteredMatrix = useMemo(
    () => filterCapabilityMatrix(matrixQuery, osFilter),
    [matrixQuery, osFilter],
  );

  if (!open) return null;

  const finish = (choice: 'accurate' | 'needs_help' | 'skipped', nextTab?: 'overlay' | 'sensors') => {
    markOnboardingDone(choice);
    onClose(nextTab);
  };

  const primaryGpu = snapshot.gpus[0] ?? null;
  const cpuPrecision = formatPrecisionLabel(snapshot.cpuTempAvailable === false ? 'os_counter' : 'hardware_sensor');
  const gpuPrecision = formatPrecisionLabel(
    primaryGpu && (!isNative || snapshot.gpuTempAvailable) ? 'hardware_sensor' : 'os_counter',
  );

  const recommendedSetup =
    snapshot.platform === 'windows'
      ? {
          title: 'Unlock full CPU temp, wattage & fan RPM on Windows',
          cmd: 'winget install namazso.PawnIO && winget install LibreHardwareMonitor.LibreHardwareMonitor',
          url: 'https://github.com/LibreHardwareMonitor/LibreHardwareMonitor/releases/latest',
          note: 'Open LibreHardwareMonitor as Admin → Options → Remote Web Server → Run (port 8085). StatDeck auto-connects.',
        }
      : snapshot.platform === 'linux'
        ? {
            title: 'Enable extra motherboard & NVMe sensors on Linux',
            cmd: 'sudo apt install -y lm-sensors nvme-cli mangohud && sudo sensors-detect --auto',
            url: 'https://github.com/lm-sensors/lm-sensors',
            note: 'Linux hwmon works out of the box; lm-sensors detects extra SuperIO fan & voltage chips.',
          }
        : {
            title: 'Unlock die temperatures on macOS (MIT open source)',
            cmd: snapshot.platform === 'macos-arm' ? 'brew install vladkens/tap/macmon' : 'brew install osx-cpu-temp',
            url: snapshot.platform === 'macos-arm' ? 'https://github.com/vladkens/macmon' : 'https://github.com/lavoiesl/osx-cpu-temp',
            note: 'StatDeck auto-detects the Homebrew helper on next poll with zero sudo required on Apple Silicon.',
          };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="StatDeck setup and hardware verification"
    >
      <div className="w-full max-w-[780px] max-h-[90vh] flex flex-col rounded-2xl bg-white border border-[#DCE3EC] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-[#0E1D30] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Sparkles className="w-5 h-5 text-sky-400 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2 className="text-[15px] font-bold leading-tight truncate">
                Welcome to StatDeck — Setup &amp; Accuracy Check
              </h2>
              <p className="text-[11.5px] text-slate-300 truncate">
                3-step hardware probe · Verify live readings · Search every PC config
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => finish('skipped')}
              className="px-2.5 py-1.5 rounded-lg text-[11.5px] font-semibold text-slate-200 hover:bg-white/10 cursor-pointer"
            >
              Skip
            </button>
            <button
              type="button"
              onClick={() => finish('skipped')}
              aria-label="Close setup wizard"
              className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Stepper */}
        <div className="px-5 py-2.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-wrap gap-1.5">
          {STEP_TITLES.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => setStep(idx as Step)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                step === idx
                  ? 'bg-[#0E1D30] text-white'
                  : idx < step
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'text-[#64748B] hover:text-[#0E1D30]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {step === 0 && (
            <div className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="rounded-xl border border-[#DCE3EC] bg-[#F8FAFC] p-3">
                  <div className="text-[10.5px] font-semibold text-[#64748B]">1. OS &amp; Privilege</div>
                  <div className="text-[13px] font-bold text-[#0E1D30] mt-1">
                    {profile ? `${profile.os} · ${profile.arch}` : snapshot.osLabel}
                  </div>
                  <div className="text-[11px] text-[#475569] mt-0.5 font-mono">
                    {profile ? `${profile.elevation} · ${profile.virtualization}` : 'Read-only telemetry'}
                  </div>
                </div>

                <div className="rounded-xl border border-[#DCE3EC] bg-[#F8FAFC] p-3">
                  <div className="text-[10.5px] font-semibold text-[#64748B]">2. CPU Silicon</div>
                  <div className="text-[13px] font-bold text-[#0E1D30] mt-1 truncate">{snapshot.cpuShortName}</div>
                  <div className="text-[11px] text-[#475569] mt-0.5 font-mono">
                    {profile ? profile.cpuVendorId : snapshot.cpuVendor}
                  </div>
                </div>

                <div className="rounded-xl border border-[#DCE3EC] bg-[#F8FAFC] p-3">
                  <div className="text-[10.5px] font-semibold text-[#64748B]">3. GPU PCI Scan</div>
                  <div className="text-[13px] font-bold text-[#0E1D30] mt-1 truncate">
                    {primaryGpu ? primaryGpu.name : 'Integrated Display'}
                  </div>
                  <div className="text-[11px] text-[#475569] mt-0.5 font-mono">
                    {profile && profile.gpuDevices[0]
                      ? `${profile.gpuDevices[0].vendorId} (${profile.gpuDevices[0].vendorName})`
                      : 'Auto-detected'}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#DCE3EC] p-3.5 space-y-2">
                <div className="flex items-center gap-2 text-[12.5px] font-bold text-[#0E1D30]">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                  Zero Hard-Linked Drivers — Dynamic Runtime Loading
                </div>
                <p className="text-[12px] text-[#475569] leading-relaxed">
                  StatDeck probes vendor libraries (
                  <code className="font-mono text-[11px] text-[#0E1D30]">nvml.dll</code>,{' '}
                  <code className="font-mono text-[11px] text-[#0E1D30]">atiadlxx.dll</code>,{' '}
                  <code className="font-mono text-[11px] text-[#0E1D30]">ControlLib.dll</code>,{' '}
                  <code className="font-mono text-[11px] text-[#0E1D30]">libnvidia-ml.so.1</code>,{' '}
                  <code className="font-mono text-[11px] text-[#0E1D30]">hwmon</code>,{' '}
                  <code className="font-mono text-[11px] text-[#0E1D30]">macmon</code>
                  ) at runtime with safe fallback chains so it launches reliably even on older or locked-down PCs.
                </p>
                {profile && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {profile.collectorChains.map((c) => (
                      <div key={c.subsystem} className="rounded-lg border border-[#DCE3EC] bg-[#F8FAFC] px-2.5 py-1.5 text-[11px]">
                        <span className="font-semibold text-[#0E1D30] capitalize">{c.subsystem}:</span>{' '}
                        <span className="font-mono text-[#0B3F7A]">{c.activeSource}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-3.5">
              <p className="text-[12.5px] text-[#475569]">
                Check the live numbers StatDeck detected on your machine right now. Does everything look right?
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-[#DCE3EC] p-3.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-[#64748B]">Processor</div>
                    <div className="text-[13px] font-bold text-[#0E1D30] truncate">{snapshot.cpuShortName}</div>
                    <div className="text-[11.5px] font-mono text-[#475569]">
                      {snapshot.cpuLoadPct}% · {snapshot.cpuClockGhz.toFixed(2)} GHz
                    </div>
                  </div>
                  <span className={`px-2 py-0.5 text-[10px] font-semibold rounded border shrink-0 ${cpuPrecision.isHardware ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-sky-50 text-sky-700 border-sky-200'}`}>
                    {cpuPrecision.label}
                  </span>
                </div>

                <div className="rounded-xl border border-[#DCE3EC] p-3.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-[#64748B]">Memory (RAM)</div>
                    <div className="text-[13px] font-bold text-[#0E1D30]">
                      {snapshot.memory.usedGb.toFixed(1)} / {snapshot.memory.totalGb} GB
                    </div>
                    <div className="text-[11.5px] font-mono text-[#475569]">{snapshot.memory.loadPct}% in use</div>
                  </div>
                  <span className="px-2 py-0.5 text-[10px] font-semibold rounded border bg-sky-50 text-sky-700 border-sky-200 shrink-0">
                    OS Counter
                  </span>
                </div>

                <div className="rounded-xl border border-[#DCE3EC] p-3.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-[#64748B]">Graphics (GPU)</div>
                    <div className="text-[13px] font-bold text-[#0E1D30] truncate">
                      {primaryGpu ? primaryGpu.name : 'Integrated Display'}
                    </div>
                    <div className="text-[11.5px] font-mono text-[#475569]">
                      {primaryGpu && primaryGpu.tempC > 0
                        ? `${Math.round(primaryGpu.tempC)}°C · ${primaryGpu.loadPct}% · ${primaryGpu.powerW}W`
                        : 'Basic OS adapter'}
                    </div>
                  </div>
                  <span className={`px-2 py-0.5 text-[10px] font-semibold rounded border shrink-0 ${gpuPrecision.isHardware ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-sky-50 text-sky-700 border-sky-200'}`}>
                    {gpuPrecision.label}
                  </span>
                </div>

                <div className="rounded-xl border border-[#DCE3EC] p-3.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-[#64748B]">Storage &amp; I/O</div>
                    <div className="text-[13px] font-bold text-[#0E1D30]">
                      {snapshot.disks?.length ?? 1} volume(s) active
                    </div>
                    <div className="text-[11.5px] font-mono text-[#475569]">
                      R {(snapshot.diskReadMbs ?? 0).toFixed(1)} / W {(snapshot.diskWriteMbs ?? 0).toFixed(1)} MB/s
                    </div>
                  </div>
                  <span className="px-2 py-0.5 text-[10px] font-semibold rounded border bg-sky-50 text-sky-700 border-sky-200 shrink-0">
                    OS Counter
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setFeedback('accurate');
                    setStep(2);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer"
                >
                  <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                  Yes, this data looks accurate
                </button>
                <button
                  type="button"
                  onClick={() => setFeedback('needs_help')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#D4DCE6] bg-white text-[#0E1D30] text-xs font-semibold hover:bg-[#F8FAFC] cursor-pointer"
                >
                  <ThumbsDown className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                  Some sensors are missing or wrong
                </button>
              </div>

              {feedback === 'needs_help' && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 space-y-2 text-[12px] text-amber-950">
                  <div className="font-bold flex items-center gap-1.5">
                    <Wrench className="w-4 h-4 text-amber-700" aria-hidden="true" />
                    {recommendedSetup.title}
                  </div>
                  <p className="text-[11.5px] leading-relaxed">{recommendedSetup.note}</p>
                  <code className="block rounded-md bg-white border border-amber-200 px-2.5 py-1.5 font-mono text-[10.5px] text-[#0E1D30] break-all">
                    {recommendedSetup.cmd}
                  </code>
                  <div className="flex flex-wrap gap-3 pt-0.5">
                    <button
                      type="button"
                      onClick={() => void openExternalUrl(recommendedSetup.url)}
                      className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-amber-900 underline cursor-pointer"
                    >
                      Open Official Download
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => finish('needs_help', 'sensors')}
                      className="text-[11.5px] font-semibold text-[#0B3F7A] underline cursor-pointer"
                    >
                      Open Sensors &amp; Hub →
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-xl border border-[#DCE3EC] bg-[#F8FAFC] p-3.5 space-y-1.5">
                <Cpu className="w-5 h-5 text-[#0B3F7A]" aria-hidden="true" />
                <div className="text-[13px] font-bold text-[#0E1D30]">Monitor &amp; Sensors</div>
                <p className="text-[11.5px] text-[#475569] leading-relaxed">
                  Watch live CPU Turbo clocks, GPU thermals, RAM, Disk R/W, and Task-Manager-accurate processes. Use <strong>Sensors &amp; Log</strong> to export CSV logs.
                </p>
              </div>
              <div className="rounded-xl border border-[#DCE3EC] bg-[#F8FAFC] p-3.5 space-y-1.5">
                <Search className="w-5 h-5 text-[#0B3F7A]" aria-hidden="true" />
                <div className="text-[13px] font-bold text-[#0E1D30]">Instant Search (⌘K)</div>
                <p className="text-[11.5px] text-[#475569] leading-relaxed">
                  Press <strong>Ctrl+K</strong> (or <strong>⌘K</strong>) anywhere to jump straight to any sensor, benchmark, overlay layout, or setting.
                </p>
              </div>
              <div className="rounded-xl border border-[#DCE3EC] bg-[#F8FAFC] p-3.5 space-y-1.5">
                <Layers className="w-5 h-5 text-[#0B3F7A]" aria-hidden="true" />
                <div className="text-[13px] font-bold text-[#0E1D30]">Floating Overlay &amp; Phone HUD</div>
                <p className="text-[11.5px] text-[#475569] leading-relaxed">
                  Launch a real always-on-top transparent HUD on your desktop, or turn on the live LAN Phone HUD to watch stats from your phone browser.
                </p>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[180px]">
                  <Search className="w-3.5 h-3.5 text-[#8A97A8] absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="search"
                    value={matrixQuery}
                    onChange={(e) => setMatrixQuery(e.target.value)}
                    placeholder="Search any PC config (PawnIO, NVML, Apple Silicon, i915, xe)…"
                    className="w-full rounded-lg border border-[#D4DCE6] bg-white pl-8 pr-3 py-1.5 text-[12px] text-[#0E1D30] outline-none focus:border-[#1652A8]"
                  />
                </div>
                <div className="inline-flex p-0.5 rounded-lg bg-[#E4EAF1]">
                  {(['All', 'Windows', 'macOS', 'Linux'] as const).map((o) => (
                    <button
                      key={o}
                      type="button"
                      onClick={() => setOsFilter(o)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                        osFilter === o ? 'bg-white text-[#0E1D30] shadow-xs' : 'text-[#5B6B7F]'
                      }`}
                    >
                      {o}
                    </button>
                  ))}
                </div>
              </div>

              <div className="border border-[#DCE3EC] rounded-xl overflow-x-auto max-h-[260px]">
                <table className="w-full text-left border-collapse text-[11.5px]">
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] sticky top-0">
                    <tr className="text-[10.5px] font-semibold text-[#5B6B7F]">
                      <th className="py-2 px-3">PC Configuration</th>
                      <th className="py-2 px-3">Primary Collector</th>
                      <th className="py-2 px-3">Automatic Fallback</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF2F6]">
                    {filteredMatrix.map((row) => (
                      <tr key={row.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-2 px-3">
                          <div className="font-semibold text-[#0E1D30]">{row.configLabel}</div>
                          <div className="text-[10px] font-mono text-[#64748B]">{row.vendorTag}</div>
                        </td>
                        <td className="py-2 px-3 text-[#0B3F7A] font-medium">{row.primaryCollector}</td>
                        <td className="py-2 px-3 text-[#475569]">{row.fallbackCollector}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-[#F8FAFC] border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] text-[#64748B]">
            Re-open anytime from <strong>Settings → Run Setup Wizard</strong>
          </div>
          <div className="flex items-center gap-2">
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep((s) => (s - 1) as Step)}
                className="px-3 py-1.5 rounded-lg border border-[#D4DCE6] bg-white text-xs font-semibold text-[#0E1D30] hover:bg-[#F1F5F9] cursor-pointer"
              >
                Back
              </button>
            )}
            {step < 3 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s + 1) as Step)}
                className="inline-flex items-center gap-1 px-4 py-1.5 rounded-lg bg-[#0E1D30] text-white text-xs font-semibold hover:bg-[#19304D] cursor-pointer"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => finish(feedback ?? 'accurate', 'overlay')}
                  className="px-3 py-1.5 rounded-lg border border-[#0B3F7A] text-[#0B3F7A] text-xs font-semibold hover:bg-sky-50 cursor-pointer"
                >
                  Open Overlay Studio
                </button>
                <button
                  type="button"
                  onClick={() => finish(feedback ?? 'accurate')}
                  className="inline-flex items-center gap-1 px-4 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Start Monitoring
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
