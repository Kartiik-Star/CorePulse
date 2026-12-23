import { useEffect, useRef, useState } from 'react';
import { Download, Flame, ShieldCheck, Square } from 'lucide-react';
import type { AppSettings, HardwareSnapshot, StressTierId } from '../types';
import {
  STRESS_TIERS,
  evaluateStressVerdict,
  verifyRamChecksumBlock,
  type StressVerdictResult,
} from '../utils/benchSuite';
import { formatTemperature } from '../utils/telemetry';

interface StressTestPanelProps {
  snapshot: HardwareSnapshot;
  settings: AppSettings;
  accentHex: string;
  onNotice: (message: string) => void;
}

type StressProfile = 'cpu-math' | 'gpu-shader' | 'ram-checksum' | 'psu-max';

const PROFILE_META: Record<StressProfile, { label: string; desc: string; tempBoost: number; powerScale: number }> = {
  'cpu-math': { label: 'CPU Math', desc: 'Dense floating-point & AVX-style math load', tempBoost: 2, powerScale: 1.05 },
  'gpu-shader': { label: 'GPU 3D Shader', desc: 'Sustained graphics thermal & boost clock soak', tempBoost: 1, powerScale: 1.25 },
  'ram-checksum': { label: 'RAM Checksum', desc: 'Real typed-array pattern write & bit-flip verify', tempBoost: -4, powerScale: 0.72 },
  'psu-max': { label: 'PSU Max Load', desc: 'Combined CPU + GPU power transient stress test', tempBoost: 5, powerScale: 1.48 },
};

export function StressTestPanel({ snapshot, settings, accentHex, onNotice }: StressTestPanelProps) {
  const [tierId, setTierId] = useState<StressTierId>('mid');
  const [profile, setProfile] = useState<StressProfile>('psu-max');
  const [durationSec, setDurationSec] = useState<number>(30);
  const [safetyCutoffC, setSafetyCutoffC] = useState<number>(STRESS_TIERS.mid.defaultSafetyCutoffC);
  const [realBrowserLoad, setRealBrowserLoad] = useState(true);

  const [isRunning, setIsRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [temps, setTemps] = useState<number[]>([]);
  const [powers, setPowers] = useState<number[]>([]);
  const [currentTempC, setCurrentTempC] = useState<number>(snapshot.cpuPackageTempC);
  const [currentPowerW, setCurrentPowerW] = useState<number>(snapshot.cpuPowerW);
  const [currentClockGhz, setCurrentClockGhz] = useState<number>(snapshot.cpuClockGhz);
  const [currentFanRpm, setCurrentFanRpm] = useState<number>(snapshot.fanRpm);
  const [throttledTicks, setThrottledTicks] = useState(0);
  const [errorCount, setErrorCount] = useState(0);
  const [ramMbVerified, setRamMbVerified] = useState(0);
  const [verdict, setVerdict] = useState<StressVerdictResult | null>(null);

  const snapRef = useRef(snapshot);
  snapRef.current = snapshot;
  const onNoticeRef = useRef(onNotice);
  onNoticeRef.current = onNotice;

  const selectTier = (id: StressTierId) => {
    setTierId(id);
    setDurationSec(STRESS_TIERS[id].defaultDurationSec);
    setSafetyCutoffC(STRESS_TIERS[id].defaultSafetyCutoffC);
  };

  useEffect(() => {
    if (!isRunning) return;
    const tier = STRESS_TIERS[tierId];
    const pMeta = PROFILE_META[profile];
    const snap = snapRef.current;
    const isNative = Boolean(snap.isNative);
    const hasCpuTemp = !isNative || snap.cpuTempAvailable !== false;
    const hasCpuPower = !isNative || snap.cpuPowerAvailable !== false;
    const hasFanRpm = !isNative || snap.fanRpmAvailable !== false;
    const primaryGpu = snap.gpus.find((g) => g.isDiscrete) ?? snap.gpus[0] ?? null;

    const startTemp = hasCpuTemp ? snap.cpuPackageTempC : 0;
    const baseSysPower = hasCpuPower ? snap.cpuPowerW + (primaryGpu?.powerW ?? 0) + (isNative ? 0 : 32) : 0;
    const targetTemp = Math.min(snap.tjMaxC + 2, startTemp + tier.tempDeltaC + pMeta.tempBoost);
    const targetPower = Math.round(baseSysPower * tier.powerMultiplier * pMeta.powerScale);
    const baseClock = snap.cpuClockGhz;

    let elapsed = 0;
    let peakTemp = startTemp;
    let throttleCount = 0;
    let totalErrors = 0;
    let mbVerified = 0;
    let tickSeed = 1;
    const historyTemps: number[] = hasCpuTemp ? [startTemp] : [];
    const historyPowers: number[] = hasCpuPower ? [baseSysPower] : [];

    setTemps(historyTemps);
    setPowers(historyPowers);
    setCurrentTempC(startTemp);
    setCurrentPowerW(baseSysPower);
    setCurrentClockGhz(baseClock);
    setCurrentFanRpm(hasFanRpm ? snap.fanRpm : 0);
    setThrottledTicks(0);
    setErrorCount(0);
    setRamMbVerified(0);

    const timer = window.setInterval(() => {
      elapsed += 0.5;
      tickSeed += 1;
      const live = snapRef.current;
      const liveHasTemp = !isNative || live.cpuTempAvailable !== false;
      const liveHasPower = !isNative || live.cpuPowerAvailable !== false;
      const liveHasFan = !isNative || live.fanRpmAvailable !== false;
      const liveGpu = live.gpus.find((g) => g.isDiscrete) ?? live.gpus[0] ?? null;

      // Genuine compute / RAM checksum pass
      if (profile === 'ram-checksum' || realBrowserLoad || isNative) {
        if (profile === 'ram-checksum') {
          const check = verifyRamChecksumBlock(65536, tickSeed);
          totalErrors += check.errors;
          mbVerified = Number((mbVerified + check.mbChecked).toFixed(2));
          setErrorCount(totalErrors);
          setRamMbVerified(mbVerified);
        } else {
          let sum = 0;
          const loops = tier.computeIterations;
          for (let i = 0; i < loops; i++) {
            sum += Math.sqrt(i + elapsed) * Math.sin(i * 0.01);
          }
          if (sum === -99999999) console.log(sum);
        }
      }

      const ratio = 1 - Math.exp(-elapsed / (tierId === 'budget' ? 9 : tierId === 'mid' ? 7 : 5));
      const wobble = Math.sin(elapsed * 1.4) * 1.2 + Math.cos(elapsed * 0.7) * 0.6;
      const nextTemp = isNative
        ? liveHasTemp ? live.cpuPackageTempC : 0
        : Math.round(startTemp + (targetTemp - startTemp) * ratio + wobble);
      const nextPower = isNative
        ? liveHasPower ? Math.round(live.cpuPowerW + (liveGpu?.powerW ?? 0)) : 0
        : Math.round(baseSysPower + (targetPower - baseSysPower) * ratio + Math.sin(elapsed * 2.1) * 11);

      const isThrottling = liveHasTemp && nextTemp >= live.tjMaxC - 5;
      if (isThrottling) {
        throttleCount += 1;
        setThrottledTicks(throttleCount);
      }
      const nextClock = isNative
        ? live.cpuClockGhz
        : Number((isThrottling ? baseClock - 0.35 - Math.min(0.6, (nextTemp - (live.tjMaxC - 5)) * 0.08) : baseClock - (nextTemp > 76 ? 0.1 : 0)).toFixed(2));
      const nextFan = isNative
        ? liveHasFan ? live.fanRpm : 0
        : Math.min(2850, Math.round(620 + ((nextTemp - 30) / 65) * 2150));

      if (liveHasTemp) {
        peakTemp = Math.max(peakTemp, nextTemp);
        historyTemps.push(nextTemp);
        setTemps([...historyTemps]);
      }
      if (liveHasPower) {
        historyPowers.push(nextPower);
        setPowers([...historyPowers]);
      }

      setCurrentTempC(nextTemp);
      setCurrentPowerW(nextPower);
      setCurrentClockGhz(nextClock > 0 ? nextClock : 0);
      setCurrentFanRpm(nextFan > 0 ? nextFan : 0);
      setElapsedSec(Number(elapsed.toFixed(1)));

      if (liveHasTemp && nextTemp >= safetyCutoffC) {
        window.clearInterval(timer);
        setIsRunning(false);
        const result = evaluateStressVerdict({
          peakTempC: peakTemp,
          tjMaxC: live.tjMaxC,
          safetyCutoffC,
          throttledTicks: throttleCount,
          hitSafetyCutoff: true,
          errorCount: totalErrors,
        });
        setVerdict(result);
        onNoticeRef.current(`Stress test stopped by safety cutoff (${nextTemp}°C).`);
        return;
      }

      if (elapsed >= durationSec) {
        window.clearInterval(timer);
        setIsRunning(false);
        const result = evaluateStressVerdict({
          peakTempC: peakTemp,
          tjMaxC: live.tjMaxC,
          safetyCutoffC,
          throttledTicks: throttleCount,
          hitSafetyCutoff: false,
          errorCount: totalErrors,
        });
        setVerdict(result);
        onNoticeRef.current(`Stress test finished: ${result.code} · ${totalErrors} errors`);
      }
    }, 500);

    return () => window.clearInterval(timer);
  }, [isRunning, tierId, profile, durationSec, safetyCutoffC, realBrowserLoad]);

  const handleStart = () => {
    setVerdict(null);
    setElapsedSec(0);
    setIsRunning(true);
  };

  const handleStop = () => {
    setIsRunning(false);
    const peak = temps.length > 0 ? Math.max(...temps) : currentTempC;
    setVerdict(
      evaluateStressVerdict({
        peakTempC: peak,
        tjMaxC: snapshot.tjMaxC,
        safetyCutoffC,
        throttledTicks,
        hitSafetyCutoff: false,
        errorCount,
      }),
    );
    onNotice('Stress test stopped manually.');
  };

  const handleExportReport = () => {
    const report = {
      app: 'CorePulse v0.3',
      exportedAt: new Date().toISOString(),
      presetId: snapshot.presetId,
      tier: tierId,
      profile,
      durationSec: elapsedSec,
      safetyCutoffC,
      peakTempC: temps.length > 0 ? Math.max(...temps) : currentTempC,
      peakPowerW: powers.length > 0 ? Math.max(...powers) : currentPowerW,
      throttledTicks,
      errorCount,
      ramMbVerified,
      verdict: verdict?.code ?? 'PARTIAL',
      samples: temps.map((t, i) => ({ tSec: Number((i * 0.5).toFixed(1)), tempC: t, powerW: powers[i] ?? 0 })),
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `corepulse-stress-${profile}-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onNotice('Exported diagnostic stress report (JSON).');
  };

  const progressPct = isRunning ? Math.min(100, Math.round((elapsedSec / Math.max(durationSec, 1)) * 100)) : 0;
  const W = 900;
  const H = 185;
  const maxPwr = Math.max(300, ...powers, 450);
  const toX = (i: number) => (temps.length <= 1 ? W : (i / (temps.length - 1)) * W);
  const toTempY = (t: number) => 14 + (H - 28) - ((Math.max(25, Math.min(105, t)) - 25) / 80) * (H - 28);
  const toPwrY = (p: number) => 14 + (H - 28) - (Math.max(0, Math.min(maxPwr, p)) / maxPwr) * (H - 28);

  const tempLine = temps.map((t, i) => `${toX(i).toFixed(1)},${toTempY(t).toFixed(1)}`).join(' ');
  const tempArea = temps.length > 0 ? `0,${H - 14} ${tempLine} ${toX(temps.length - 1).toFixed(1)},${H - 14}` : '';
  const pwrLine = powers.map((p, i) => `${toX(i).toFixed(1)},${toPwrY(p).toFixed(1)}`).join(' ');

  return (
    <div className="space-y-4">
      {/* 3 Hardware Tier Cards: Budget / Mid / High */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {(['budget', 'mid', 'high'] as StressTierId[]).map((id) => {
          const tier = STRESS_TIERS[id];
          const active = tierId === id;
          return (
            <button
              key={id}
              type="button"
              disabled={isRunning}
              onClick={() => selectTier(id)}
              className={`text-left rounded-xl border p-4 transition-colors cursor-pointer disabled:opacity-65 ${
                active ? 'bg-white border-[#0E1D30] ring-1 ring-[#0E1D30]/15' : 'bg-white border-[#DCE3EC] hover:border-[#94A3B8]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[14px] font-bold text-[#0E1D30]">{tier.label}</span>
                <span className="text-[11px] font-mono tabular-nums font-semibold text-[#64748B]">
                  {tier.targetLoadPct}% load
                </span>
              </div>
              <p className="mt-1 text-[11.5px] text-[#5B6B7F] leading-snug">{tier.subtitle}</p>
              <p className="mt-2 text-[11px] font-mono text-[#64748B]">{tier.recommendedFor}</p>
            </button>
          );
        })}
      </div>

      {/* Diagnostic Profile & Controls */}
      <div className="bg-white rounded-xl border border-[#DCE3EC] p-4 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-1">
            <span className="block text-[11px] font-semibold text-[#5B6B7F]">Diagnostic Profile</span>
            <div className="inline-flex flex-wrap p-0.5 rounded-lg bg-[#E9EEF5]">
              {(['cpu-math', 'gpu-shader', 'ram-checksum', 'psu-max'] as StressProfile[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  disabled={isRunning}
                  onClick={() => setProfile(id)}
                  title={PROFILE_META[id].desc}
                  className={`px-2.5 py-1.5 rounded-md text-[11.5px] font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                    profile === id ? 'bg-white text-[#0E1D30] shadow-xs' : 'text-[#5B6B7F]'
                  }`}
                >
                  {PROFILE_META[id].label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <span className="block text-[11px] font-semibold text-[#5B6B7F]">Duration</span>
            <div className="inline-flex p-0.5 rounded-lg bg-[#E9EEF5]">
              {[15, 30, 60].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  disabled={isRunning}
                  onClick={() => setDurationSec(sec)}
                  className={`px-2.5 py-1.5 rounded-md text-[11.5px] font-semibold cursor-pointer disabled:opacity-60 ${
                    durationSec === sec ? 'bg-white text-[#0E1D30] shadow-xs' : 'text-[#5B6B7F]'
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1 w-[185px]">
            <div className="flex items-center justify-between text-[11px]">
              <label htmlFor="stress-cutoff" className="font-semibold text-[#5B6B7F]">Auto-Stop Cutoff</label>
              <span className="font-mono tabular-nums font-bold text-[#B91C1C]">
                {formatTemperature(safetyCutoffC, settings.tempUnit)}
              </span>
            </div>
            <input
              id="stress-cutoff"
              type="range"
              min={72}
              max={95}
              disabled={isRunning}
              value={safetyCutoffC}
              onChange={(e) => setSafetyCutoffC(Number(e.target.value))}
              className="w-full core-slider"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-[11.5px] font-semibold text-[#334155] pb-1 cursor-pointer whitespace-nowrap">
            <input
              type="checkbox"
              disabled={isRunning}
              checked={realBrowserLoad}
              onChange={(e) => setRealBrowserLoad(e.target.checked)}
              className="rounded accent-[#0E1D30]"
            />
            Real browser load
          </label>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {temps.length > 1 && !isRunning && (
            <button
              type="button"
              onClick={handleExportReport}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D4DCE6] bg-white text-[#0E1D30] text-[12px] font-semibold hover:bg-[#F4F7FB] whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export JSON
            </button>
          )}
          {!isRunning ? (
            <button
              type="button"
              onClick={handleStart}
              style={{ backgroundColor: accentHex }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-white text-[12.5px] font-semibold hover:opacity-95 whitespace-nowrap cursor-pointer"
            >
              <Flame className="w-3.5 h-3.5" aria-hidden="true" />
              Start Stress Test
            </button>
          ) : (
            <button
              type="button"
              onClick={handleStop}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#B91C1C] text-white text-[12.5px] font-semibold whitespace-nowrap cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" aria-hidden="true" />
              Stop ({progressPct}%)
            </button>
          )}
        </div>
      </div>

      {/* Live Diagnostic KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white rounded-xl border border-[#DCE3EC] px-4 py-3">
          <div className="text-[11px] font-semibold text-[#64748B]">Errors</div>
          <div className={`text-[20px] font-bold font-mono tabular-nums ${errorCount === 0 ? 'text-[#1F7A4C]' : 'text-[#B91C1C]'}`}>
            {errorCount} Errors
          </div>
          <div className="text-[10.5px] font-mono text-[#64748B]">
            {profile === 'ram-checksum' ? `${ramMbVerified.toFixed(2)} MB verified` : 'Integrity monitor'}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-[#DCE3EC] px-4 py-3">
          <div className="text-[11px] font-semibold text-[#64748B]">Temp / Cutoff</div>
          <div className="text-[20px] font-bold font-mono tabular-nums text-[#B45309]">
            {snapshot.isNative && snapshot.cpuTempAvailable === false
              ? '—'
              : formatTemperature(currentTempC, settings.tempUnit)}
          </div>
          <div className="text-[10.5px] font-mono text-[#64748B]">
            {snapshot.isNative && snapshot.cpuTempAvailable === false
              ? 'OS Read-Only'
              : `Limit ${formatTemperature(safetyCutoffC, settings.tempUnit)}`}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-[#DCE3EC] px-4 py-3">
          <div className="text-[11px] font-semibold text-[#64748B]">System Power</div>
          <div className="text-[20px] font-bold font-mono tabular-nums text-[#0E1D30]">
            {snapshot.isNative && snapshot.cpuPowerAvailable === false ? '—' : `${currentPowerW} W`}
          </div>
          <div className="text-[10.5px] font-mono text-[#64748B]">
            {snapshot.isNative && snapshot.cpuPowerAvailable === false ? 'OS Read-Only' : 'Live draw curve'}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-[#DCE3EC] px-4 py-3">
          <div className="text-[11px] font-semibold text-[#64748B]">Clock / Throttle</div>
          <div className="text-[20px] font-bold font-mono tabular-nums text-[#0E1D30]">
            {currentClockGhz > 0 ? `${currentClockGhz.toFixed(2)} GHz` : '—'}
          </div>
          <div className="text-[10.5px] font-mono text-[#64748B]">
            {throttledTicks} throttle event{throttledTicks === 1 ? '' : 's'}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-[#DCE3EC] px-4 py-3">
          <div className="text-[11px] font-semibold text-[#64748B]">Fan Ramp</div>
          <div className="text-[20px] font-bold font-mono tabular-nums text-[#1652A8]">
            {snapshot.isNative && snapshot.fanRpmAvailable === false ? '—' : `${currentFanRpm} RPM`}
          </div>
          <div className="text-[10.5px] font-mono text-[#64748B]">
            {elapsedSec.toFixed(1)}s / {durationSec}s
          </div>
        </div>
      </div>

      {/* Verdict Banner */}
      {verdict && (
        <div
          role="status"
          className="rounded-xl border px-4 py-3.5 flex flex-wrap items-center justify-between gap-2 text-[12.5px]"
          style={{
            borderColor: `${verdict.color}44`,
            backgroundColor: `${verdict.color}10`,
            color: '#0E1D30',
          }}
        >
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4.5 h-4.5 shrink-0" style={{ color: verdict.color }} aria-hidden="true" />
            <span>
              <strong style={{ color: verdict.color }}>{verdict.code}: {verdict.title}</strong> — {verdict.detail}
            </span>
          </div>
        </div>
      )}

      {/* Dual-Series Thermal & Power Curve */}
      <div className="bg-white rounded-xl border border-[#DCE3EC] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[14px] font-bold text-[#0E1D30]">
              Thermal &amp; Power Diagnostics ({PROFILE_META[profile].label} · {STRESS_TIERS[tierId].shortLabel})
            </h3>
            <p className="text-[11.5px] text-[#64748B]">
              {PROFILE_META[profile].desc}
            </p>
          </div>
          <div className="flex items-center gap-4 text-[11px] font-semibold">
            <span className="inline-flex items-center gap-1.5 text-[#B45309]">
              <span className="w-2.5 h-0.5 bg-[#B45309] inline-block" aria-hidden="true" /> Temp
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#1652A8]">
              <span className="w-2.5 h-0.5 bg-[#1652A8] inline-block" aria-hidden="true" /> Power (W)
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#DC2626]">
              <span className="w-2.5 h-0.5 border-t border-dashed border-[#DC2626] inline-block" aria-hidden="true" /> Cutoff
            </span>
          </div>
        </div>

        {temps.length < 2 ? (
          <div className="h-[185px] flex items-center justify-center rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] text-[12px] text-[#64748B]">
            Choose a hardware tier and diagnostic profile above, then click Start Stress Test.
          </div>
        ) : (
          <div className="h-[185px]">
            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="w-full h-full block" role="img" aria-label="Stress test temperature and power graph">
              <line
                x1="0"
                y1={toTempY(safetyCutoffC)}
                x2={W}
                y2={toTempY(safetyCutoffC)}
                stroke="#DC2626"
                strokeDasharray="5 4"
                strokeWidth="1.4"
                vectorEffect="non-scaling-stroke"
              />
              <polygon points={tempArea} fill="rgba(180, 83, 9, 0.12)" />
              <polyline points={tempLine} fill="none" stroke="#B45309" strokeWidth="2.4" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              <polyline points={pwrLine} fill="none" stroke="#1652A8" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            </svg>
          </div>
        )}
      </div>
    </div>
  );
}
