import { useState } from 'react';
import { AlertTriangle, BatteryCharging, BatteryMedium, Gamepad2, HardDrive, MonitorCog, ShieldCheck } from 'lucide-react';
import type { AppSettings, HardwareSnapshot, TelemetrySample } from '../types';
import { evaluateThermalAlerts } from '../utils/history';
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

  return (
    <div className="space-y-5">
      {/* Non-admin elevation diagnostic banner */}
      {settings.simulateNonAdmin && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900"
        >
          <div className="flex items-start gap-2.5 text-sm">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <span className="font-semibold">Standard user mode active.</span>{' '}
              <span className="text-amber-800">
                LibreHardwareMonitorLib 0.9.6 requires administrator rights for PawnIO / MSR per-core temperature sensors.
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
      {alerts.length > 0 && (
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
            {settings.simulateNonAdmin ? '--' : formatTemperature(snapshot.cpuPackageTempC, settings.tempUnit)}
          </div>
          <div className="mt-1 text-[11.5px] text-[#64748B] font-mono tabular-nums">
            {settings.simulateNonAdmin
              ? 'Elevation required'
              : `Tj. Max ${formatTemperature(snapshot.tjMaxC, settings.tempUnit)} · ${formatTemperature(headroom, settings.tempUnit)} headroom`}
          </div>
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
            <span>Package Power</span>
            <span className="font-mono tabular-nums text-[#64748B]">TDP {snapshot.cpuTdpW}W</span>
          </div>
          <div className="mt-1.5 text-[28px] sm:text-[30px] leading-tight font-bold font-mono tabular-nums tracking-tight text-[#0E1D30]">
            {settings.simulateNonAdmin ? '--' : `${snapshot.cpuPowerW}W`}
          </div>
          <div className="mt-2 h-[5px] w-full rounded-full bg-[#E8EEF5] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#B45309] transition-transform duration-300 origin-left"
              style={{ transform: `scaleX(${settings.simulateNonAdmin ? 0 : powerPct / 100})` }}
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
                <span className="font-mono tabular-nums text-[#64748B]">{primaryGpu.loadPct}%</span>
              </div>
              <div
                className="mt-1.5 text-[28px] sm:text-[30px] leading-tight font-bold font-mono tabular-nums tracking-tight"
                style={{ color: getThermalVisual(primaryGpu.tempC, 95).textColor }}
              >
                {formatTemperature(primaryGpu.tempC, settings.tempUnit)}
              </div>
              <div className="mt-1 text-[11.5px] text-[#64748B] truncate font-mono tabular-nums">
                {primaryGpu.powerW}W · {primaryGpu.vramUsedGb.toFixed(1)}/{primaryGpu.vramTotalGb} GB {snapshot.isUnifiedMemory ? 'Pool' : 'VRAM'}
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

      {/* Live Rolling Telemetry Area Chart */}
      {!settings.simulateNonAdmin && (
        <TelemetryChart
          history={history}
          tempUnit={settings.tempUnit}
          tjMaxC={snapshot.tjMaxC}
          alertTempC={settings.alertTempC}
          hasGpu={primaryGpu !== null}
          onExportCsv={onExportCsv}
        />
      )}

      {/* Per-Core Thermals Section */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-[14.5px] font-bold text-[#0E1D30]">
              Per-Core Temperatures &amp; Clocks
            </h3>
            <p className="text-[11.5px] text-[#64748B]">
              {snapshot.hasPerCoreTemps
                ? `${snapshot.cores.length} cores monitored individually${isHybrid ? ` (${pCoreCount} P-Cores + ${eCoreCount} E-Cores)` : ''} · Relative to ${formatTemperature(snapshot.tjMaxC, settings.tempUnit)} Tj. Max`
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
              const visual = getThermalVisual(core.tempC, snapshot.tjMaxC);
              const pct = Math.max(6, Math.min(100, Math.round((core.tempC / Math.max(snapshot.tjMaxC, 50)) * 100)));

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
                      style={{ color: visual.textColor }}
                    >
                      {formatTemperature(core.tempC, settings.tempUnit)}
                    </span>
                    <span className="text-[11px] font-medium font-mono tabular-nums text-[#64748B]">
                      {core.clockGhz.toFixed(1)} GHz
                    </span>
                  </div>

                  <div
                    className="mt-2.5 h-[5px] w-full rounded-full bg-[#E8EEF5] overflow-hidden"
                    role="progressbar"
                    aria-valuenow={pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${core.label} temperature relative to Tj Max`}
                  >
                    <div
                      className="h-full rounded-full transition-transform duration-300 origin-left"
                      style={{
                        backgroundColor: visual.barColor,
                        transform: `scaleX(${pct / 100})`,
                      }}
                    />
                  </div>

                  <div className="mt-2 flex items-center justify-between text-[10.5px] font-mono tabular-nums text-[#64748B]">
                    <span>Min {formatTemperature(core.tempStats.min, settings.tempUnit)}</span>
                    <span>Avg {formatTemperature(core.tempStats.avg, settings.tempUnit)}</span>
                    <span>Max {formatTemperature(core.tempStats.max, settings.tempUnit)}</span>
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
                  {gpu.loadPct}% load · {gpu.clockMhz} MHz · {gpu.powerW}W · {snapshot.isUnifiedMemory ? 'Pool' : 'VRAM'} {gpu.vramUsedGb.toFixed(1)}/{gpu.vramTotalGb} GB
                </div>
                <div className="h-[4px] w-full max-w-[220px] rounded-full bg-[#E8EEF5] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#1652A8] transition-transform duration-300 origin-left"
                    style={{ transform: `scaleX(${vramPct / 100})` }}
                  />
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-[22px] font-bold font-mono tabular-nums" style={{ color: gpuVis.textColor }}>
                  {formatTemperature(gpu.tempC, settings.tempUnit)}
                </div>
                <div className="text-[11px] font-medium" style={{ color: gpuVis.textColor }}>
                  {gpuVis.label}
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
              SSD {formatTemperature(snapshot.storageTempC, settings.tempUnit)} · Fan {snapshot.fanRpm} RPM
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
    </div>
  );
}
