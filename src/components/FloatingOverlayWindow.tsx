import { useEffect, useState } from 'react';
import { GripHorizontal, LayoutGrid, X } from 'lucide-react';
import type { OverlayLayout, TemperatureUnit } from '../types';
import {
  closeOverlayWindow,
  fetchNativeTelemetry,
  formatNetRate,
  getOverlayState,
  type NativeTelemetryPayload,
} from '../utils/nativeTelemetry';
import { formatTemperature } from '../utils/telemetry';

interface FloatingOverlayConfig {
  layout?: OverlayLayout;
  bgColor?: string;
  borderColor?: string;
  accentColor?: string;
  labelColor?: string;
  valueColor?: string;
  opacityPct?: number;
  borderRadius?: number;
  tempUnit?: TemperatureUnit;
  fontSize?: 'compact' | 'standard' | 'large';
  headerTitle?: string;
  showCpu?: boolean;
  showGpu?: boolean;
  showRam?: boolean;
  showDisk?: boolean;
  showNet?: boolean;
}

const DEFAULT_CFG: Required<FloatingOverlayConfig> = {
  layout: 'bar',
  bgColor: '#0A1320',
  borderColor: '#253A54',
  accentColor: '#38BDF8',
  labelColor: '#94A3B8',
  valueColor: '#F8FAFC',
  opacityPct: 86,
  borderRadius: 12,
  tempUnit: 'C',
  fontSize: 'standard',
  headerTitle: 'STATDECK HUD',
  showCpu: true,
  showGpu: true,
  showRam: true,
  showDisk: true,
  showNet: true,
};

const LAYOUT_CYCLE: OverlayLayout[] = ['bar', 'stacked', 'grid', 'compact', 'ticker', 'graph', 'pill'];

function hexToRgb(hex: string): string {
  const c = hex.replace('#', '');
  if (c.length !== 6) return '10, 19, 32';
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return '10, 19, 32';
  return `${r}, ${g}, ${b}`;
}

export function FloatingOverlayWindow() {
  const [data, setData] = useState<NativeTelemetryPayload | null>(null);
  const [cpuHistory, setCpuHistory] = useState<number[]>([]);
  const [cfg, setCfg] = useState<Required<FloatingOverlayConfig>>(DEFAULT_CFG);
  const [layoutOverride, setLayoutOverride] = useState<OverlayLayout | null>(null);

  useEffect(() => {
    document.documentElement.classList.add('statdeck-overlay-mode');
    return () => {
      document.documentElement.classList.remove('statdeck-overlay-mode');
    };
  }, []);

  useEffect(() => {
    let active = true;
    const applyJson = (raw: string | null | undefined) => {
      if (!raw || !active) return;
      try {
        const parsed = JSON.parse(raw) as FloatingOverlayConfig;
        setCfg({ ...DEFAULT_CFG, ...parsed });
      } catch {
        // Ignore malformed JSON
      }
    };

    const pollTelemetry = () => {
      fetchNativeTelemetry()
        .then((p) => {
          if (active && p) {
            setData(p);
            setCpuHistory((prev) => [...prev.slice(-27), p.cpuLoadPct]);
          }
        })
        .catch(() => {});
    };
    const pollCfg = () => {
      getOverlayState()
        .then(applyJson)
        .catch(() => {});
    };

    pollTelemetry();
    pollCfg();
    const tId = window.setInterval(pollTelemetry, 1000);
    const cId = window.setInterval(pollCfg, 1200);

    return () => {
      active = false;
      window.clearInterval(tId);
      window.clearInterval(cId);
    };
  }, []);

  const layout = layoutOverride ?? cfg.layout;
  const gpu = data?.gpus?.[0] ?? null;
  const alpha = Math.max(0.25, Math.min(1, cfg.opacityPct / 100));
  const gpuTempStr = gpu && gpu.tempC !== null ? formatTemperature(gpu.tempC, cfg.tempUnit) : '--';
  const cpuTempStr =
    data && data.cpuPackageTempC !== null ? formatTemperature(data.cpuPackageTempC, cfg.tempUnit) : null;
  const cpuPowerStr =
    data && data.cpuPowerW !== null ? `${Math.round(data.cpuPowerW)}W` : null;
  const gpuTempColor =
    gpu && gpu.tempC !== null
      ? gpu.tempC >= 80
        ? '#F87171'
        : gpu.tempC >= 65
          ? '#FBBF24'
          : '#4ADE80'
      : cfg.valueColor;

  const sizeClass =
    cfg.fontSize === 'compact' ? 'text-[10px]' : cfg.fontSize === 'large' ? 'text-[13px]' : 'text-[11.5px]';

  const cycleLayout = () => {
    const idx = LAYOUT_CYCLE.indexOf(layout);
    setLayoutOverride(LAYOUT_CYCLE[(idx + 1) % LAYOUT_CYCLE.length]);
  };

  const precisionTag =
    data?.sourceMeta?.cpuTempPrecision === 'hardware_sensor' ||
    data?.sourceMeta?.gpuPrecision === 'hardware_sensor'
      ? 'HW'
      : 'OS';

  const sparkPoints = cpuHistory
    .map((val, i) => {
      const x = cpuHistory.length > 1 ? (i / (cpuHistory.length - 1)) * 180 : 180;
      const y = 30 - (Math.min(100, Math.max(0, val)) / 100) * 26;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="w-screen h-screen p-1.5 flex items-start justify-start bg-transparent select-none overflow-hidden">
      <div
        className={`font-mono tabular-nums border shadow-2xl px-3 py-2 flex flex-col gap-1.5 backdrop-blur-md ${
          layout === 'compact' || layout === 'pill' ? 'w-auto max-w-full' : 'w-full'
        }`}
        style={{
          backgroundColor: `rgba(${hexToRgb(cfg.bgColor)}, ${alpha})`,
          borderColor: cfg.borderColor,
          borderRadius: `${layout === 'pill' ? 999 : cfg.borderRadius}px`,
          color: cfg.valueColor,
        }}
      >
        {/* Drag Handle Header */}
        <div
          data-tauri-drag-region
          className={`flex items-center justify-between gap-2 cursor-move ${
            layout === 'pill' ? 'hidden' : 'pb-1 border-b border-white/10'
          }`}
        >
          <div
            data-tauri-drag-region
            className="flex items-center gap-1.5 text-[10px] font-bold tracking-[0.08em]"
            style={{ color: cfg.accentColor }}
          >
            <GripHorizontal className="w-3 h-3 opacity-80" aria-hidden="true" />
            <span data-tauri-drag-region>{cfg.headerTitle}</span>
            <span className="px-1 py-0.2 rounded bg-white/10 text-[8.5px] font-semibold text-slate-200">
              {precisionTag}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={cycleLayout}
              title={`Switch layout (${layout})`}
              aria-label="Switch overlay layout"
              className="p-0.5 rounded hover:bg-white/15 text-slate-300 hover:text-white cursor-pointer"
            >
              <LayoutGrid className="w-3 h-3" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => void closeOverlayWindow()}
              aria-label="Close overlay"
              className="p-0.5 rounded hover:bg-white/15 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-3 h-3" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Live Metrics */}
        {!data ? (
          <div className="text-[11px] text-slate-300 py-1">Connecting to StatDeck sensors…</div>
        ) : layout === 'grid' ? (
          <div className={`grid grid-cols-2 sm:grid-cols-4 gap-2 ${sizeClass}`}>
            {cfg.showCpu && (
              <div>
                <div className="text-[9.5px] opacity-70" style={{ color: cfg.labelColor }}>CPU</div>
                <div className="font-bold">
                  {cpuTempStr ? `${cpuTempStr} · ` : ''}{data.cpuLoadPct}%{cpuPowerStr ? ` · ${cpuPowerStr}` : ''} · {data.cpuClockGhz.toFixed(2)}G
                </div>
              </div>
            )}
            {cfg.showGpu && gpu && (
              <div>
                <div className="text-[9.5px] opacity-70" style={{ color: cfg.labelColor }}>GPU</div>
                <div className="font-bold" style={{ color: gpuTempColor }}>
                  {gpuTempStr} {gpu.loadPct !== null ? `${gpu.loadPct}%` : ''} {gpu.powerW !== null ? `${Math.round(gpu.powerW)}W` : ''}
                </div>
              </div>
            )}
            {cfg.showRam && (
              <div>
                <div className="text-[9.5px] opacity-70" style={{ color: cfg.labelColor }}>RAM</div>
                <div className="font-bold">{data.memUsedGb.toFixed(1)}G ({data.memLoadPct}%)</div>
              </div>
            )}
            {(cfg.showDisk || cfg.showNet) && (
              <div>
                <div className="text-[9.5px] opacity-70" style={{ color: cfg.labelColor }}>I/O</div>
                <div className="font-bold">
                  {cfg.showDisk ? `R${(data.diskReadMbs ?? 0).toFixed(1)} ` : ''}
                  {cfg.showNet ? `↓${formatNetRate(data.netRxKbps)}` : ''}
                </div>
              </div>
            )}
          </div>
        ) : layout === 'stacked' ? (
          <div className={`flex flex-col gap-0.5 ${sizeClass}`}>
            {cfg.showCpu && (
              <div className="flex justify-between gap-4">
                <span style={{ color: cfg.labelColor }}>CPU</span>
                <span className="font-bold">
                  {cpuTempStr ? `${cpuTempStr} · ` : ''}{data.cpuLoadPct}%{cpuPowerStr ? ` · ${cpuPowerStr}` : ''} · {data.cpuClockGhz.toFixed(2)} GHz
                </span>
              </div>
            )}
            {cfg.showGpu && gpu && (
              <div className="flex justify-between gap-4">
                <span style={{ color: cfg.labelColor }}>GPU</span>
                <span className="font-bold" style={{ color: gpuTempColor }}>
                  {gpuTempStr} · {gpu.loadPct ?? 0}%{gpu.powerW !== null ? ` · ${Math.round(gpu.powerW)}W` : ''}
                  {gpu.fanPct !== null && gpu.fanPct !== undefined ? ` · F${gpu.fanPct}%` : ''}
                </span>
              </div>
            )}
            {cfg.showRam && (
              <div className="flex justify-between gap-4">
                <span style={{ color: cfg.labelColor }}>RAM</span>
                <span className="font-bold">{data.memUsedGb.toFixed(1)} / {data.memTotalGb.toFixed(0)} GB ({data.memLoadPct}%)</span>
              </div>
            )}
            {cfg.showDisk && (
              <div className="flex justify-between gap-4">
                <span style={{ color: cfg.labelColor }}>DISK</span>
                <span>R {(data.diskReadMbs ?? 0).toFixed(1)} · W {(data.diskWriteMbs ?? 0).toFixed(1)} MB/s</span>
              </div>
            )}
            {cfg.showNet && (
              <div className="flex justify-between gap-4">
                <span style={{ color: cfg.labelColor }}>NET</span>
                <span>↓ {formatNetRate(data.netRxKbps)} · ↑ {formatNetRate(data.netTxKbps)}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            <div data-tauri-drag-region className={`flex flex-wrap items-center gap-x-3.5 gap-y-1 ${sizeClass}`}>
              {cfg.showCpu && (
                <div className="inline-flex items-baseline gap-1 whitespace-nowrap">
                  <span className="text-[10px] font-semibold" style={{ color: cfg.labelColor }}>CPU</span>
                  {cpuTempStr && <span className="font-bold">{cpuTempStr}</span>}
                  <span className="font-bold">{data.cpuLoadPct}%</span>
                  {cpuPowerStr && <span className="text-[10px] opacity-80">{cpuPowerStr}</span>}
                  <span className="text-[10px] opacity-80">{data.cpuClockGhz.toFixed(2)}G</span>
                </div>
              )}

              {cfg.showGpu && gpu && (
                <div className="inline-flex items-baseline gap-1 whitespace-nowrap">
                  <span className="text-[10px] font-semibold" style={{ color: cfg.labelColor }}>GPU</span>
                  <span className="font-bold" style={{ color: gpuTempColor }}>{gpuTempStr}</span>
                  {gpu.loadPct !== null && <span className="text-[10px] opacity-80">{gpu.loadPct}%</span>}
                  {gpu.powerW !== null && <span className="text-[10px] opacity-75">{Math.round(gpu.powerW)}W</span>}
                  {gpu.fanPct !== null && gpu.fanPct !== undefined && (
                    <span className="text-[10px] opacity-75">F{gpu.fanPct}%</span>
                  )}
                </div>
              )}

              {cfg.showRam && (
                <div className="inline-flex items-baseline gap-1 whitespace-nowrap">
                  <span className="text-[10px] font-semibold" style={{ color: cfg.labelColor }}>RAM</span>
                  <span className="font-bold">{data.memUsedGb.toFixed(1)}G</span>
                  <span className="text-[10px] opacity-75">({data.memLoadPct}%)</span>
                </div>
              )}

              {cfg.showDisk && layout !== 'compact' && layout !== 'pill' && (
                <div className="inline-flex items-baseline gap-1 whitespace-nowrap">
                  <span className="text-[10px] font-semibold" style={{ color: cfg.labelColor }}>DISK</span>
                  <span className="text-[10.5px]">R{(data.diskReadMbs ?? 0).toFixed(1)} W{(data.diskWriteMbs ?? 0).toFixed(1)}</span>
                </div>
              )}

              {cfg.showNet && layout !== 'compact' && layout !== 'pill' && (
                <div className="inline-flex items-baseline gap-1 whitespace-nowrap">
                  <span className="text-[10px] font-semibold" style={{ color: cfg.labelColor }}>NET</span>
                  <span className="text-[10.5px]">↓{formatNetRate(data.netRxKbps)}</span>
                </div>
              )}

              {layout === 'pill' && (
                <button
                  type="button"
                  onClick={() => void closeOverlayWindow()}
                  aria-label="Close overlay"
                  className="ml-1 p-0.5 rounded-full hover:bg-white/15 text-slate-300 cursor-pointer"
                >
                  <X className="w-3 h-3" aria-hidden="true" />
                </button>
              )}
            </div>

            {layout === 'graph' && sparkPoints && (
              <svg viewBox="0 0 180 32" className="w-full h-7 opacity-90" aria-hidden="true">
                <polyline
                  fill="none"
                  stroke={cfg.accentColor}
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                  points={sparkPoints}
                />
              </svg>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
