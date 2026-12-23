import { useMemo, useState } from 'react';
import type { TelemetrySample, TemperatureUnit } from '../types';
import { celsiusToFahrenheit } from '../utils/telemetry';

export type ChartMetric = 'cpuTemp' | 'cpuLoad' | 'cpuPower' | 'gpuTemp' | 'ram';

interface TelemetryChartProps {
  history: TelemetrySample[];
  tempUnit: TemperatureUnit;
  tjMaxC: number;
  alertTempC: number;
  hasGpu: boolean;
  hasCpuTemp?: boolean;
  hasCpuPower?: boolean;
  hasGpuTemp?: boolean;
  onExportCsv: () => void;
}

const CHART_METRICS: Array<{ id: ChartMetric; label: string }> = [
  { id: 'cpuTemp', label: 'CPU Temp' },
  { id: 'cpuLoad', label: 'CPU Load' },
  { id: 'cpuPower', label: 'Power (W)' },
  { id: 'gpuTemp', label: 'GPU Temp' },
  { id: 'ram', label: 'Memory' },
];

export function TelemetryChart({
  history,
  tempUnit,
  tjMaxC,
  alertTempC,
  hasGpu,
  hasCpuTemp = true,
  hasCpuPower = true,
  hasGpuTemp = true,
  onExportCsv,
}: TelemetryChartProps) {
  const [metric, setMetric] = useState<ChartMetric>(hasCpuTemp ? 'cpuTemp' : 'cpuLoad');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const isMetricDisabled = (id: ChartMetric): boolean => {
    if (id === 'cpuTemp') return !hasCpuTemp;
    if (id === 'cpuPower') return !hasCpuPower;
    if (id === 'gpuTemp') return !hasGpu || !hasGpuTemp;
    return false;
  };

  const activeMetric: ChartMetric = isMetricDisabled(metric)
    ? hasCpuTemp
      ? 'cpuTemp'
      : 'cpuLoad'
    : metric;

  const series = useMemo(() => {
    const rawValues = history.map((s) => {
      switch (activeMetric) {
        case 'cpuTemp':
          return tempUnit === 'F' ? celsiusToFahrenheit(s.cpuTempC) : s.cpuTempC;
        case 'gpuTemp': {
          const val = s.gpuTempC ?? 0;
          return tempUnit === 'F' ? celsiusToFahrenheit(val) : val;
        }
        case 'cpuLoad':
          return s.cpuLoadPct;
        case 'cpuPower':
          return s.cpuPowerW;
        case 'ram':
          return s.ramLoadPct;
      }
    });

    let unitLabel = '%';
    let minVal = 0;
    let maxVal = 100;
    let stroke = '#0B3F7A';
    let fill = 'rgba(11, 63, 122, 0.14)';
    let threshold: number | null = null;
    let thresholdLabel = '';

    if (activeMetric === 'cpuTemp' || activeMetric === 'gpuTemp') {
      unitLabel = `°${tempUnit}`;
      const ceilC = activeMetric === 'cpuTemp' ? tjMaxC : 95;
      minVal = tempUnit === 'F' ? 68 : 20;
      maxVal = tempUnit === 'F' ? Math.ceil((ceilC + 5) * 9 / 5 + 32) : ceilC + 5;
      stroke = '#1652A8';
      fill = 'rgba(22, 82, 168, 0.12)';
      const alertConverted = tempUnit === 'F' ? celsiusToFahrenheit(alertTempC) : alertTempC;
      if (alertConverted >= minVal && alertConverted <= maxVal) {
        threshold = alertConverted;
        thresholdLabel = `Alert ${Math.round(alertConverted)}°${tempUnit}`;
      }
    } else if (activeMetric === 'cpuPower') {
      unitLabel = 'W';
      const peak = Math.max(80, ...rawValues, 100);
      maxVal = Math.ceil((peak * 1.2) / 20) * 20;
      minVal = 0;
      stroke = '#B45309';
      fill = 'rgba(180, 83, 9, 0.11)';
    } else if (activeMetric === 'ram') {
      unitLabel = '%';
      stroke = '#1F7A4C';
      fill = 'rgba(31, 122, 76, 0.12)';
    }

    const latest = rawValues.length > 0 ? rawValues[rawValues.length - 1] : 0;
    const minSample = rawValues.length > 0 ? Math.min(...rawValues) : 0;
    const maxSample = rawValues.length > 0 ? Math.max(...rawValues) : 0;
    const avgSample = rawValues.length > 0 ? rawValues.reduce((a, b) => a + b, 0) / rawValues.length : 0;

    return {
      values: rawValues,
      unitLabel,
      minVal,
      maxVal,
      stroke,
      fill,
      threshold,
      thresholdLabel,
      latest,
      minSample,
      maxSample,
      avgSample,
    };
  }, [activeMetric, history, tempUnit, tjMaxC, alertTempC]);

  const W = 1000;
  const H = 180;
  const PAD_T = 10;
  const PAD_B = 10;
  const plotH = H - PAD_T - PAD_B;

  const toX = (i: number) => {
    if (series.values.length <= 1) return W;
    return (i / (series.values.length - 1)) * W;
  };
  const toY = (v: number) => {
    const clamped = Math.max(series.minVal, Math.min(series.maxVal, v));
    const ratio = (clamped - series.minVal) / Math.max(1, series.maxVal - series.minVal);
    return PAD_T + plotH - ratio * plotH;
  };

  const linePoints = series.values.map((v, i) => `${toX(i).toFixed(1)},${toY(v).toFixed(1)}`).join(' ');
  const areaPoints =
    series.values.length > 0
      ? `0,${PAD_T + plotH} ${linePoints} ${toX(series.values.length - 1).toFixed(1)},${PAD_T + plotH}`
      : '';

  const yTicks = [1, 0.75, 0.5, 0.25, 0].map((t) => {
    const val = series.minVal + (series.maxVal - series.minVal) * t;
    return { val, pct: (toY(val) / H) * 100 };
  });

  const activeIdx = hoverIdx !== null && hoverIdx < series.values.length ? hoverIdx : null;
  const thresholdPct = series.threshold !== null ? (toY(series.threshold) / H) * 100 : null;

  return (
    <div className="bg-white rounded-xl border border-[#DCE3EC] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-[14.5px] font-bold text-[#0E1D30]">Live Telemetry History</h3>
          <p className="text-[11.5px] text-[#64748B] mt-0.5 tabular-nums font-mono">
            Current {Math.round(series.latest)}
            {series.unitLabel} · Min {Math.round(series.minSample)}
            {series.unitLabel} · Avg {Math.round(series.avgSample)}
            {series.unitLabel} · Max {Math.round(series.maxSample)}
            {series.unitLabel}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-0.5 rounded-lg bg-[#E9EEF5]" role="tablist" aria-label="Chart metric">
            {CHART_METRICS.map((opt) => {
              const disabled = isMetricDisabled(opt.id);
              const isSelected = activeMetric === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  disabled={disabled}
                  onClick={() => setMetric(opt.id)}
                  className={`px-2.5 py-1 rounded-md text-[11.5px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    disabled
                      ? 'text-slate-400 cursor-not-allowed opacity-50'
                      : isSelected
                        ? 'bg-white text-[#0E1D30] shadow-xs cursor-pointer'
                        : 'text-[#5B6B7F] hover:text-[#0E1D30] cursor-pointer'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={onExportCsv}
            className="px-3 py-1.5 rounded-lg border border-[#D4DCE6] bg-white text-[11.5px] font-semibold text-[#0E1D30] hover:bg-[#F4F7FB] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Export CSV
          </button>
        </div>
      </div>

      {/* Full-width Chart Frame with Crisp HTML Axes */}
      <div className="flex items-stretch gap-2.5">
        {/* Y-Axis Labels */}
        <div className="relative w-12 shrink-0 h-[180px] select-none font-mono text-[10px] text-[#7B8A9C] tabular-nums">
          {yTicks.map((tick) => (
            <span
              key={tick.pct}
              className="absolute right-0 -translate-y-1/2 whitespace-nowrap"
              style={{ top: `${tick.pct}%` }}
            >
              {Math.round(tick.val)}
              {series.unitLabel}
            </span>
          ))}
        </div>

        {/* Plot Area */}
        <div className="flex-1 min-w-0">
          <div
            className="relative w-full h-[180px] select-none"
            onMouseLeave={() => setHoverIdx(null)}
            onMouseMove={(e) => {
              if (series.values.length < 2) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
              const idx = Math.round(relX * (series.values.length - 1));
              setHoverIdx(Math.max(0, Math.min(series.values.length - 1, idx)));
            }}
          >
            <svg
              viewBox={`0 0 ${W} ${H}`}
              preserveAspectRatio="none"
              className="w-full h-full block"
              role="img"
              aria-label={`Live chart of ${activeMetric}`}
            >
              {yTicks.map((tick) => {
                const y = toY(tick.val);
                return (
                  <line key={y} x1="0" y1={y} x2={W} y2={y} stroke="#E8EEF5" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                );
              })}

              {series.threshold !== null && (
                <line
                  x1="0"
                  y1={toY(series.threshold)}
                  x2={W}
                  y2={toY(series.threshold)}
                  stroke="#DC2626"
                  strokeWidth="1.25"
                  strokeDasharray="5 4"
                  opacity="0.7"
                  vectorEffect="non-scaling-stroke"
                />
              )}

              {areaPoints && <polygon points={areaPoints} fill={series.fill} />}
              {linePoints && (
                <polyline
                  points={linePoints}
                  fill="none"
                  stroke={series.stroke}
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              )}
            </svg>

            {thresholdPct !== null && (
              <span
                className="pointer-events-none absolute right-2 -translate-y-full pb-1 text-[10px] font-semibold font-mono text-[#B91C1C]"
                style={{ top: `${thresholdPct}%` }}
              >
                {series.thresholdLabel}
              </span>
            )}

            {/* Latest dot marker */}
            {series.values.length > 0 && (
              <span
                className="pointer-events-none absolute w-2.5 h-2.5 rounded-full border-2 border-white shadow-xs -translate-x-1/2 -translate-y-1/2"
                style={{
                  left: '100%',
                  top: `${(toY(series.values[series.values.length - 1]) / H) * 100}%`,
                  backgroundColor: series.stroke,
                }}
              />
            )}

            {/* Hover crosshair & tooltip */}
            {activeIdx !== null && history[activeIdx] && (
              <>
                <span
                  className="pointer-events-none absolute top-0 bottom-0 w-px border-l border-dashed border-[#94A3B8]"
                  style={{ left: `${(toX(activeIdx) / W) * 100}%` }}
                />
                <span
                  className="pointer-events-none absolute w-2.5 h-2.5 rounded-full border-2 border-white shadow-xs -translate-x-1/2 -translate-y-1/2"
                  style={{
                    left: `${(toX(activeIdx) / W) * 100}%`,
                    top: `${(toY(series.values[activeIdx]) / H) * 100}%`,
                    backgroundColor: series.stroke,
                  }}
                />
                <div
                  className="pointer-events-none absolute top-2 px-2.5 py-1.5 rounded-lg bg-[#0E1D30] text-white text-[11px] font-mono tabular-nums shadow-md z-10"
                  style={{
                    left: `${Math.min(88, Math.max(12, (toX(activeIdx) / W) * 100))}%`,
                    transform: 'translateX(-50%)',
                  }}
                >
                  <div className="font-bold">
                    {Math.round(series.values[activeIdx])}
                    {series.unitLabel}
                  </div>
                  <div className="text-[10px] text-slate-300">
                    {new Date(history[activeIdx].timestamp).toLocaleTimeString([], {
                      hour12: false,
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="mt-2 flex items-center justify-between text-[10px] font-mono text-[#7B8A9C] tabular-nums">
            <span>-{history.length}s</span>
            <span>Now ({history.length} samples)</span>
          </div>
        </div>
      </div>
    </div>
  );
}
