import { ArrowUpRight, CheckCircle2, FileDown, HardDrive, MemoryStick, Play, ShieldAlert, TrendingUp, Wifi, Zap } from 'lucide-react';
import type { BrowserBenchResult, PcClassificationOutput } from '../utils/pcClassifier';
import type { IoBenchSnapshot } from '../utils/ioBench';
import { exportBenchmarkPdfReport } from '../utils/pdfReport';

interface FullTestExtrasProps {
  classification: PcClassificationOutput;
  browserResult: BrowserBenchResult | null;
  ioSnapshot: IoBenchSnapshot;
  runningIo: 'ram' | 'ssd' | 'wifi' | 'full' | null;
  machineLabel: string;
  osLabel: string;
  ramGb: number;
  accentHex: string;
  onRunRam: () => void;
  onRunSsd: () => void;
  onRunWifi: () => void;
  onRunFullIo: () => void;
  onNotice: (msg: string) => void;
}

export function FullTestExtras({
  classification,
  browserResult,
  ioSnapshot,
  runningIo,
  machineLabel,
  osLabel,
  ramGb,
  accentHex,
  onRunRam,
  onRunSsd,
  onRunWifi,
  onRunFullIo,
  onNotice,
}: FullTestExtrasProps) {
  const handleExportPdf = async () => {
    try {
      await exportBenchmarkPdfReport({
        machineLabel,
        osLabel,
        ramGb,
        isRealBrowserRun: Boolean(browserResult),
        classification,
        browserResult,
        ioSnapshot,
      });
      onNotice('Exported watermark-free PDF report with CorePulse logo.');
    } catch {
      onNotice('Could not export PDF report in this browser.');
    }
  };

  return (
    <div className="space-y-4">
      {/* Real RAM, SSD & Wi-Fi / Network Speed Test Deck */}
      <section className="bg-white rounded-xl border border-[#DCE3EC] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-[15px] font-bold text-[#0E1D30]">
              RAM, SSD &amp; Wi-Fi Speed Tests
            </h3>
            <p className="text-[11.5px] text-[#64748B] mt-0.5">
              Real browser measurements (zero simulated numbers) · Clearly labeled when sandbox limits apply vs the native desktop app.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={runningIo !== null}
              onClick={onRunFullIo}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D4DCE6] bg-[#F8FAFC] text-[12px] font-semibold text-[#0E1D30] hover:bg-[#E9EEF5] disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              {runningIo === 'full' ? 'Running I/O Tests...' : 'Test RAM + SSD + Wi-Fi'}
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              style={{ backgroundColor: accentHex }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-white text-[12px] font-semibold hover:opacity-95 cursor-pointer whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
              Export PDF Report
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {/* RAM Card */}
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-[13px] text-[#0E1D30]">
                  <MemoryStick className="w-4 h-4 text-[#1652A8]" aria-hidden="true" />
                  <span>RAM Speed</span>
                </div>
                <span className="text-[10.5px] font-mono text-[#64748B]">32 MB Typed</span>
              </div>
              {ioSnapshot.ram ? (
                <div className="space-y-1 font-mono tabular-nums text-[12px]">
                  <div className="flex justify-between">
                    <span className="text-[#64748B] font-sans">Read</span>
                    <strong className="text-[#0E1D30]">{ioSnapshot.ram.readGbps} GB/s</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#64748B] font-sans">Write</span>
                    <strong className="text-[#0E1D30]">{ioSnapshot.ram.writeGbps} GB/s</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#64748B] font-sans">Copy · Latency</span>
                    <strong className="text-[#0E1D30]">{ioSnapshot.ram.copyGbps} GB/s · {ioSnapshot.ram.latencyNs} ns</strong>
                  </div>
                </div>
              ) : (
                <p className="text-[11.5px] text-[#64748B]">Measures sequential read/write/copy bandwidth and pointer-chase latency.</p>
              )}
            </div>
            <button
              type="button"
              disabled={runningIo !== null}
              onClick={onRunRam}
              className="w-full py-1.5 rounded-lg border border-[#D4DCE6] bg-white text-[11.5px] font-semibold text-[#0E1D30] hover:bg-[#EEF2F6] disabled:opacity-50 cursor-pointer"
            >
              {runningIo === 'ram' ? 'Testing RAM...' : 'Run RAM Speed Test'}
            </button>
          </div>

          {/* SSD Card */}
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-[13px] text-[#0E1D30]">
                  <HardDrive className="w-4 h-4 text-[#1F7A4C]" aria-hidden="true" />
                  <span>SSD / Storage</span>
                </div>
                <span className="text-[10.5px] font-mono text-[#64748B]">
                  {ioSnapshot.ssd ? ioSnapshot.ssd.backend : 'OPFS / IDB'}
                </span>
              </div>
              {ioSnapshot.ssd ? (
                <div className="space-y-1 font-mono tabular-nums text-[12px]">
                  <div className="flex justify-between">
                    <span className="text-[#64748B] font-sans">Seq Read</span>
                    <strong className="text-[#0E1D30]">{ioSnapshot.ssd.seqReadMbps.toLocaleString()} MB/s</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#64748B] font-sans">Seq Write</span>
                    <strong className="text-[#0E1D30]">{ioSnapshot.ssd.seqWriteMbps.toLocaleString()} MB/s</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#64748B] font-sans">Random 4K</span>
                    <strong className="text-[#0E1D30]">{ioSnapshot.ssd.random4kIops.toLocaleString()} IOPS</strong>
                  </div>
                </div>
              ) : (
                <p className="text-[11.5px] text-[#64748B]">Writes &amp; reads a 16 MB temporary file using OPFS (or IndexedDB fallback).</p>
              )}
              {ioSnapshot.ssd && <p className="text-[10.5px] text-[#64748B] leading-snug">{ioSnapshot.ssd.note}</p>}
            </div>
            <button
              type="button"
              disabled={runningIo !== null}
              onClick={onRunSsd}
              className="w-full py-1.5 rounded-lg border border-[#D4DCE6] bg-white text-[11.5px] font-semibold text-[#0E1D30] hover:bg-[#EEF2F6] disabled:opacity-50 cursor-pointer"
            >
              {runningIo === 'ssd' ? 'Testing Storage...' : 'Run SSD Speed Test'}
            </button>
          </div>

          {/* Wi-Fi / Network Card */}
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-[13px] text-[#0E1D30]">
                  <Wifi className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
                  <span>Wi-Fi / Network</span>
                </div>
                <span className="text-[10.5px] font-mono text-[#64748B]">
                  {ioSnapshot.wifi ? ioSnapshot.wifi.connectionType : 'RTT Probe'}
                </span>
              </div>
              {ioSnapshot.wifi ? (
                <div className="space-y-1 font-mono tabular-nums text-[12px]">
                  <div className="flex justify-between">
                    <span className="text-[#64748B] font-sans">Ping · Jitter</span>
                    <strong className="text-[#0E1D30]">{ioSnapshot.wifi.pingMs} ms · {ioSnapshot.wifi.jitterMs} ms</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#64748B] font-sans">Throughput</span>
                    <strong className="text-[#0E1D30]">{ioSnapshot.wifi.throughputMbps} Mbps</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#64748B] font-sans">Mode</span>
                    <strong className="text-[#0E1D30] font-sans text-[11px]">{ioSnapshot.wifi.mode}</strong>
                  </div>
                </div>
              ) : (
                <p className="text-[11.5px] text-[#64748B]">Measures real same-origin ping, jitter, and browser link speed (no tracking).</p>
              )}
              {ioSnapshot.wifi && <p className="text-[10.5px] text-[#64748B] leading-snug">{ioSnapshot.wifi.note}</p>}
            </div>
            <button
              type="button"
              disabled={runningIo !== null}
              onClick={onRunWifi}
              className="w-full py-1.5 rounded-lg border border-[#D4DCE6] bg-white text-[11.5px] font-semibold text-[#0E1D30] hover:bg-[#EEF2F6] disabled:opacity-50 cursor-pointer"
            >
              {runningIo === 'wifi' ? 'Probing Network...' : 'Run Wi-Fi Speed Test'}
            </button>
          </div>
        </div>
      </section>

      {/* Deep Power Report: Intel/AMD Equivalents, Best At vs Not Good At, Rigs It Beats, Game FPS & PSU */}
      <section className="bg-white rounded-xl border border-[#DCE3EC] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[15px] font-bold text-[#0E1D30]">
              True Power Breakdown — {classification.truePowerLabel}
            </h3>
            <p className="text-[11.5px] text-[#64748B]">
              Deterministic cross-brand comparison (Intel, AMD &amp; NVIDIA), honest strengths &amp; weak spots, and real rigs ranked below yours.
            </p>
          </div>
          <span className="text-[11px] font-mono font-semibold text-[#475569]">
            Grade {classification.grade} · Top {100 - classification.percentile + 1}%
          </span>
        </div>

        {/* Intel & AMD / NVIDIA Closest Alternatives */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-[12px]">
          <div className="rounded-lg border border-[#E2E8F0] p-3.5 space-y-2">
            <div className="font-bold text-[#0E1D30]">Closest CPU Alternatives (Intel &amp; AMD)</div>
            <div className="flex items-center justify-between gap-2 py-1 border-b border-[#F1F5F9]">
              <span className="font-semibold text-[#1652A8]">Intel</span>
              <span className="font-bold text-[#0E1D30] truncate">{classification.intelCpuAlt.name}</span>
              <span className="font-mono text-[11px] text-[#64748B] shrink-0">CB24 {classification.intelCpuAlt.cb24Multi.toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between gap-2 py-1">
              <span className="font-semibold text-[#B91C1C]">AMD</span>
              <span className="font-bold text-[#0E1D30] truncate">{classification.amdCpuAlt.name}</span>
              <span className="font-mono text-[11px] text-[#64748B] shrink-0">CB24 {classification.amdCpuAlt.cb24Multi.toLocaleString()}</span>
            </div>
          </div>

          <div className="rounded-lg border border-[#E2E8F0] p-3.5 space-y-2">
            <div className="font-bold text-[#0E1D30]">Closest GPU Alternatives (NVIDIA &amp; AMD)</div>
            <div className="flex items-center justify-between gap-2 py-1 border-b border-[#F1F5F9]">
              <span className="font-semibold text-[#1F7A4C]">NVIDIA</span>
              <span className="font-bold text-[#0E1D30] truncate">{classification.nvidiaGpuAlt.name}</span>
              <span className="font-mono text-[11px] text-[#64748B] shrink-0">
                TS {classification.nvidiaGpuAlt.timeSpyGraphics?.toLocaleString() ?? 'N/A'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 py-1">
              <span className="font-semibold text-[#B91C1C]">AMD</span>
              <span className="font-bold text-[#0E1D30] truncate">{classification.amdGpuAlt.name}</span>
              <span className="font-mono text-[11px] text-[#64748B] shrink-0">
                TS {classification.amdGpuAlt.timeSpyGraphics?.toLocaleString() ?? 'N/A'}
              </span>
            </div>
          </div>
        </div>

        {/* Best At vs Not Good At */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-[12px]">
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3.5 space-y-1.5">
            <div className="font-bold text-[#1F7A4C] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              What This PC Is Best At
            </div>
            <ul className="space-y-1 text-[#334155]">
              {classification.bestAt.map((item) => (
                <li key={item} className="leading-snug">· {item}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-lg border border-rose-200 bg-rose-50/40 p-3.5 space-y-1.5">
            <div className="font-bold text-[#B91C1C] flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
              What It Is Not Good At / Watch Out For
            </div>
            <ul className="space-y-1 text-[#334155]">
              {classification.notGoodAt.map((item) => (
                <li key={item} className="leading-snug">· {item}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* Rigs It Beats + Next Upgrade */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 text-[12px]">
          <div className="rounded-lg border border-[#E2E8F0] p-3.5 space-y-2">
            <div className="font-bold text-[#0E1D30] flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-[#1652A8]" aria-hidden="true" />
              Published Rigs Ranked Below Yours
            </div>
            <div className="space-y-1 text-[#475569]">
              <div>
                <strong className="text-[#0E1D30]">CPUs outscored:</strong>{' '}
                {classification.beatenCpus.length > 0
                  ? classification.beatenCpus.map((c) => c.name).join(', ')
                  : 'Currently at entry baseline — room to climb!'}
              </div>
              <div>
                <strong className="text-[#0E1D30]">GPUs outscored:</strong>{' '}
                {classification.beatenGpus.length > 0
                  ? classification.beatenGpus.map((g) => g.name).join(', ')
                  : 'Currently at entry graphics baseline.'}
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-[#E2E8F0] p-3.5 space-y-2">
            <div className="font-bold text-[#0E1D30] flex items-center gap-1.5">
              <ArrowUpRight className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
              Next Meaningful Upgrade Tier
            </div>
            <div className="space-y-1 text-[#475569]">
              <div>
                <strong className="text-[#0E1D30]">CPU step up:</strong>{' '}
                {classification.nextCpuUpgrade
                  ? `${classification.nextCpuUpgrade.name} (CB24 ${classification.nextCpuUpgrade.cb24Multi.toLocaleString()})`
                  : 'Already matching flagship desktop CPUs'}
              </div>
              <div>
                <strong className="text-[#0E1D30]">GPU step up:</strong>{' '}
                {classification.nextGpuUpgrade
                  ? `${classification.nextGpuUpgrade.name} (Time Spy ${classification.nextGpuUpgrade.timeSpyGraphics?.toLocaleString() ?? 'Metal'})`
                  : 'Already matching flagship RTX 4090 class'}
              </div>
            </div>
          </div>
        </div>

        {/* Rule-Based Game FPS Estimator & Power / PSU Guidance */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 text-[12px]">
          <div className="lg:col-span-7 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 grid grid-cols-3 gap-3">
            {classification.gameFpsEstimates.map((est) => (
              <div key={est.label} className="space-y-0.5">
                <div className="text-[10.5px] font-semibold text-[#64748B] truncate">{est.label}</div>
                <div className="font-mono tabular-nums font-bold text-[15px] text-[#0E1D30]">
                  ~{est.estimatedFps} FPS
                </div>
                <div className="text-[10.5px] text-[#475569]">{est.resolution} · {est.experience}</div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-[11px] font-semibold text-[#64748B] flex items-center gap-1">
                <Zap className="w-3.5 h-3.5 text-[#B45309]" aria-hidden="true" />
                Est. Load &amp; PSU Headroom
              </div>
              <div className="font-mono tabular-nums font-bold text-[14.5px] text-[#0E1D30]">
                ~{classification.powerEstimate.estLoadWatts}W load · {classification.powerEstimate.recommendedPsuW}W PSU
              </div>
              <div className="text-[10.5px] text-[#475569]">
                ~{classification.powerEstimate.annualKwh} kWh/yr (~${classification.powerEstimate.estAnnualCostUsd}/yr @ $0.16)
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
