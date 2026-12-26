import { useState } from 'react';
import { Activity, AlertTriangle, BatteryCharging, BatteryMedium, Gamepad2, HardDrive, MonitorCog, Network, ShieldCheck } from 'lucide-react';
import type { AppSettings, HardwareSnapshot, TelemetrySample } from '../types';
import { evaluateThermalAlerts } from '../utils/history';
import { formatNetRate, formatUptime } from '../utils/nativeTelemetry';
import { formatTemperature, getThermalVisual, selectVisibleGpus } from '../utils/telemetry';
import { TelemetryChart } from './TelemetryChart';

interface MonitorViewProps {
  snapshot: HardwareSnapshot;
  history: TelemetrySample[];
  settings: AppSettings;
  onElevate: () => void;
  onExportCsv: () => void;
}

type CoreFilter = 'all' | 'P' | 'E';

export function MonitorView({ snapshot, history, settings, onElevate, onExportCsv }: MonitorViewProps) {
  const [coreFilter, setCoreFilter] = useState<CoreFilter>('all');

  const visibleGpus = selectVisibleGpus(snapshot.gpus, settings.gpuDisplayMode);
  const primaryGpu = visibleGpus[0] ?? null;
  const pkgVisual = getThermalVisual(snapshot.cpuPackageTempC, snapshot.tjMaxC);
  const alerts = settings.simulateNonAdmin ? [] : evaluateThermalAlerts(snapshot, settings.alertTempC);

  const pCoreCount = snapshot.cores.filter((c) => c.kind === 'P').length;
  const eCoreCount = snapshot.cores.filter((c) => c.kind === 'E').length;
  const isHybrid = pCoreCount > 0 && eCoreCount > 0;

  const activeFilter: CoreFilter = isHybrid ? coreFilter : 'all';
  const displayedCores =
    activeFilter === 'all'
      ? snapshot.cores
      : snapshot.cores.filter((c) => c.kind === activeFilter);

  const isDense = displayedCores.length > 4;
  const headroom = Math.max(0, snapshot.tjMaxC - snapshot.cpuPackageTempC);
  const powerPct = Math.min(100, Math.round((snapshot.cpuPowerW / Math.max(snapshot.cpuTdpW, 1)) * 100));

  const cpuTempMissing = snapshot.isNative === true && snapshot.cpuTempAvailable === false;
  const cpuPowerMissing = snapshot.isNative === true && snapshot.cpuPowerAvailable === false;
  const gpuTempMissing = snapshot.isNative === true && snapshot.gpuTempAvailable === false;

  return (
    <div className="space-y-5">
      {/* Non-admin elevation diagnostic banner (demo preview only) */}
      {!snapshot.isNative && settings.simulateNonAdmin && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900"
        >
          <div className="flex items-start gap-2.5 text-sm">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <span className="font-semibold">Standard user mode active.</span>{' '}
              <span className="text-amber-800">
                Low-level MSR per-core temperature sensors require elevated driver access.
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onElevate}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#0E1D30] text-white text-xs font-semibold hover:bg-[#19304D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            Restart as Administrator
          </button>
        </div>
      )}

      {/* Thermal Warning Banner */}
      {alerts.length > 0 && !cpuTempMissing && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-900 text-xs font-medium"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
            <span>
              High temperature warning: {alerts.map((a) => `${a.source} at ${formatTemperature(a.tempC, settings.tempUnit)}`).join(' · ')} (threshold {formatTemperature(settings.alertTempC, settings.tempUnit)})
            </span>
          </div>
        </div>
      )}

      {/* Hero 4-Column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-xl border border-[#DCE3EC] px-5 py-4">
          {cpuTempMissing ? (
            <>
              <div className="flex items-center justify-between gap-2 text-[11.5px] font-semibold text-[#5B6B7F]">
                <span>Disk Activity</span>
                <span className="font-mono tabular-nums text-[#0B3F7A]">Live PDH</span>
              </div>
              <div className="mt-1.5 text-[24px] sm:text-[26px] leading-tight font-bold font-mono tabular-nums tracking-tight text-[#0E1D30]">
                R {(snapshot.diskReadMbs ?? 0).toFixed(1)} <span className="text-[13px] font-semibold text-[#64748B]">MB/s</span>
              </div>
              <div className="mt-1 text-[11.5px] text-[#64748B] font-mono tabular-nums">
                Write {(snapshot.diskWriteMbs ?? 0).toFixed(1)} MB/s · ↓ {formatNetRate(snapshot.netRxKbps)}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2 text-[11.5px] font-semibold text-[#5B6B7F]">
                <span>CPU Package</span>
                <span style={{ color: settings.simulateNonAdmin ? '#64748B' : pkgVisual.textColor }}>
                  {settings.simulateNonAdmin ? 'Restricted' : pkgVisual.label}
                </span>
              </div>
              <div
                className="mt-1.5 text-[28px] sm:text-[30px] leading-tight font-bold font-mono tabular-nums tracking-tight"
                style={{ color: settings.simulateNonAdmin ? '#64748B' : pkgVisual.textColor }}
              >
                {settings.simulateNonAdmin
                  ? '--'
                  : formatTemperature(snapshot.cpuPackageTempC, settings.tempUnit)}
              </div>
              <div className="mt-1 text-[11.5px] text-[#64748B] font-mono tabular-nums">
                {settings.simulateNonAdmin
                  ? 'Elevation required'
                  : `Tj. Max ${formatTemperature(snapshot.tjMaxC, settings.tempUnit)} · ${formatTemperature(headroom, settings.tempUnit)} headroom`}
              </div>
            </>
          )}
        </div>

        <div className="bg-white rounded-xl border border-[#DCE3EC] px-5 py-4">
          <div className="flex items-center justify-between gap-2 text-[11.5px] font-semibold text-[#5B6B7F]">
            <span>CPU Utilization</span>
            <span className="font-mono tabular-nums text-[#0B3F7A]">{snapshot.cpuClockGhz.toFixed(1)} GHz</span>
          </div>
          <div className="mt-1.5 text-[28px] sm:text-[30px] leading-tight font-bold font-mono tabular-nums tracking-tight text-[#0E1D30]">
            {snapshot.cpuLoadPct}%
          </div>
          <div className="mt-2 h-[5px] w-full rounded-full bg-[#E8EEF5] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#0B3F7A] transition-transform duration-300 origin-left"
              style={{ transform: `scaleX(${Math.min(100, snapshot.cpuLoadPct) / 100})` }}
            />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#DCE3EC] px-5 py-4">
          <div className="flex items-center justify-between gap-2 text-[11.5px] font-semibold text-[#5B6B7F]">
            <span>{cpuPowerMissing ? 'Memory Used' : 'Package Power'}</span>
            <span className="font-mono tabular-nums text-[#64748B]">
              {cpuPowerMissing ? `${snapshot.memory.totalGb} GB RAM` : `TDP ${snapshot.cpuTdpW}W`}
            </span>
          </div>
          <div className="mt-1.5 text-[28px] sm:text-[30px] leading-tight font-bold font-mono tabular-nums tracking-tight text-[#0E1D30]">
            {settings.simulateNonAdmin
              ? '--'
              : cpuPowerMissing
                ? `${snapshot.memory.loadPct}%`
                : `${snapshot.cpuPowerW}W`}
          </div>
          <div className="mt-2 h-[5px] w-full rounded-full bg-[#E8EEF5] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#B45309] transition-transform duration-300 origin-left"
              style={{
                transform: `scaleX(${
                  settings.simulateNonAdmin
                    ? 0
                    : cpuPowerMissing
                      ? Math.min(100, snapshot.memory.loadPct) / 100
                      : powerPct / 100
                })`,
              }}
            />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#DCE3EC] px-5 py-4">
          {primaryGpu ? (
            <>
              <div className="flex items-center justify-between gap-2 text-[11.5px] font-semibold text-[#5B6B7F]">
                <span className="truncate">
                  {snapshot.isUnifiedMemory
                    ? 'Unified GPU'
                    : primaryGpu.isDiscrete
                      ? 'Discrete GPU'
                      : 'Integrated GPU'}
                </span>
                <span className="font-mono tabular-nums text-[#64748B]">
                  {gpuTempMissing && primaryGpu.loadPct === 0 ? 'Detected' : `${primaryGpu.loadPct}%`}
                </span>
              </div>
              <div
                className="mt-1.5 text-[28px] sm:text-[30px] leading-tight font-bold font-mono tabular-nums tracking-tight"
                style={{ color: gpuTempMissing ? '#0E1D30' : getThermalVisual(primaryGpu.tempC, 95).textColor }}
              >
                {gpuTempMissing ? '--' : formatTemperature(primaryGpu.tempC, settings.tempUnit)}
              </div>
              <div className="mt-1 text-[11.5px] text-[#64748B] truncate font-mono tabular-nums">
                {gpuTempMissing
                  ? primaryGpu.name
                  : `${primaryGpu.powerW}W · ${primaryGpu.vramUsedGb.toFixed(1)}/${primaryGpu.vramTotalGb} GB ${snapshot.isUnifiedMemory ? 'Pool' : 'VRAM'}`}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2 text-[11.5px] font-semibold text-[#5B6B7F]">
                <span>System Memory</span>
                <span className="font-mono tabular-nums text-[#64748B]">{snapshot.memory.totalGb} GB</span>
              </div>
              <div className="mt-1.5 text-[28px] sm:text-[30px] leading-tight font-bold font-mono tabular-nums tracking-tight text-[#0E1D30]">
                {snapshot.memory.loadPct}%
              </div>
              <div className="mt-1 text-[11.5px] text-[#64748B] font-mono tabular-nums">
                {snapshot.memory.usedGb.toFixed(1)} GB in use
              </div>
            </>
          )}
        </div>
      </div>

      {/* Honest OS Kernel Sensor Note when CPU die temp or wattage requires a signed driver */}
      {snapshot.isNative && (cpuTempMissing || cpuPowerMissing) && (
        <div
          role="note"
          className="flex items-start gap-2.5 px-4 py-2.5 rounded-xl bg-[#F1F6FC] border border-[#CBD9EC] text-[12px] text-[#1E3A5F]"
        >
          <ShieldCheck className="w-4 h-4 text-[#0B3F7A] shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-snug">
            <span className="font-semibold">
              {cpuTempMissing && cpuPowerMissing
                ? 'CPU die temp & package watts are locked by Windows.'
                : cpuTempMissing
                  ? 'CPU die temp is locked by Windows.'
                  : 'CPU package watts are locked by Windows.'}
            </span>{' '}
            Standard Windows apps cannot read CPU MSR sensors directly. Open{' '}
            <span className="font-semibold">Sensors &amp; Log → Hardware-Aware Sensor Hub</span>{' '}
            to enable <span className="font-semibold">LibreHardwareMonitor + PawnIO</span> (port 8085) for real CPU temps, wattage, and fan RPM.
          </p>
        </div>
      )}

      {/* Live Rolling Telemetry Area Chart */}
      {!settings.simulateNonAdmin && (
        <TelemetryChart
          history={history}
          tempUnit={settings.tempUnit}
          tjMaxC={snapshot.tjMaxC}
          alertTempC={settings.alertTempC}
          hasGpu={primaryGpu !== null}
          hasCpuTemp={!cpuTempMissing}
          hasCpuPower={!cpuPowerMissing}
          hasGpuTemp={!gpuTempMissing}
          onExportCsv={onExportCsv}
        />
      )}

      {/* Per-Core Thermals Section */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-[14.5px] font-bold text-[#0E1D30]">
              {snapshot.isNative && !snapshot.hasPerCoreTemps
                ? 'Per-Thread Utilization & Clocks'
                : 'Per-Core Temperatures & Clocks'}
            </h3>
            <p className="text-[11.5px] text-[#64748B]">
              {snapshot.hasPerCoreTemps
                ? `${snapshot.cores.length} cores monitored individually${isHybrid ? ` (${pCoreCount} P-Cores + ${eCoreCount} E-Cores)` : ''} · Relative to ${formatTemperature(snapshot.tjMaxC, settings.tempUnit)} Tj. Max`
                : snapshot.isNative
                  ? `${snapshot.cores.length} live OS threads monitored · Real clock & load from OS`
                  : 'Single CPU package sensor fallback on legacy hardware'}
            </p>
          </div>

          {!settings.simulateNonAdmin && isHybrid && (
            <div className="inline-flex items-center p-0.5 rounded-lg bg-[#E4EAF1]" role="tablist" aria-label="Core architecture filter">
              {(
                [
                  { id: 'all', label: `All (${snapshot.cores.length})` },
                  { id: 'P', label: `P-Cores (${pCoreCount})` },
                  { id: 'E', label: `E-Cores (${eCoreCount})` },
                ] as Array<{ id: CoreFilter; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={activeFilter === opt.id}
                  onClick={() => setCoreFilter(opt.id)}
                  className={`px-3 py-1 rounded-md text-[11.5px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeFilter === opt.id
                      ? 'bg-white text-[#0E1D30] shadow-xs'
                      : 'text-[#5B6B7F] hover:text-[#0E1D30]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {settings.simulateNonAdmin ? (
          <div className="rounded-xl bg-white border border-[#DCE3EC] p-8 text-center space-y-2">
            <p className="text-sm font-semibold text-[#0E1D30]">Low-level CPU core temperatures unavailable</p>
            <p className="text-xs text-[#64748B] max-w-md mx-auto">
              Elevate to administrator to initialize the PawnIO driver and unlock per-core MSR temperatures, voltage, and package power metrics.
            </p>
          </div>
        ) : (
          <div
            className={`grid ${
              displayedCores.length === 1
                ? 'grid-cols-1 gap-3.5'
                : isDense
                  ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3'
                  : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5'
            }`}
            data-testid="core-grid"
          >
            {displayedCores.map((core) => {
              const showCoreTemp = !snapshot.isNative || snapshot.hasPerCoreTemps || snapshot.cpuTempAvailable;
              const visual = getThermalVisual(core.tempC, snapshot.tjMaxC);
              const pct = showCoreTemp
                ? Math.max(6, Math.min(100, Math.round((core.tempC / Math.max(snapshot.tjMaxC, 50)) * 100)))
                : Math.max(4, Math.min(100, core.loadPct));

              return (
                <article
                  key={core.id}
                  className="bg-white rounded-xl border border-[#DCE3EC] px-4 py-3.5 transition-colors duration-150"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#5B6B7F] truncate">{core.label}</span>
                    <span className="text-[11px] font-semibold font-mono tabular-nums text-[#0B3F7A] shrink-0">
                      {core.loadPct}%
                    </span>
                  </div>

                  <div className="mt-1.5 flex items-baseline justify-between gap-2">
                    <span
                      className="text-[24px] leading-tight font-bold font-mono tabular-nums tracking-tight"
                      style={{ color: showCoreTemp ? visual.textColor : '#0E1D30' }}
                    >
                      {showCoreTemp ? formatTemperature(core.tempC, settings.tempUnit) : `${core.loadPct}%`}
                    </span>
                    <span className="text-[11px] font-medium font-mono tabular-nums text-[#64748B]">
                      {core.clockGhz.toFixed(2)} GHz
                    </span>
                  </div>

                  <div
                    className="mt-2.5 h-[5px] w-full rounded-full bg-[#E8EEF5] overflow-hidden"
                    role="progressbar"
                    aria-valuenow={pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${core.label} ${showCoreTemp ? 'temperature relative to Tj Max' : 'utilization'}`}
                  >
                    <div
                      className="h-full rounded-full transition-transform duration-300 origin-left"
                      style={{
                        backgroundColor: showCoreTemp ? visual.barColor : '#1652A8',
                        transform: `scaleX(${pct / 100})`,
                      }}
                    />
                  </div>

                  <div className="mt-2 flex items-center justify-between text-[10.5px] font-mono tabular-nums text-[#64748B]">
                    {showCoreTemp ? (
                      <>
                        <span>Min {formatTemperature(core.tempStats.min, settings.tempUnit)}</span>
                        <span>Avg {formatTemperature(core.tempStats.avg, settings.tempUnit)}</span>
                        <span>Max {formatTemperature(core.tempStats.max, settings.tempUnit)}</span>
                      </>
                    ) : (
                      <span>Live OS thread frequency &amp; load</span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Subsystems Grid: GPUs, Memory, Battery, FPS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {visibleGpus.map((gpu) => {
          const hasLiveGpuTemp = !snapshot.isNative || gpu.tempC > 0;
          const gpuVis = getThermalVisual(gpu.tempC, 95);
          const vramPct = Math.min(100, Math.round((gpu.vramUsedGb / Math.max(gpu.vramTotalGb, 1)) * 100));
          return (
            <div
              key={gpu.id}
              data-testid="gpu-card"
              className="bg-white rounded-xl border border-[#DCE3EC] p-4 flex items-center justify-between gap-4"
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#5B6B7F]">
                  <MonitorCog className="w-3.5 h-3.5 text-[#1652A8] shrink-0" aria-hidden="true" />
                  <span>{snapshot.isUnifiedMemory ? 'Unified Apple GPU' : gpu.isDiscrete ? 'Discrete GPU' : 'Integrated GPU'}</span>
                </div>
                <div className="text-[13.5px] font-bold text-[#0E1D30] truncate">{gpu.name}</div>
                <div className="text-[11px] font-mono tabular-nums text-[#64748B]">
                  {hasLiveGpuTemp
                    ? [
                        `${gpu.loadPct}% load`,
                        `${gpu.clockMhz} MHz`,
                        gpu.memClockMhz ? `Mem ${gpu.memClockMhz} MHz` : null,
                        gpu.fanPct !== undefined ? `Fan ${gpu.fanPct}%` : null,
                        `${gpu.powerW}W${gpu.powerLimitW ? `/${Math.round(gpu.powerLimitW)}W` : ''}`,
                        `${snapshot.isUnifiedMemory ? 'Pool' : 'VRAM'} ${gpu.vramUsedGb.toFixed(1)}/${gpu.vramTotalGb} GB`,
                      ]
                        .filter(Boolean)
                        .join(' · ')
                    : `${gpu.vramTotalGb > 0 ? `${gpu.vramTotalGb} GB Adapter RAM · ` : ''}OS Display Adapter Detected`}
                </div>
                {gpu.vramTotalGb > 0 && (
                  <div className="h-[4px] w-full max-w-[220px] rounded-full bg-[#E8EEF5] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#1652A8] transition-transform duration-300 origin-left"
                      style={{ transform: `scaleX(${vramPct / 100})` }}
                    />
                  </div>
                )}
              </div>
              <div className="text-right shrink-0">
                <div className="text-[22px] font-bold font-mono tabular-nums" style={{ color: hasLiveGpuTemp ? gpuVis.textColor : '#64748B' }}>
                  {hasLiveGpuTemp ? formatTemperature(gpu.tempC, settings.tempUnit) : '--'}
                </div>
                <div className="text-[11px] font-medium" style={{ color: hasLiveGpuTemp ? gpuVis.textColor : '#64748B' }}>
                  {hasLiveGpuTemp ? gpuVis.label : 'Read-Only'}
                </div>
              </div>
            </div>
          );
        })}

        {/* Memory + NVMe + Fan Card */}
        <div className="bg-white rounded-xl border border-[#DCE3EC] p-4 flex items-center justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#5B6B7F]">
              <HardDrive className="w-3.5 h-3.5 text-[#1652A8] shrink-0" aria-hidden="true" />
              <span>{snapshot.isUnifiedMemory ? 'Unified Memory & Cooling' : 'Memory, NVMe & Fan'}</span>
            </div>
            <div className="text-[13.5px] font-bold font-mono tabular-nums text-[#0E1D30]">
              {snapshot.memory.usedGb.toFixed(1)} / {snapshot.memory.totalGb} GB
            </div>
            <div className="text-[11px] font-mono tabular-nums text-[#64748B]">
              {snapshot.isNative && !snapshot.storageTempAvailable && !snapshot.fanRpmAvailable
                ? `Live Physical RAM Utilization · ${(snapshot.memory.totalGb - snapshot.memory.usedGb).toFixed(1)} GB free`
                : `SSD ${snapshot.storageTempAvailable === false ? '--' : formatTemperature(snapshot.storageTempC, settings.tempUnit)} · Fan ${snapshot.fanRpmAvailable === false ? '--' : `${snapshot.fanRpm} RPM`}`}
            </div>
            <div className="h-[4px] w-full max-w-[220px] rounded-full bg-[#E8EEF5] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#0B3F7A] transition-transform duration-300 origin-left"
                style={{ transform: `scaleX(${Math.min(100, snapshot.memory.loadPct) / 100})` }}
              />
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-[22px] font-bold font-mono tabular-nums text-[#0E1D30]">
              {snapshot.memory.loadPct}%
            </div>
            <div className="text-[11px] text-[#64748B]">In use</div>
          </div>
        </div>

        {/* Battery Card */}
        {snapshot.battery.present && (
          <div
            data-testid="battery-card"
            className="bg-white rounded-xl border border-[#DCE3EC] p-4 flex items-center justify-between gap-4"
          >
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#5B6B7F]">
                {snapshot.battery.charging ? (
                  <BatteryCharging className="w-3.5 h-3.5 text-[#1F7A4C] shrink-0" aria-hidden="true" />
                ) : (
                  <BatteryMedium className="w-3.5 h-3.5 text-[#0B3F7A] shrink-0" aria-hidden="true" />
                )}
                <span>Battery Health &amp; Power</span>
              </div>
              <div className="text-[13.5px] font-bold text-[#0E1D30]">
                {snapshot.battery.charging ? 'Charging on AC' : 'Discharging'}
                {snapshot.battery.healthPct ? ` · ${snapshot.battery.healthPct}% health` : ''}
              </div>
              <div className="text-[11px] font-mono tabular-nums text-[#64748B]">
                {snapshot.battery.charging ? 'AC adapter connected' : `${snapshot.battery.dischargeW}W draw`}
                {snapshot.battery.cycleCount !== undefined ? ` · ${snapshot.battery.cycleCount} cycles` : ''}
              </div>
              <div className="h-[4px] w-full max-w-[220px] rounded-full bg-[#E8EEF5] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#1F7A4C] transition-transform duration-300 origin-left"
                  style={{ transform: `scaleX(${Math.min(100, snapshot.battery.percent) / 100})` }}
                />
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-[22px] font-bold font-mono tabular-nums text-[#1F7A4C]">
                {snapshot.battery.percent}%
              </div>
              <div className="text-[11px] text-[#64748B]">Charge</div>
            </div>
          </div>
        )}

        {/* Safe Read-Only FPS Card */}
        {snapshot.fps !== null && (
          <div
            data-testid="fps-card"
            className="bg-white rounded-xl border border-[#DCE3EC] p-4 flex items-center justify-between gap-4"
          >
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#5B6B7F]">
                <Gamepad2 className="w-3.5 h-3.5 text-[#1F7A4C] shrink-0" aria-hidden="true" />
                <span>Frame Pacing (Read-Only)</span>
              </div>
              <div className="text-[13.5px] font-bold text-[#0E1D30] truncate">{snapshot.fpsAppName}</div>
              <div className="text-[11px] font-mono tabular-nums text-[#64748B]">
                1% Low {snapshot.fpsLow1 ?? '--'} FPS · {snapshot.frameTimeMs?.toFixed(1) ?? '--'} ms · Zero injection
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-[22px] font-bold font-mono tabular-nums text-[#1F7A4C]">{snapshot.fps}</div>
              <div className="text-[11px] text-[#64748B]">FPS</div>
            </div>
          </div>
        )}
      </div>

      {/* Live Native OS Network, Storage Volumes, Uptime & Top Processes */}
      {snapshot.isNative && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
          {/* Network + Disk I/O + Mounted Volumes */}
          <section className="lg:col-span-5 bg-white rounded-xl border border-[#DCE3EC] p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[12px] font-bold text-[#0E1D30]">
                <Network className="w-4 h-4 text-[#1652A8] shrink-0" aria-hidden="true" />
                <span>Live I/O &amp; Storage Volumes</span>
              </div>
              <span className="text-[11px] font-mono tabular-nums text-[#64748B]">
                Uptime {formatUptime(snapshot.uptimeSeconds)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-[11.5px] font-mono tabular-nums">
              <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2">
                <div className="text-[10.5px] font-sans font-semibold text-[#5B6B7F]">Network Down / Up</div>
                <div className="mt-0.5 text-[13px] font-bold text-[#0E1D30]">
                  ↓ {formatNetRate(snapshot.netRxKbps)}
                </div>
                <div className="text-[11px] text-[#64748B]">↑ {formatNetRate(snapshot.netTxKbps)}</div>
              </div>
              <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2">
                <div className="text-[10.5px] font-sans font-semibold text-[#5B6B7F]">Disk Read / Write</div>
                <div className="mt-0.5 text-[13px] font-bold text-[#0E1D30]">
                  R {(snapshot.diskReadMbs ?? 0).toFixed(2)} MB/s
                </div>
                <div className="text-[11px] text-[#64748B]">W {(snapshot.diskWriteMbs ?? 0).toFixed(2)} MB/s</div>
              </div>
            </div>

            {snapshot.disks && snapshot.disks.length > 0 && (
              <div className="space-y-2 pt-1">
                {snapshot.disks.map((d) => (
                  <div key={`${d.mountPoint}-${d.name}`} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11.5px]">
                      <span className="font-semibold text-[#0E1D30] truncate">
                        {d.mountPoint} <span className="font-normal text-[#64748B]">({d.name})</span>
                      </span>
                      <span className="font-mono tabular-nums text-[#475569] shrink-0">
                        {d.usedGb.toFixed(0)} / {d.totalGb.toFixed(0)} GB ({d.usedPct}%)
                      </span>
                    </div>
                    <div className="h-[4px] w-full rounded-full bg-[#E8EEF5] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-transform duration-300 origin-left"
                        style={{
                          backgroundColor: d.usedPct >= 90 ? '#B91C1C' : '#1652A8',
                          transform: `scaleX(${Math.min(100, d.usedPct) / 100})`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Live Top Processes Table */}
          <section className="lg:col-span-7 bg-white rounded-xl border border-[#DCE3EC] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[12px] font-bold text-[#0E1D30]">
                <Activity className="w-4 h-4 text-[#1652A8] shrink-0" aria-hidden="true" />
                <span>Top Running Processes</span>
              </div>
              <span className="text-[11px] font-mono tabular-nums text-[#64748B]">
                {snapshot.processCount ?? snapshot.topProcesses?.length ?? 0} total active
              </span>
            </div>

            {snapshot.topProcesses && snapshot.topProcesses.length > 0 ? (
              <div className="overflow-x-auto max-h-[230px] overflow-y-auto">
                <table className="w-full text-left border-collapse text-[12px]">
                  <thead className="sticky top-0 bg-white border-b border-[#E2E8F0] text-[10.5px] font-semibold text-[#5B6B7F]">
                    <tr>
                      <th className="py-1.5 pr-3">Process</th>
                      <th className="py-1.5 px-2 text-right">PID</th>
                      <th className="py-1.5 px-2 text-right">CPU</th>
                      <th className="py-1.5 pl-2 text-right">Memory</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF2F6]">
                    {snapshot.topProcesses.map((p) => (
                      <tr key={p.pid} className="hover:bg-[#F8FAFC]">
                        <td className="py-1.5 pr-3 font-medium text-[#0E1D30] truncate max-w-[210px]">{p.name}</td>
                        <td className="py-1.5 px-2 text-right font-mono tabular-nums text-[#64748B]">{p.pid}</td>
                        <td className="py-1.5 px-2 text-right font-mono font-semibold tabular-nums text-[#0B3F7A]">
                          {p.cpuPct.toFixed(1)}%
                        </td>
                        <td className="py-1.5 pl-2 text-right font-mono tabular-nums text-[#0E1D30]">
                          {p.memoryMb >= 1024 ? `${(p.memoryMb / 1024).toFixed(2)} GB` : `${p.memoryMb.toFixed(0)} MB`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-[#64748B]">Sampling active OS processes…</div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
