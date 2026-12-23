import { ArrowRight, CheckCircle2, Flame, Gauge, Layers, ShieldCheck, Thermometer, Zap } from 'lucide-react';
import type { ActiveTab, AppSettings, HardwareSnapshot, TelemetrySample } from '../types';
import { ACCENT_THEMES, evaluateSystemVerdict, getBottleneckInsights } from '../utils/benchSuite';
import { formatTemperature, getThermalVisual, selectVisibleGpus } from '../utils/telemetry';
import { TelemetryChart } from './TelemetryChart';

interface SimpleHomeViewProps {
  snapshot: HardwareSnapshot;
  history: TelemetrySample[];
  settings: AppSettings;
  onNavigate: (tab: ActiveTab) => void;
  onQuickBench: () => void;
  onQuickStress: () => void;
  onExportCsv: () => void;
  onSwitchToPro: () => void;
}

export function SimpleHomeView({
  snapshot,
  history,
  settings,
  onNavigate,
  onQuickBench,
  onQuickStress,
  onExportCsv,
  onSwitchToPro,
}: SimpleHomeViewProps) {
  const accent = ACCENT_THEMES[settings.accentTheme] ?? ACCENT_THEMES.blue;
  const verdict = evaluateSystemVerdict(snapshot, settings.alertTempC);
  const insights = getBottleneckInsights(snapshot);
  const visibleGpus = selectVisibleGpus(snapshot.gpus, settings.gpuDisplayMode);
  const primaryGpu = visibleGpus[0] ?? null;
  const cpuVis = getThermalVisual(snapshot.cpuPackageTempC, snapshot.tjMaxC);
  const gpuVis = primaryGpu ? getThermalVisual(primaryGpu.tempC, 95) : null;

  const padClass = settings.cardDensity === 'compact' ? 'p-3.5' : 'p-4';
  const cpuTempMissing = snapshot.isNative === true && snapshot.cpuTempAvailable === false;
  const gpuTempMissing = snapshot.isNative === true && snapshot.gpuTempAvailable === false;

  return (
    <div className="space-y-3.5">
      {/* Friendly Gamer Health Hero Card */}
      <section className={`bg-white rounded-2xl border border-[#DCE3EC] ${padClass} sm:px-6 sm:py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4`}>
        <div className="space-y-2 min-w-0">
          <div className="flex items-center gap-2 text-[12px] font-semibold" style={{ color: verdict.color }}>
            {verdict.status === 'healthy' ? (
              <CheckCircle2 className="w-4.5 h-4.5 shrink-0" aria-hidden="true" />
            ) : (
              <Thermometer className="w-4.5 h-4.5 shrink-0" aria-hidden="true" />
            )}
            <span>{snapshot.isNative ? 'Live PC Health Check' : 'System Health Check'}</span>
          </div>
          <h2 className="text-[22px] sm:text-[26px] font-bold tracking-tight text-[#0E1D30] leading-tight">
            {verdict.headline}
          </h2>
          <p className="text-[13.5px] text-[#5B6B7F] max-w-2xl leading-relaxed">
            {verdict.summary}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onQuickBench}
            style={{ backgroundColor: accent.primary }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-white text-[13px] font-semibold hover:opacity-95 transition-opacity whitespace-nowrap cursor-pointer"
          >
            <Gauge className="w-4 h-4" aria-hidden="true" />
            Speed Score
          </button>
          <button
            type="button"
            onClick={onQuickStress}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#D4DCE6] bg-[#F8FAFC] text-[#0E1D30] text-[13px] font-semibold hover:bg-[#EEF2F6] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Flame className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
            Stress Test
          </button>
        </div>
      </section>

      {/* 4 Clean Essentials — Zero Clutter */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className={`bg-white rounded-2xl border border-[#DCE3EC] ${padClass}`}>
          <div className="flex items-center justify-between text-[12px] font-semibold text-[#5B6B7F]">
            <span>{cpuTempMissing ? 'CPU Load' : 'CPU Temp'}</span>
            <span style={{ color: cpuTempMissing ? '#0B3F7A' : cpuVis.textColor }}>
              {cpuTempMissing ? `${snapshot.cpuClockGhz.toFixed(1)} GHz` : cpuVis.label}
            </span>
          </div>
          <div
            className="mt-2 text-[32px] leading-none font-bold font-mono tabular-nums tracking-tight"
            style={{ color: cpuTempMissing ? '#0E1D30' : cpuVis.textColor }}
          >
            {cpuTempMissing ? `${snapshot.cpuLoadPct}%` : formatTemperature(snapshot.cpuPackageTempC, settings.tempUnit)}
          </div>
          <div className="mt-2 text-[12px] text-[#64748B] truncate">
            {cpuTempMissing ? snapshot.cpuShortName : `${snapshot.cpuLoadPct}% busy · ${snapshot.cpuShortName}`}
          </div>
        </div>

        <div className={`bg-white rounded-2xl border border-[#DCE3EC] ${padClass}`}>
          <div className="flex items-center justify-between text-[12px] font-semibold text-[#5B6B7F]">
            <span>{snapshot.isUnifiedMemory ? 'Graphics' : gpuTempMissing ? 'GPU Adapter' : 'GPU Temp'}</span>
            {gpuVis && !gpuTempMissing && <span style={{ color: gpuVis.textColor }}>{gpuVis.label}</span>}
          </div>
          <div
            className="mt-2 text-[32px] leading-none font-bold font-mono tabular-nums tracking-tight"
            style={{ color: gpuTempMissing ? '#0E1D30' : gpuVis?.textColor ?? '#0E1D30' }}
          >
            {primaryGpu && !gpuTempMissing ? formatTemperature(primaryGpu.tempC, settings.tempUnit) : '--'}
          </div>
          <div className="mt-2 text-[12px] text-[#64748B] truncate">
            {primaryGpu
              ? gpuTempMissing
                ? primaryGpu.name
                : `${primaryGpu.loadPct}% busy · ${primaryGpu.name.replace('NVIDIA GeForce ', '').replace('AMD Radeon ', '')}`
              : 'No dedicated GPU'}
          </div>
        </div>

        <div className={`bg-white rounded-2xl border border-[#DCE3EC] ${padClass}`}>
          <div className="flex items-center justify-between text-[12px] font-semibold text-[#5B6B7F]">
            <span>{snapshot.fps !== null ? 'Game FPS' : 'Memory Used'}</span>
            <span className="text-[#1F7A4C]">{snapshot.fps !== null ? 'Smooth' : `${snapshot.memory.loadPct}%`}</span>
          </div>
          <div className="mt-2 text-[32px] leading-none font-bold font-mono tabular-nums tracking-tight text-[#0E1D30]">
            {snapshot.fps !== null ? snapshot.fps : `${snapshot.memory.usedGb.toFixed(1)}`}
            {snapshot.fps === null && <span className="text-[16px] font-semibold text-[#64748B] ml-1">GB</span>}
          </div>
          <div className="mt-2 text-[12px] text-[#64748B] truncate">
            {snapshot.fps !== null
              ? `1% low ${snapshot.fpsLow1 ?? '--'} FPS · Read-only`
              : `of ${snapshot.memory.totalGb} GB total RAM`}
          </div>
        </div>

        <div className={`bg-white rounded-2xl border border-[#DCE3EC] ${padClass}`}>
          <div className="flex items-center justify-between text-[12px] font-semibold text-[#5B6B7F]">
            <span>{snapshot.isNative && !snapshot.storageTempAvailable ? 'Battery / Power' : 'Cooling & SSD'}</span>
            <span className="text-[#1F7A4C]">
              {snapshot.isNative && !snapshot.storageTempAvailable
                ? snapshot.battery.present
                  ? `${snapshot.battery.percent}%`
                  : 'AC Mains'
                : snapshot.storageTempC >= 60
                  ? 'Warm'
                  : 'Good'}
            </span>
          </div>
          <div className="mt-2 text-[32px] leading-none font-bold font-mono tabular-nums tracking-tight text-[#0E1D30]">
            {snapshot.isNative && !snapshot.storageTempAvailable
              ? snapshot.battery.present
                ? `${snapshot.battery.percent}%`
                : 'AC'
              : formatTemperature(snapshot.storageTempC, settings.tempUnit)}
          </div>
          <div className="mt-2 text-[12px] text-[#64748B] font-mono tabular-nums truncate">
            {snapshot.isNative && !snapshot.storageTempAvailable
              ? snapshot.battery.present
                ? snapshot.battery.charging
                  ? 'Charging on AC'
                  : 'On Battery Power'
                : 'Desktop Power Supply'
              : `Fan ${snapshot.fanRpm} RPM${snapshot.battery.present ? ` · ${snapshot.battery.percent}% bat` : ''}`}
          </div>
        </div>
      </div>

      {/* Simple Trend Chart */}
      <TelemetryChart
        history={history}
        tempUnit={settings.tempUnit}
        tjMaxC={snapshot.tjMaxC}
        alertTempC={settings.alertTempC}
        hasGpu={primaryGpu !== null}
        hasCpuTemp={!cpuTempMissing}
        hasCpuPower={!(snapshot.isNative === true && snapshot.cpuPowerAvailable === false)}
        hasGpuTemp={!gpuTempMissing}
        onExportCsv={onExportCsv}
      />

      {/* Smart Tip + Quick Shortcuts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
        <div className={`lg:col-span-2 bg-white rounded-2xl border border-[#DCE3EC] ${padClass} space-y-3`}>
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-bold text-[#0E1D30]">Smart Gamer Tips</h3>
            <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#1F7A4C]">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              {settings.safeMode ? 'Anti-Cheat Safe' : 'Safe Mode Off'}
            </span>
          </div>
          <div className="divide-y divide-[#EEF2F6]">
            {insights.map((tip) => (
              <div key={tip.label} className="py-2.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
                <span className="text-[13px] font-semibold text-[#0E1D30] shrink-0">{tip.label}</span>
                <span className="text-[12px] text-[#5B6B7F] sm:text-right">{tip.detail}</span>
              </div>
            ))}
          </div>
        </div>

        <div className={`bg-white rounded-2xl border border-[#DCE3EC] ${padClass} flex flex-col justify-between gap-3`}>
          <div className="space-y-2.5">
            <h3 className="text-[14px] font-bold text-[#0E1D30]">Quick Actions</h3>
            <button
              type="button"
              onClick={() => onNavigate('overlay')}
              className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[12.5px] font-semibold text-[#0E1D30] hover:bg-[#EEF2F6] transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Layers className="w-4 h-4" style={{ color: accent.primary }} aria-hidden="true" />
                Customize Game Overlay
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-[#64748B]" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onSwitchToPro}
              className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[12.5px] font-semibold text-[#0E1D30] hover:bg-[#EEF2F6] transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Zap className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
                Open Pro Controls &amp; Fan Curves
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-[#64748B]" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
