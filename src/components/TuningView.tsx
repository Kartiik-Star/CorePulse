import { useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { Lock, Save, ShieldCheck, Trash2, Unlock } from 'lucide-react';
import type { AppSettings, FanCurvePoint, HardwareSnapshot, TuningProfile } from '../types';
import {
  FAN_CURVE_PRESETS,
  clampFanCurvePoints,
  interpolateFanPwm,
  loadTuningProfiles,
  saveTuningProfiles,
} from '../utils/benchmark';
import { formatTemperature } from '../utils/telemetry';

interface TuningViewProps {
  snapshot: HardwareSnapshot;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onNotice: (message: string) => void;
}

export function TuningView({ snapshot, settings, onUpdateSettings, onNotice }: TuningViewProps) {
  const [profiles, setProfiles] = useState<TuningProfile[]>(() => loadTuningProfiles());
  const [newProfileName, setNewProfileName] = useState('');
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const locked = settings.safeMode;
  const cpuTempMissing = Boolean(snapshot.isNative && snapshot.cpuTempAvailable === false);
  const curve = clampFanCurvePoints(settings.fanCurve);
  const targetFanPct = cpuTempMissing ? null : interpolateFanPwm(curve, snapshot.cpuPackageTempC);
  const targetRpm = targetFanPct !== null ? Math.round(450 + targetFanPct * 24) : null;

  const W = 960;
  const H = 220;
  const PAD_L = 44;
  const PAD_R = 24;
  const PAD_T = 18;
  const PAD_B = 30;
  const plotW = W - PAD_L - PAD_R;
  const plotH = H - PAD_T - PAD_B;

  const tempToX = (t: number) => PAD_L + ((t - 20) / 80) * plotW;
  const pctToY = (p: number) => PAD_T + plotH - (p / 100) * plotH;

  const xToTemp = (x: number) => Math.max(20, Math.min(100, Math.round(20 + ((x - PAD_L) / plotW) * 80)));
  const yToPct = (y: number) => Math.max(0, Math.min(100, Math.round(100 - ((y - PAD_T) / plotH) * 100)));

  const polyPoints = curve.map((p) => `${tempToX(p.tempC).toFixed(1)},${pctToY(p.fanPct).toFixed(1)}`).join(' ');
  const areaPoints = `${tempToX(curve[0].tempC).toFixed(1)},${pctToY(0)} ${polyPoints} ${tempToX(curve[curve.length - 1].tempC).toFixed(1)},${pctToY(0)}`;

  const handlePointMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (dragIdx === null || locked || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    const y = ((e.clientY - rect.top) / rect.height) * H;
    const nextTemp = xToTemp(x);
    const nextPct = yToPct(y);

    const updated = curve.map((pt, i) => (i === dragIdx ? { tempC: nextTemp, fanPct: nextPct } : pt));
    onUpdateSettings({ fanCurve: updated });
  };

  const applyFanPreset = (preset: 'quiet' | 'balanced' | 'turbo') => {
    if (locked) return;
    onUpdateSettings({ fanCurve: FAN_CURVE_PRESETS[preset] });
    onNotice(`Applied ${preset} fan curve profile.`);
  };

  const applyProfile = (profile: TuningProfile) => {
    onUpdateSettings({
      gpuPowerLimitPct: profile.powerLimitPct,
      gpuCoreOffsetMhz: profile.coreOffsetMhz,
      gpuMemOffsetMhz: profile.memOffsetMhz,
      gpuUndervoltMv: profile.undervoltMv,
      fanCurve: profile.fanCurve,
    });
    onNotice(`Loaded tuning profile "${profile.name}".`);
  };

  const handleSaveProfile = () => {
    const name = newProfileName.trim();
    if (!name) return;
    const created: TuningProfile = {
      id: `prof-${Date.now()}`,
      name,
      description: `Power ${settings.gpuPowerLimitPct}% · Core ${settings.gpuCoreOffsetMhz >= 0 ? '+' : ''}${settings.gpuCoreOffsetMhz} MHz`,
      powerLimitPct: settings.gpuPowerLimitPct,
      coreOffsetMhz: settings.gpuCoreOffsetMhz,
      memOffsetMhz: settings.gpuMemOffsetMhz,
      undervoltMv: settings.gpuUndervoltMv,
      fanCurve: curve,
    };
    const next = [...profiles, created];
    setProfiles(next);
    saveTuningProfiles(next);
    setNewProfileName('');
    onNotice(`Saved profile "${name}".`);
  };

  const updatePointSlider = (idx: number, field: keyof FanCurvePoint, value: number) => {
    if (locked) return;
    const updated = curve.map((pt, i) => (i === idx ? { ...pt, [field]: value } : pt));
    onUpdateSettings({ fanCurve: clampFanCurvePoints(updated) });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap lg:flex-nowrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-[18px] font-bold text-[#0E1D30]">Tuning &amp; Fan Curve Planner</h2>
          <p className="text-[12px] text-[#64748B] mt-0.5">
            Design fan curves, power limits, and undervolt profiles safely — stored locally without writing hardware registers.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            onUpdateSettings({ safeMode: !settings.safeMode });
            onNotice(settings.safeMode ? 'Safe Mode unlocked for offline tuning.' : 'Anti-Cheat Safe Mode enabled · Tuning locked.');
          }}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-[12px] font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            locked
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900 hover:bg-emerald-100'
              : 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
          }`}
        >
          {locked ? <Lock className="w-3.5 h-3.5" aria-hidden="true" /> : <Unlock className="w-3.5 h-3.5" aria-hidden="true" />}
          {locked ? 'Safe Mode Locked' : 'Tuning Unlocked'}
        </button>
      </div>

      {/* Safe Mode Explanation Banner */}
      {locked && (
        <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-[12px]">
          <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            <strong>Anti-Cheat Safe Mode is ON.</strong> Hardware tuning sliders and fan writes are locked so no kernel driver writes happen while playing protected games like Forza Horizon 6.
          </span>
        </div>
      )}

      {/* Quick OC Safety Guard */}
      {(() => {
        const estPowerDeltaPct = settings.gpuPowerLimitPct - 100;
        const estTempDeltaC = Math.round(
          estPowerDeltaPct * 0.28 + settings.gpuCoreOffsetMhz * 0.015 + settings.gpuUndervoltMv * 0.08,
        );
        const isAggressive = settings.gpuPowerLimitPct > 110 || settings.gpuUndervoltMv > 20 || settings.gpuCoreOffsetMhz > 180;
        return (
          <div className="bg-white rounded-xl border border-[#DCE3EC] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-[12px]">
            <div className="flex items-center gap-2">
              <ShieldCheck
                className={`w-4 h-4 shrink-0 ${isAggressive ? 'text-[#B45309]' : 'text-[#1F7A4C]'}`}
                aria-hidden="true"
              />
              <span className="font-semibold text-[#0E1D30]">
                Quick OC Safety Guard:{' '}
                <strong className={isAggressive ? 'text-[#B45309]' : 'text-[#1F7A4C]'}>
                  {isAggressive ? 'Aggressive — verify stability in Stress Test' : 'Conservative & Within Safe Limits'}
                </strong>
              </span>
            </div>
            <div className="flex items-center gap-4 font-mono tabular-nums text-[11.5px] text-[#475569]">
              <span>Power Δ: <strong className="text-[#0E1D30]">{estPowerDeltaPct >= 0 ? '+' : ''}{estPowerDeltaPct}%</strong></span>
              <span>Est. Temp Δ: <strong className={estTempDeltaC > 4 ? 'text-[#B45309]' : 'text-[#1F7A4C]'}>{estTempDeltaC >= 0 ? '+' : ''}{estTempDeltaC}°C</strong></span>
              <span>Voltage: <strong className="text-[#0E1D30]">{settings.gpuUndervoltMv >= 0 ? '+' : ''}{settings.gpuUndervoltMv} mV</strong></span>
            </div>
          </div>
        );
      })()}

      {/* Fan Curve Interactive SVG Editor */}
      <div className={`bg-white rounded-xl border border-[#DCE3EC] p-5 space-y-4 ${locked ? 'opacity-80' : ''}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-[14.5px] font-bold text-[#0E1D30]">Acoustic Fan Curve</h3>
            <p className="text-[11.5px] text-[#64748B] font-mono tabular-nums mt-0.5">
              {cpuTempMissing
                ? 'Current CPU Temp: — (OS Read-Only) · Curve preview ready'
                : `Current ${formatTemperature(snapshot.cpuPackageTempC, settings.tempUnit)} → Target ${targetFanPct}% PWM (~${targetRpm} RPM)`}
            </p>
          </div>
          <div className="inline-flex p-0.5 rounded-lg bg-[#E9EEF5]" role="group" aria-label="Fan curve presets">
            {(['quiet', 'balanced', 'turbo'] as const).map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={locked}
                onClick={() => applyFanPreset(preset)}
                className="px-3 py-1 rounded-md text-[11.5px] font-semibold capitalize text-[#475569] hover:text-[#0E1D30] hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className={`w-full h-[220px] select-none touch-none ${locked ? 'cursor-not-allowed' : 'cursor-crosshair'}`}
          onPointerMove={handlePointMove}
          onPointerUp={() => setDragIdx(null)}
          onPointerLeave={() => setDragIdx(null)}
          role="img"
          aria-label="Interactive fan curve editor"
        >
          {[0, 25, 50, 75, 100].map((pct) => (
            <g key={pct}>
              <line x1={PAD_L} y1={pctToY(pct)} x2={W - PAD_R} y2={pctToY(pct)} stroke="#E8EEF5" strokeWidth="1" />
              <text x={PAD_L - 8} y={pctToY(pct) + 4} textAnchor="end" fill="#64748B" fontSize="10" fontFamily="JetBrains Mono, monospace">
                {pct}%
              </text>
            </g>
          ))}
          {[20, 40, 60, 80, 100].map((temp) => (
            <g key={temp}>
              <line x1={tempToX(temp)} y1={PAD_T} x2={tempToX(temp)} y2={H - PAD_B} stroke="#F1F5F9" strokeWidth="1" />
              <text x={tempToX(temp)} y={H - 10} textAnchor="middle" fill="#64748B" fontSize="10" fontFamily="JetBrains Mono, monospace">
                {temp}°C
              </text>
            </g>
          ))}

          {/* Current live temp marker line */}
          {!cpuTempMissing && (
            <line
              x1={tempToX(Math.max(20, Math.min(100, snapshot.cpuPackageTempC)))}
              y1={PAD_T}
              x2={tempToX(Math.max(20, Math.min(100, snapshot.cpuPackageTempC)))}
              y2={H - PAD_B}
              stroke="#D97706"
              strokeWidth="1.5"
              strokeDasharray="4 4"
              opacity="0.7"
            />
          )}

          <polygon points={areaPoints} fill="rgba(22, 82, 168, 0.12)" />
          <polyline points={polyPoints} fill="none" stroke="#1652A8" strokeWidth="2.5" strokeLinejoin="round" />

          {curve.map((pt, i) => (
            <g key={`${i}-${pt.tempC}`}>
              <circle
                cx={tempToX(pt.tempC)}
                cy={pctToY(pt.fanPct)}
                r={dragIdx === i ? 9 : 7}
                fill="#0E1D30"
                stroke="#FFFFFF"
                strokeWidth="2.5"
                onPointerDown={(e) => {
                  if (locked) return;
                  e.stopPropagation();
                  setDragIdx(i);
                }}
              />
            </g>
          ))}
        </svg>

        {/* Fine numeric sliders per node for keyboard/accessibility */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-1">
          {curve.map((pt, i) => (
            <div key={i} className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-2.5 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums font-semibold text-[#0E1D30]">
                <span>{pt.tempC}°C</span>
                <span className="text-[#1652A8]">{pt.fanPct}%</span>
              </div>
              <input
                type="range"
                aria-label={`Point ${i + 1} fan speed at ${pt.tempC} degrees`}
                min={0}
                max={100}
                disabled={locked}
                value={pt.fanPct}
                onChange={(e) => updatePointSlider(i, 'fanPct', Number(e.target.value))}
                className="w-full core-slider"
              />
            </div>
          ))}
        </div>
      </div>

      {/* GPU / Power Tuning Sliders */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className={`bg-white rounded-xl border border-[#DCE3EC] p-5 space-y-4 ${locked ? 'opacity-75' : ''}`}>
          <h3 className="text-[14px] font-bold text-[#0E1D30]">Power &amp; Clock Targets</h3>

          <SliderRow
            id="tune-power"
            label="Power Limit"
            value={settings.gpuPowerLimitPct}
            unit="%"
            min={70}
            max={120}
            disabled={locked}
            onChange={(v) => onUpdateSettings({ gpuPowerLimitPct: v })}
          />
          <SliderRow
            id="tune-core"
            label="Core Clock Offset"
            value={settings.gpuCoreOffsetMhz}
            unit=" MHz"
            min={-250}
            max={250}
            signed
            disabled={locked}
            onChange={(v) => onUpdateSettings({ gpuCoreOffsetMhz: v })}
          />
          <SliderRow
            id="tune-mem"
            label="Memory Clock Offset"
            value={settings.gpuMemOffsetMhz}
            unit=" MHz"
            min={-500}
            max={1200}
            signed
            disabled={locked}
            onChange={(v) => onUpdateSettings({ gpuMemOffsetMhz: v })}
          />
          <SliderRow
            id="tune-uv"
            label="Voltage / Undervolt Target"
            value={settings.gpuUndervoltMv}
            unit=" mV"
            min={-125}
            max={50}
            signed
            disabled={locked}
            onChange={(v) => onUpdateSettings({ gpuUndervoltMv: v })}
          />
        </div>

        {/* Saveable Profiles */}
        <div className="bg-white rounded-xl border border-[#DCE3EC] p-5 space-y-4">
          <h3 className="text-[14px] font-bold text-[#0E1D30]">Saved Profiles</h3>

          <div className="space-y-2 max-h-[200px] overflow-y-auto">
            {profiles.map((prof) => (
              <div
                key={prof.id}
                className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]"
              >
                <div className="min-w-0">
                  <div className="text-[12.5px] font-semibold text-[#0E1D30] truncate">{prof.name}</div>
                  <div className="text-[11px] text-[#64748B] truncate">{prof.description}</div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => applyProfile(prof)}
                    className="px-2.5 py-1 rounded-md bg-[#0E1D30] text-white text-[11px] font-semibold hover:bg-[#1E3656] cursor-pointer"
                  >
                    Load
                  </button>
                  {profiles.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Delete profile ${prof.name}`}
                      onClick={() => {
                        const next = profiles.filter((p) => p.id !== prof.id);
                        setProfiles(next);
                        saveTuningProfiles(next);
                      }}
                      className="p-1 text-[#94A3B8] hover:text-[#B91C1C] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2 pt-2 border-t border-[#EEF2F6]">
            <input
              type="text"
              value={newProfileName}
              onChange={(e) => setNewProfileName(e.target.value)}
              placeholder="New profile name…"
              className="flex-1 rounded-lg border border-[#D4DCE6] bg-[#F8FAFC] px-3 py-2 text-[12px] text-[#0E1D30] outline-none focus:border-[#1652A8]"
            />
            <button
              type="button"
              onClick={handleSaveProfile}
              disabled={!newProfileName.trim()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1652A8] text-white text-[12px] font-semibold hover:bg-[#1E62C4] disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface SliderRowProps {
  id: string;
  label: string;
  value: number;
  unit: string;
  min: number;
  max: number;
  signed?: boolean;
  disabled: boolean;
  onChange: (val: number) => void;
}

function SliderRow({ id, label, value, unit, min, max, signed, disabled, onChange }: SliderRowProps) {
  const formatted = `${signed && value > 0 ? '+' : ''}${value}${unit}`;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[12px]">
        <label htmlFor={id} className="font-semibold text-[#0E1D30]">
          {label}
        </label>
        <span className="font-mono tabular-nums font-bold text-[#1652A8]">{formatted}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full core-slider disabled:opacity-50"
      />
    </div>
  );
}
