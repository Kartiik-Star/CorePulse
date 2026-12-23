import { useMemo, useState } from 'react';
import { Check, Copy, Download, Search } from 'lucide-react';
import type { HardwarePresetId, SystemSpecInfo } from '../types';
import { formatSpecsForClipboard, getSystemSpecs } from '../utils/telemetry';

interface SystemInfoViewProps {
  presetId: HardwarePresetId;
  isAdmin: boolean;
  safeMode: boolean;
  nativeSpecs?: SystemSpecInfo | null;
}

export function SystemInfoView({ presetId, isAdmin, safeMode, nativeSpecs }: SystemInfoViewProps) {
  const [copied, setCopied] = useState(false);
  const [query, setQuery] = useState('');
  const specs = nativeSpecs ?? getSystemSpecs(presetId, isAdmin, safeMode);

  const groups = useMemo<Array<{ title: string; rows: Array<[string, string]> }>>(
    () => [
      {
        title: 'Processor & Cache',
        rows: [
          ['Processor', specs.cpuName],
          ['Topology', specs.cpuTopology],
          ['Socket / Package', specs.cpuSocket],
          ['Stepping / Process', specs.cpuStepping],
          ['Cache Hierarchy', specs.cpuCache],
          ['Power Envelope', specs.cpuTdp],
          ['Tj. Max Source', specs.cpuTjMax],
        ],
      },
      {
        title: 'Memory & Timings',
        rows: [
          ['Memory Configuration', specs.ramConfig],
          ['Timings & Voltage', specs.ramTimings],
        ],
      },
      {
        title: 'Graphics & Display',
        rows: [
          ['Graphics Adapters', specs.gpuSummary],
          ['Bus / Driver', specs.gpuLink],
          ['Primary Display', specs.displaySummary],
        ],
      },
      {
        title: 'Motherboard, Firmware & Security',
        rows: [
          ['Board / Model', specs.motherboard],
          ['BIOS / Bootloader', specs.biosVersion],
          ['Security & Boot', specs.securityFlags],
        ],
      },
      {
        title: 'Storage, Network & Audio',
        rows: [
          ['Primary Storage', specs.storageSummary],
          ['SMART Health', specs.storageHealth],
          ['Network Interfaces', specs.networkSummary],
          ['Audio Subsystem', specs.audioSummary],
        ],
      },
      {
        title: 'Power, OS & Sensor Backend',
        rows: [
          ['Operating System', `${specs.osName} (${specs.osBuild})`],
          ['Architecture', specs.architecture],
          ['Power Profile', specs.powerProfile],
          ['Battery Health', specs.batteryHealth],
          ['Native Sensor API', specs.driverBackend],
          ['Privilege Level', specs.elevationStatus],
          ['Anti-Cheat Safe Mode', specs.antiCheatMode],
        ],
      },
    ],
    [specs],
  );

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return groups;
    return groups
      .map((g) => ({
        title: g.title,
        rows: g.rows.filter(([k, v]) => k.toLowerCase().includes(q) || v.toLowerCase().includes(q)),
      }))
      .filter((g) => g.rows.length > 0);
  }, [groups, query]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formatSpecsForClipboard(specs));
    } catch {
      // Clipboard fallback ignored in restricted frames
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(specs, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const targetSlug = nativeSpecs ? specs.platform : presetId;
    a.download = `corepulse-specs-${targetSlug}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[18px] font-bold text-[#0E1D30]">Full System Inspector</h2>
          <p className="text-[12px] text-[#64748B] mt-0.5">
            Every key hardware, firmware, memory timing, SMART storage, display, battery, and sensor detail in one searchable view.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px]">
            <Search className="w-4 h-4 text-[#8A97A8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter specs (e.g. NVMe, CL30)…"
              className="w-full rounded-lg border border-[#D4DCE6] bg-white pl-9 pr-3 py-2 text-[12px] text-[#0E1D30] placeholder:text-[#94A3B8] outline-none focus:border-[#1652A8]"
            />
          </div>
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D4DCE6] bg-white text-[#0E1D30] text-xs font-semibold hover:bg-[#F4F7FB] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            JSON
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0E1D30] text-white text-xs font-semibold hover:bg-[#1A3150] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied Specs' : 'Copy Report'}
          </button>
        </div>
      </div>

      {filteredGroups.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#DCE3EC] py-12 text-center text-xs text-[#64748B]">
          No specification fields match “{query}”.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredGroups.map((group) => (
            <section key={group.title} className="bg-white rounded-xl border border-[#DCE3EC] overflow-hidden">
              <div className="px-5 py-3 bg-[#F8FAFC] border-b border-[#E2E8F0]">
                <h3 className="text-[12px] font-bold text-[#334155]">{group.title}</h3>
              </div>
              <dl className="divide-y divide-[#EEF2F6]">
                {group.rows.map(([label, value]) => (
                  <div key={label} className="grid grid-cols-1 sm:grid-cols-12 gap-1 px-5 py-3 text-[12.5px]">
                    <dt className="sm:col-span-4 font-semibold text-[#5B6B7F]">{label}</dt>
                    <dd className="sm:col-span-8 text-[#0E1D30] font-mono tabular-nums break-words">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
