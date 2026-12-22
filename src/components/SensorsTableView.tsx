import { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import type { AppSettings, HardwareSnapshot } from '../types';
import { evaluateThermalAlerts } from '../utils/history';
import { celsiusToFahrenheit, formatTemperature, getThermalVisual } from '../utils/telemetry';

interface SensorsTableViewProps {
  snapshot: HardwareSnapshot;
  settings: AppSettings;
  historyCount: number;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onExportCsv: () => void;
}

type CategoryFilter = 'all' | 'CPU' | 'GPU' | 'Memory' | 'Power';

interface SensorRow {
  id: string;
  category: Exclude<CategoryFilter, 'all'>;
  name: string;
  current: string;
  min: string;
  max: string;
  avg: string;
  status: string;
  statusColor: string;
}

export function SensorsTableView({
  snapshot,
  settings,
  historyCount,
  onUpdateSettings,
  onExportCsv,
}: SensorsTableViewProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('all');

  const alerts = useMemo(
    () => evaluateThermalAlerts(snapshot, settings.alertTempC),
    [snapshot, settings.alertTempC],
  );

  const rows = useMemo<SensorRow[]>(() => {
    const u = settings.tempUnit;
    const list: SensorRow[] = [];

    const pkgVis = getThermalVisual(snapshot.cpuPackageTempC, snapshot.tjMaxC);
    list.push({
      id: 'cpu-pkg-temp',
      category: 'CPU',
      name: `${snapshot.cpuShortName} — Package Temperature`,
      current: formatTemperature(snapshot.cpuPackageTempC, u),
      min: formatTemperature(snapshot.cpuPackageTempStats.min, u),
      max: formatTemperature(snapshot.cpuPackageTempStats.max, u),
      avg: formatTemperature(snapshot.cpuPackageTempStats.avg, u),
      status: pkgVis.label,
      statusColor: pkgVis.textColor,
    });

    list.push({
      id: 'cpu-load',
      category: 'CPU',
      name: `${snapshot.cpuShortName} — Total Utilization`,
      current: `${snapshot.cpuLoadPct}%`,
      min: '—',
      max: '—',
      avg: '—',
      status: snapshot.cpuLoadPct >= 85 ? 'Heavy' : 'Nominal',
      statusColor: snapshot.cpuLoadPct >= 85 ? '#B45309' : '#1F7A4C',
    });

    list.push({
      id: 'cpu-power',
      category: 'Power',
      name: `${snapshot.cpuShortName} — Package Power (RAPL)`,
      current: `${snapshot.cpuPowerW} W`,
      min: '—',
      max: `${snapshot.cpuTdpW} W rated`,
      avg: '—',
      status: snapshot.cpuPowerW > snapshot.cpuTdpW ? 'Turbo' : 'Nominal',
      statusColor: snapshot.cpuPowerW > snapshot.cpuTdpW ? '#0B3F7A' : '#1F7A4C',
    });

    for (const core of snapshot.cores) {
      const vis = getThermalVisual(core.tempC, snapshot.tjMaxC);
      list.push({
        id: core.id,
        category: 'CPU',
        name: `${core.label} — Core Temp (${core.clockGhz.toFixed(1)} GHz · ${core.loadPct}%)`,
        current: formatTemperature(core.tempC, u),
        min: formatTemperature(core.tempStats.min, u),
        max: formatTemperature(core.tempStats.max, u),
        avg: formatTemperature(core.tempStats.avg, u),
        status: vis.label,
        statusColor: vis.textColor,
      });
    }

    for (const gpu of snapshot.gpus) {
      const gVis = getThermalVisual(gpu.tempC, 95);
      list.push({
        id: `${gpu.id}-temp`,
        category: 'GPU',
        name: `${gpu.name} — Core Temperature`,
        current: formatTemperature(gpu.tempC, u),
        min: formatTemperature(gpu.tempStats.min, u),
        max: formatTemperature(gpu.tempStats.max, u),
        avg: formatTemperature(gpu.tempStats.avg, u),
        status: gVis.label,
        statusColor: gVis.textColor,
      });
      list.push({
        id: `${gpu.id}-util`,
        category: 'GPU',
        name: `${gpu.name} — 3D Engine & VRAM`,
        current: `${gpu.loadPct}%`,
        min: `${gpu.vramUsedGb.toFixed(1)} GB`,
        max: `${gpu.vramTotalGb} GB`,
        avg: `${gpu.clockMhz} MHz`,
        status: 'Active',
        statusColor: '#0B3F7A',
      });
      list.push({
        id: `${gpu.id}-pwr`,
        category: 'Power',
        name: `${gpu.name} — Board Power Draw`,
        current: `${gpu.powerW} W`,
        min: '—',
        max: '—',
        avg: '—',
        status: 'Nominal',
        statusColor: '#1F7A4C',
      });
    }

    list.push({
      id: 'mem-used',
      category: 'Memory',
      name: 'System Memory (Physical RAM)',
      current: `${snapshot.memory.usedGb.toFixed(1)} GB`,
      min: '—',
      max: `${snapshot.memory.totalGb} GB`,
      avg: `${snapshot.memory.loadPct}%`,
      status: snapshot.memory.loadPct >= 85 ? 'High' : 'Nominal',
      statusColor: snapshot.memory.loadPct >= 85 ? '#B45309' : '#1F7A4C',
    });

    list.push({
      id: 'nvme-temp',
      category: 'Memory',
      name: 'Primary NVMe / SSD — Drive Temperature',
      current: formatTemperature(snapshot.storageTempC, u),
      min: '—',
      max: '—',
      avg: '—',
      status: snapshot.storageTempC >= 60 ? 'Warm' : 'Cool',
      statusColor: snapshot.storageTempC >= 60 ? '#B45309' : '#1F7A4C',
    });

    list.push({
      id: 'fan-rpm',
      category: 'Power',
      name: 'System / CPU Cooling Fan Speed',
      current: `${snapshot.fanRpm} RPM`,
      min: '—',
      max: '—',
      avg: '—',
      status: snapshot.fanRpm >= 2200 ? 'Turbo' : 'Nominal',
      statusColor: snapshot.fanRpm >= 2200 ? '#0B3F7A' : '#1F7A4C',
    });

    if (snapshot.battery.present) {
      list.push({
        id: 'bat-level',
        category: 'Power',
        name: 'Internal Battery Pack',
        current: `${snapshot.battery.percent}%`,
        min: '—',
        max: '100%',
        avg: snapshot.battery.charging ? 'AC Charging' : `${snapshot.battery.dischargeW} W draw`,
        status: snapshot.battery.charging ? 'Charging' : 'On Battery',
        statusColor: snapshot.battery.charging ? '#1F7A4C' : '#0B3F7A',
      });
    }

    return list;
  }, [snapshot, settings.tempUnit]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (category !== 'all' && row.category !== category) return false;
      if (!q) return true;
      return row.name.toLowerCase().includes(q) || row.category.toLowerCase().includes(q);
    });
  }, [rows, category, search]);

  const displayThreshold =
    settings.tempUnit === 'F' ? `${Math.round(celsiusToFahrenheit(settings.alertTempC))}°F` : `${settings.alertTempC}°C`;

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-[18px] font-bold text-[#0E1D30]">Sensors &amp; Telemetry Log</h2>
          <p className="text-[12px] text-[#64748B] mt-0.5">
            {rows.length} active sensor channels · {historyCount} rolling samples recorded locally for CSV export.
          </p>
        </div>

        <button
          type="button"
          onClick={onExportCsv}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0E1D30] text-white text-xs font-semibold hover:bg-[#1A3150] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          Export CSV ({historyCount})
        </button>
      </div>

      {/* Alert Threshold Control Strip */}
      <div className="bg-white rounded-xl border border-[#DCE3EC] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="text-[13px] font-semibold text-[#0E1D30]">
            Thermal Alert Threshold: <span className="font-mono tabular-nums text-[#0B3F7A]">{displayThreshold}</span>
          </div>
          <p className="text-[11.5px] text-[#64748B] mt-0.5">
            {alerts.length > 0
              ? `${alerts.length} active warning(s): ${alerts.map((a) => `${a.source} (${formatTemperature(a.tempC, settings.tempUnit)})`).join(', ')}`
              : 'All monitored CPU and GPU sensors are currently below the alert threshold.'}
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0 sm:w-[240px]">
          <span className="text-[11px] font-mono text-[#64748B] tabular-nums">
            {settings.tempUnit === 'F' ? '140°F' : '60°C'}
          </span>
          <input
            type="range"
            aria-label="Thermal alert threshold"
            min={60}
            max={100}
            value={settings.alertTempC}
            onChange={(e) => onUpdateSettings({ alertTempC: Number(e.target.value) })}
            className="w-full core-slider"
          />
          <span className="text-[11px] font-mono text-[#64748B] tabular-nums">
            {settings.tempUnit === 'F' ? '212°F' : '100°C'}
          </span>
        </div>
      </div>

      {/* Search + Category Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-[360px]">
          <Search className="w-4 h-4 text-[#8A97A8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search sensors (e.g. Core #2, GPU, RAM)…"
            className="w-full rounded-lg border border-[#D4DCE6] bg-white pl-9 pr-3 py-2 text-[12.5px] text-[#0E1D30] placeholder:text-[#94A3B8] outline-none focus:border-[#1652A8]"
          />
        </div>

        <div className="inline-flex items-center p-0.5 rounded-lg bg-[#E4EAF1]" role="tablist" aria-label="Filter sensors">
          {(['all', 'CPU', 'GPU', 'Memory', 'Power'] as CategoryFilter[]).map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={category === cat}
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 rounded-md text-[11.5px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat ? 'bg-white text-[#0E1D30] shadow-xs' : 'text-[#5B6B7F] hover:text-[#0E1D30]'
              }`}
            >
              {cat === 'all' ? 'All' : cat}
            </button>
          ))}
        </div>
      </div>

      {/* Dense Engineering Sensor Table */}
      <div className="bg-white rounded-xl border border-[#DCE3EC] overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[640px]">
          <thead>
            <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold text-[#5B6B7F]">
              <th className="py-2.5 px-4">Sensor</th>
              <th className="py-2.5 px-3">Group</th>
              <th className="py-2.5 px-3 text-right">Current</th>
              <th className="py-2.5 px-3 text-right">Min</th>
              <th className="py-2.5 px-3 text-right">Max</th>
              <th className="py-2.5 px-3 text-right">Avg</th>
              <th className="py-2.5 px-4 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EEF2F6] text-[12.5px]">
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-xs text-[#64748B]">
                  No sensors match “{search}”. Try clearing the search filter.
                </td>
              </tr>
            ) : (
              filteredRows.map((row) => (
                <tr key={row.id} className="hover:bg-[#F8FAFC] transition-colors">
                  <td className="py-2.5 px-4 font-medium text-[#0E1D30]">{row.name}</td>
                  <td className="py-2.5 px-3 text-[#64748B] text-[11.5px]">{row.category}</td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums text-[#0E1D30]">{row.current}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#64748B]">{row.min}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#64748B]">{row.max}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#64748B]">{row.avg}</td>
                  <td className="py-2.5 px-4 text-right font-semibold text-[11.5px]" style={{ color: row.statusColor }}>
                    {row.status}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
