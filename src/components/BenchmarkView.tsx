import { useEffect, useMemo, useRef, useState } from 'react';
import { Award, Box, Download, Flame, Gauge, Play, RotateCcw, ShieldCheck, Square, Trash2, Zap } from 'lucide-react';
import type { AppSettings, BenchmarkRun, HardwareSnapshot } from '../types';
import {
  calculateFpsMetrics,
  compareBenchmarkRuns,
  formatBenchmarkCsv,
  loadBenchmarkRuns,
  saveBenchmarkRuns,
} from '../utils/benchmark';
import {
  evaluateFramePacingVerdict,
  evaluatePcReviewerScore,
  loadCpuScores,
  loadGpuScores,
  type CpuScoreRecord,
  type GpuScoreRecord,
} from '../utils/benchSuite';
import { HARDWARE_PRESETS, formatTemperature } from '../utils/telemetry';
import { BrowserBenchPanel } from './BrowserBenchPanel';
import { CpuBenchPanel } from './CpuBenchPanel';
import { GpuBenchPanel } from './GpuBenchPanel';
import { StressTestPanel } from './StressTestPanel';

export type BenchSubTab = 'suite' | 'cpu' | 'gpu' | 'stress' | 'fps';

interface BenchmarkViewProps {
  snapshot: HardwareSnapshot;
  settings: AppSettings;
  onNotice: (message: string) => void;
  initialSubTab?: BenchSubTab;
  accentHex?: string;
}

const DURATION_OPTIONS = [5, 15, 30] as const;

export function BenchmarkView({
  snapshot,
  settings,
  onNotice,
  initialSubTab = 'suite',
  accentHex = '#1652A8',
}: BenchmarkViewProps) {
  const [subTab, setSubTab] = useState<BenchSubTab>(initialSubTab);
  const [runs, setRuns] = useState<BenchmarkRun[]>(() => loadBenchmarkRuns());
  const [durationSec, setDurationSec] = useState<5 | 15 | 30>(5);
  const [runName, setRunName] = useState('');
  const [latestCpuScore, setLatestCpuScore] = useState<CpuScoreRecord | null>(() => loadCpuScores()[0] ?? null);
  const [latestGpuScore, setLatestGpuScore] = useState<GpuScoreRecord | null>(() => loadGpuScores()[0] ?? null);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);
  const [isRunning, setIsRunning] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [liveFps, setLiveFps] = useState<number[]>([]);
  const [liveFrameTimes, setLiveFrameTimes] = useState<number[]>([]);
  const [baselineId, setBaselineId] = useState<string | null>(null);
  const [candidateId, setCandidateId] = useState<string | null>(null);

  const peaksRef = useRef<{ cpuTemp: number; gpuTemp: number | null; cpuPower: number; gpuPower: number | null }>({
    cpuTemp: 0,
    gpuTemp: null,
    cpuPower: 0,
    gpuPower: null,
  });
  const snapRef = useRef(snapshot);
  snapRef.current = snapshot;
  const onNoticeRef = useRef(onNotice);
  onNoticeRef.current = onNotice;
  const runNameRef = useRef(runName);
  runNameRef.current = runName;

  useEffect(() => {
    saveBenchmarkRuns(runs);
  }, [runs]);

  useEffect(() => {
    if (!isRunning) return;
    const startedAt = performance.now();
    const totalMs = durationSec * 1000;
    const isNativeRun = Boolean(snapRef.current.isNative);

    const finalizeRun = (finalFps: number[], finalFt: number[]) => {
      const s = snapRef.current;
      const metrics = calculateFpsMetrics(finalFps);
      const preset = HARDWARE_PRESETS[s.presetId];
      const machineShort = s.isNative ? s.cpuShortName : preset.cpuShortName;
      const machineLabel = s.isNative ? s.osLabel : preset.shortLabel;
      const cpuTempValid = !s.isNative || s.cpuTempAvailable !== false;
      const newRun: BenchmarkRun = {
        id: `run-${Date.now()}`,
        name: runNameRef.current.trim() || `${machineShort} · ${durationSec}s Run`,
        presetId: s.presetId,
        machineLabel,
        platform: s.platform,
        workload: settings.workload,
        durationSec,
        createdAt: Date.now(),
        ...metrics,
        peakCpuTempC: cpuTempValid ? peaksRef.current.cpuTemp : 0,
        peakGpuTempC: peaksRef.current.gpuTemp,
        peakCpuPowerW: peaksRef.current.cpuPower,
        peakGpuPowerW: peaksRef.current.gpuPower,
        throttled: cpuTempValid && peaksRef.current.cpuTemp >= s.tjMaxC - 5,
        fpsSamples: finalFps,
        frameTimesMs: finalFt,
      };
      setRuns((old) => {
        const updated = [newRun, ...old];
        setCandidateId(newRun.id);
        if (old.length > 0 && !baselineId) {
          setBaselineId(old[0].id);
        }
        return updated;
      });
      setRunName('');
      onNoticeRef.current(`Saved benchmark: ${metrics.avgFps} avg FPS (${metrics.low1Fps} 1% low).`);
    };

    if (isNativeRun) {
      let rafId = 0;
      let lastFrame = startedAt;
      let lastUiUpdate = startedAt;
      const collectedFps: number[] = [];
      const collectedFt: number[] = [];

      const frame = (now: number) => {
        const dt = Math.max(1, now - lastFrame);
        lastFrame = now;
        const elapsed = Math.min(totalMs, now - startedAt);
        const s = snapRef.current;
        const fpsSample = Math.min(480, Math.max(1, Math.round(1000 / dt)));
        collectedFps.push(fpsSample);
        collectedFt.push(Number(dt.toFixed(2)));

        const gpu = s.gpus.find((g) => g.isDiscrete) ?? s.gpus[0] ?? null;
        peaksRef.current = {
          cpuTemp: s.cpuTempAvailable !== false ? Math.max(peaksRef.current.cpuTemp, s.cpuPackageTempC) : 0,
          gpuTemp: gpu && s.gpuTempAvailable !== false ? Math.max(peaksRef.current.gpuTemp ?? 0, gpu.tempC) : null,
          cpuPower: s.cpuPowerAvailable !== false ? Math.max(peaksRef.current.cpuPower, s.cpuPowerW) : 0,
          gpuPower: gpu ? Math.max(peaksRef.current.gpuPower ?? 0, gpu.powerW) : null,
        };

        if (now - lastUiUpdate >= 120 || elapsed >= totalMs) {
          lastUiUpdate = now;
          setElapsedMs(elapsed);
          setLiveFps([...collectedFps]);
          setLiveFrameTimes([...collectedFt]);
        }

        if (elapsed >= totalMs) {
          setIsRunning(false);
          finalizeRun(collectedFps, collectedFt);
          return;
        }
        rafId = window.requestAnimationFrame(frame);
      };

      rafId = window.requestAnimationFrame(frame);
      return () => window.cancelAnimationFrame(rafId);
    }

    const intervalMs = 150;
    const collectedFps: number[] = [];
    const collectedFt: number[] = [];

    const timer = window.setInterval(() => {
      const elapsed = Math.min(totalMs, performance.now() - startedAt);
      const s = snapRef.current;
      const baseFps = s.fps ?? (s.platform === 'linux' ? 185 : s.platform === 'macos-arm' ? 112 : s.platform === 'macos-intel' ? 68 : 148);
      const jitter = Math.sin(elapsed / 180) * (baseFps * 0.08) + Math.cos(elapsed / 95) * (baseFps * 0.045);
      const spike = elapsed % 1650 < 170 ? -baseFps * 0.18 : 0;
      const sampleFps = Math.max(22, Math.round(baseFps + jitter + spike));
      const ft = Number((1000 / sampleFps).toFixed(2));
      collectedFps.push(sampleFps);
      collectedFt.push(ft);

      const gpu = s.gpus.find((g) => g.isDiscrete) ?? s.gpus[0] ?? null;
      peaksRef.current = {
        cpuTemp: Math.max(peaksRef.current.cpuTemp, s.cpuPackageTempC),
        gpuTemp: gpu ? Math.max(peaksRef.current.gpuTemp ?? 0, gpu.tempC) : null,
        cpuPower: Math.max(peaksRef.current.cpuPower, s.cpuPowerW),
        gpuPower: gpu ? Math.max(peaksRef.current.gpuPower ?? 0, gpu.powerW) : null,
      };

      setElapsedMs(elapsed);
      setLiveFps([...collectedFps]);
      setLiveFrameTimes([...collectedFt]);

      if (elapsed >= totalMs) {
        window.clearInterval(timer);
        setIsRunning(false);
        finalizeRun(collectedFps, collectedFt);
      }
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [isRunning, durationSec, settings.workload, baselineId]);

  const handleStart = () => {
    const gpu = snapshot.gpus.find((g) => g.isDiscrete) ?? snapshot.gpus[0] ?? null;
    peaksRef.current = {
      cpuTemp: snapshot.isNative && snapshot.cpuTempAvailable === false ? 0 : snapshot.cpuPackageTempC,
      gpuTemp: gpu && (!snapshot.isNative || snapshot.gpuTempAvailable !== false) ? gpu.tempC : null,
      cpuPower: snapshot.isNative && snapshot.cpuPowerAvailable === false ? 0 : snapshot.cpuPowerW,
      gpuPower: gpu ? gpu.powerW : null,
    };
    setLiveFps([]);
    setLiveFrameTimes([]);
    setElapsedMs(0);
    setIsRunning(true);
  };

  const handleStop = () => {
    setIsRunning(false);
    if (liveFps.length >= 3) {
      const metrics = calculateFpsMetrics(liveFps);
      const preset = HARDWARE_PRESETS[snapshot.presetId];
      const machineShort = snapshot.isNative ? snapshot.cpuShortName : preset.cpuShortName;
      const machineLabel = snapshot.isNative ? snapshot.osLabel : preset.shortLabel;
      const cpuTempValid = !snapshot.isNative || snapshot.cpuTempAvailable !== false;
      const partialRun: BenchmarkRun = {
        id: `run-${Date.now()}`,
        name: runName.trim() || `${machineShort} · Partial`,
        presetId: snapshot.presetId,
        machineLabel,
        platform: snapshot.platform,
        workload: settings.workload,
        durationSec: Math.max(1, Math.round(elapsedMs / 1000)),
        createdAt: Date.now(),
        ...metrics,
        peakCpuTempC: cpuTempValid ? peaksRef.current.cpuTemp : 0,
        peakGpuTempC: peaksRef.current.gpuTemp,
        peakCpuPowerW: peaksRef.current.cpuPower,
        peakGpuPowerW: peaksRef.current.gpuPower,
        throttled: cpuTempValid && peaksRef.current.cpuTemp >= snapshot.tjMaxC - 5,
        fpsSamples: liveFps,
        frameTimesMs: liveFrameTimes,
      };
      setRuns((old) => [partialRun, ...old]);
      setCandidateId(partialRun.id);
      onNotice(`Stopped early and saved ${partialRun.avgFps} avg FPS.`);
    }
  };

  const activeRun = useMemo(() => {
    if (isRunning && liveFps.length > 0) return null;
    return runs.find((r) => r.id === candidateId) ?? runs[0] ?? null;
  }, [isRunning, liveFps.length, runs, candidateId]);

  const liveMetrics = useMemo(() => calculateFpsMetrics(liveFps), [liveFps]);
  const displayMetrics = isRunning ? liveMetrics : activeRun ?? liveMetrics;
  const chartFrameTimes = isRunning ? liveFrameTimes : activeRun?.frameTimesMs ?? [];

  const baselineRun = runs.find((r) => r.id === baselineId) ?? (runs.length >= 2 ? runs[1] : null);
  const candidateRun = runs.find((r) => r.id === candidateId) ?? runs[0] ?? null;
  const delta = baselineRun && candidateRun && baselineRun.id !== candidateRun.id ? compareBenchmarkRuns(baselineRun, candidateRun) : null;

  const progressPct = isRunning ? Math.min(100, Math.round((elapsedMs / (durationSec * 1000)) * 100)) : 0;

  const W = 1000;
  const H = 170;
  const maxFt = Math.max(16.7, ...chartFrameTimes, 20);
  const ceilFt = Math.ceil(maxFt / 5) * 5;
  const toX = (i: number) => (chartFrameTimes.length <= 1 ? W : (i / (chartFrameTimes.length - 1)) * W);
  const toY = (ft: number) => 12 + (H - 24) - (Math.min(ft, ceilFt) / ceilFt) * (H - 24);
  const ftLine = chartFrameTimes.map((ft, i) => `${toX(i).toFixed(1)},${toY(ft).toFixed(1)}`).join(' ');
  const ftArea =
    chartFrameTimes.length > 0 ? `0,${H - 12} ${ftLine} ${toX(chartFrameTimes.length - 1).toFixed(1)},${H - 12}` : '';

  const exportRun = (run: BenchmarkRun, format: 'csv' | 'json') => {
    const content = format === 'csv' ? formatBenchmarkCsv(run) : JSON.stringify(run, null, 2);
    const blob = new Blob([content], { type: format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `corepulse-bench-${run.presetId}-${run.id}.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onNotice(`Exported benchmark run as ${format.toUpperCase()}.`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[18px] font-bold text-[#0E1D30]">
            {settings.uiMode === 'simple' ? 'Speed & Stability Tests' : 'Benchmark Lab & Stress Suite'}
          </h2>
          <p className="text-[12px] text-[#64748B] mt-0.5">
            {settings.uiMode === 'simple'
              ? 'Score your CPU speed like Cinebench, test cooling safely on any PC tier, or track game FPS.'
              : '6-stage in-browser suite with online Cinebench/Geekbench/3DMark rankings, CPU & 3D GPU tests, stress suite, and frame pacing.'}
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#1F7A4C]">
          <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{settings.safeMode ? 'Anti-Cheat Safe Capture Active' : 'Safe Mode Off'}</span>
        </div>
      </div>

      {/* Combined PC Reviewer Score Banner (when CPU or GPU score exists) */}
      {(() => {
        const combined = evaluatePcReviewerScore(latestCpuScore, latestGpuScore);
        if (!combined) return null;
        return (
          <div className="bg-white rounded-xl border border-[#DCE3EC] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                style={{ backgroundColor: accentHex }}
                className="w-10 h-10 rounded-lg text-white font-bold font-mono text-[16px] flex items-center justify-center shrink-0"
              >
                {combined.grade}
              </div>
              <div>
                <div className="text-[13px] font-bold text-[#0E1D30]">
                  Combined PC Reviewer Score: <span className="font-mono tabular-nums">{combined.combinedScore.toLocaleString()}</span> / 10,000
                </div>
                <div className="text-[11.5px] text-[#64748B]">
                  {combined.label} · {latestCpuScore ? `CPU ${latestCpuScore.score.toLocaleString()}` : 'Run CPU Score to complete'} ·{' '}
                  {latestGpuScore ? `GPU ${latestGpuScore.score.toLocaleString()}` : 'Run 3D GPU Bench to complete'}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Sub-Tab Switcher */}
      <div className="inline-flex flex-wrap p-1 rounded-xl bg-[#E9EEF5] gap-1" role="tablist" aria-label="Benchmark tools">
        {([
          { id: 'suite', label: 'Browser Suite', icon: Zap },
          { id: 'cpu', label: 'CPU Score', icon: Award },
          { id: 'gpu', label: '3D GPU', icon: Box },
          { id: 'stress', label: 'Stress Test', icon: Flame },
          { id: 'fps', label: 'Frame Pacing', icon: Gauge },
        ] as const).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(tab.id)}
              style={active ? { backgroundColor: accentHex } : undefined}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-[12.5px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                active ? 'text-white shadow-xs' : 'text-[#475569] hover:text-[#0E1D30]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {subTab === 'suite' && (
        <BrowserBenchPanel snapshot={snapshot} accentHex={accentHex} onNotice={onNotice} />
      )}

      {subTab === 'cpu' && (
        <CpuBenchPanel snapshot={snapshot} accentHex={accentHex} onNotice={onNotice} onScoreSaved={setLatestCpuScore} />
      )}

      {subTab === 'gpu' && (
        <GpuBenchPanel snapshot={snapshot} accentHex={accentHex} onNotice={onNotice} onScoreSaved={setLatestGpuScore} />
      )}

      {subTab === 'stress' && (
        <StressTestPanel snapshot={snapshot} settings={settings} accentHex={accentHex} onNotice={onNotice} />
      )}

      {subTab === 'fps' && (
        <div className="space-y-5">
      {/* Controls Bar */}
      <div className="bg-white rounded-xl border border-[#DCE3EC] p-4 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-3 flex-1 min-w-[260px]">
          <div className="flex-1 min-w-[180px] max-w-[300px] space-y-1">
            <label htmlFor="bench-run-name" className="block text-[11px] font-semibold text-[#5B6B7F]">
              Run Label
            </label>
            <input
              id="bench-run-name"
              type="text"
              value={runName}
              onChange={(e) => setRunName(e.target.value)}
              disabled={isRunning}
              placeholder="e.g. FH6 Stock vs Undervolt"
              className="w-full rounded-lg border border-[#D4DCE6] bg-[#F8FAFC] px-3 py-2 text-[12.5px] text-[#0E1D30] placeholder:text-[#94A3B8] outline-none focus:border-[#1652A8] disabled:opacity-60"
            />
          </div>

          <div className="space-y-1">
            <span className="block text-[11px] font-semibold text-[#5B6B7F]">Duration</span>
            <div className="inline-flex p-0.5 rounded-lg bg-[#E9EEF5]" role="group" aria-label="Benchmark duration">
              {DURATION_OPTIONS.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  disabled={isRunning}
                  onClick={() => setDurationSec(sec)}
                  className={`px-3 py-1.5 rounded-md text-[12px] font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                    durationSec === sec ? 'bg-white text-[#0E1D30] shadow-xs' : 'text-[#5B6B7F] hover:text-[#0E1D30]'
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!isRunning ? (
            <button
              type="button"
              onClick={handleStart}
              style={{ backgroundColor: accentHex }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-white text-[12.5px] font-semibold hover:opacity-95 transition-opacity whitespace-nowrap cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              Start Capture
            </button>
          ) : (
            <button
              type="button"
              onClick={handleStop}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#B91C1C] text-white text-[12.5px] font-semibold hover:bg-[#991B1B] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" aria-hidden="true" />
              Stop ({progressPct}%)
            </button>
          )}
        </div>
      </div>

      {/* Progress Strip while running */}
      {isRunning && (
        <div className="h-[5px] w-full rounded-full bg-[#DCE3EC] overflow-hidden">
          <div
            className="h-full rounded-full transition-transform duration-150 origin-left"
            style={{ backgroundColor: accentHex, transform: `scaleX(${progressPct / 100})` }}
          />
        </div>
      )}

      {/* 4-Column Benchmark KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-xl border border-[#DCE3EC] px-5 py-4">
          <div className="text-[11.5px] font-semibold text-[#5B6B7F]">Average FPS</div>
          <div className="mt-1 text-[28px] font-bold font-mono tabular-nums text-[#0E1D30]">
            {displayMetrics.avgFps > 0 ? displayMetrics.avgFps.toFixed(1) : '--'}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[#64748B]">
            Min {displayMetrics.minFps > 0 ? displayMetrics.minFps.toFixed(0) : '--'} · Max {displayMetrics.maxFps > 0 ? displayMetrics.maxFps.toFixed(0) : '--'}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#DCE3EC] px-5 py-4">
          <div className="text-[11.5px] font-semibold text-[#5B6B7F]">1% Low FPS</div>
          <div className="mt-1 text-[28px] font-bold font-mono tabular-nums" style={{ color: accentHex }}>
            {displayMetrics.low1Fps > 0 ? displayMetrics.low1Fps.toFixed(1) : '--'}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[#64748B]">
            0.1% Low {displayMetrics.low01Fps > 0 ? displayMetrics.low01Fps.toFixed(1) : '--'}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#DCE3EC] px-5 py-4">
          <div className="text-[11.5px] font-semibold text-[#5B6B7F]">Avg Frame Time</div>
          <div className="mt-1 text-[28px] font-bold font-mono tabular-nums text-[#0E1D30]">
            {displayMetrics.avgFrameTimeMs > 0 ? `${displayMetrics.avgFrameTimeMs.toFixed(1)}ms` : '--'}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[#64748B]">
            Spike max {displayMetrics.maxFrameTimeMs > 0 ? `${displayMetrics.maxFrameTimeMs.toFixed(1)}ms` : '--'}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#DCE3EC] px-5 py-4">
          <div className="text-[11.5px] font-semibold text-[#5B6B7F]">Peak Thermals</div>
          <div className="mt-1 text-[28px] font-bold font-mono tabular-nums text-[#B45309]">
            {activeRun || isRunning
              ? (isRunning ? peaksRef.current.cpuTemp : activeRun!.peakCpuTempC) > 0
                ? formatTemperature(isRunning ? peaksRef.current.cpuTemp : activeRun!.peakCpuTempC, settings.tempUnit)
                : '—'
              : '--'}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[#64748B]">
            {snapshot.isNative && snapshot.cpuTempAvailable === false
              ? 'OS Read-Only Sensor'
              : activeRun?.throttled
                ? 'Throttle detected'
                : 'No thermal throttle'}
          </div>
        </div>
      </div>

      {/* Reviewer 1% Low Ratio Verdict */}
      {displayMetrics.avgFps > 0 && (() => {
        const pace = evaluateFramePacingVerdict(displayMetrics.avgFps, displayMetrics.low1Fps);
        return (
          <div className="bg-white rounded-xl border border-[#DCE3EC] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <span className="font-semibold text-[#0E1D30]">
              Reviewer Verdict: <strong style={{ color: pace.color }}>{pace.verdict}</strong>
            </span>
            <span className="font-mono tabular-nums text-[#5B6B7F]">
              1% Low Ratio: <strong className="text-[#0E1D30]">{pace.ratioPct}%</strong> of Avg FPS
            </span>
          </div>
        );
      })()}

      {/* Frame Time Graph */}
      <div className="bg-white rounded-xl border border-[#DCE3EC] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[14px] font-bold text-[#0E1D30]">Frame Time Graph (ms)</h3>
            <p className="text-[11.5px] text-[#64748B]">
              Lower and flatter is smoother. Spikes show micro-stutter · 16.7ms = 60 FPS, 8.3ms = 120 FPS.
            </p>
          </div>
          {activeRun && !isRunning && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => exportRun(activeRun, 'csv')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D4DCE6] bg-white text-[11.5px] font-semibold text-[#0E1D30] hover:bg-[#F4F7FB] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                CSV
              </button>
              <button
                type="button"
                onClick={() => exportRun(activeRun, 'json')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D4DCE6] bg-white text-[11.5px] font-semibold text-[#0E1D30] hover:bg-[#F4F7FB] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                JSON
              </button>
            </div>
          )}
        </div>

        {chartFrameTimes.length === 0 ? (
          <div className="h-[170px] flex flex-col items-center justify-center rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] text-center px-4">
            <p className="text-[13px] font-semibold text-[#334155]">No benchmark capture yet</p>
            <p className="text-[11.5px] text-[#64748B] mt-1">
              Click Start Capture above to record FPS, 1% lows, and frame-time spikes on the active machine profile.
            </p>
          </div>
        ) : (
          <div className="flex items-stretch gap-2.5">
            <div className="w-12 shrink-0 flex flex-col justify-between py-2 text-right font-mono text-[10px] text-[#7B8A9C] tabular-nums">
              <span>{ceilFt}ms</span>
              <span>{(ceilFt / 2).toFixed(0)}ms</span>
              <span>0ms</span>
            </div>
            <div className="flex-1 min-w-0 h-[170px]">
              <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="w-full h-full block" role="img" aria-label="Frame time chart">
                <line x1="0" y1={toY(16.7)} x2={W} y2={toY(16.7)} stroke="#D97706" strokeDasharray="5 4" strokeWidth="1.2" opacity="0.55" vectorEffect="non-scaling-stroke" />
                <line x1="0" y1={toY(8.3)} x2={W} y2={toY(8.3)} stroke="#1F7A4C" strokeDasharray="4 4" strokeWidth="1.2" opacity="0.45" vectorEffect="non-scaling-stroke" />
                <polygon points={ftArea} fill={accentHex} fillOpacity="0.12" />
                <polyline points={ftLine} fill="none" stroke={accentHex} strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              </svg>
            </div>
          </div>
        )}
      </div>

      {/* Comparison Summary when 2+ runs exist */}
      {delta && baselineRun && candidateRun && (
        <div className="bg-white rounded-xl border border-[#DCE3EC] p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="text-[12.5px]">
            <span className="font-bold text-[#0E1D30]">Comparison:</span>{' '}
            <span className="text-[#5B6B7F]">{candidateRun.name}</span> vs{' '}
            <span className="text-[#5B6B7F]">{baselineRun.name}</span>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-[12px] font-mono tabular-nums font-semibold">
            <span className={delta.avgFpsDiff >= 0 ? 'text-[#1F7A4C]' : 'text-[#B91C1C]'}>
              Avg {delta.avgFpsDiff >= 0 ? '+' : ''}
              {delta.avgFpsDiff} FPS ({delta.avgFpsPct >= 0 ? '+' : ''}
              {delta.avgFpsPct}%)
            </span>
            <span className={delta.low1FpsDiff >= 0 ? 'text-[#1F7A4C]' : 'text-[#B91C1C]'}>
              1% Low {delta.low1FpsDiff >= 0 ? '+' : ''}
              {delta.low1FpsDiff}
            </span>
            <span className={delta.cpuTempDiffC <= 0 ? 'text-[#1F7A4C]' : 'text-[#B45309]'}>
              CPU Peak {delta.cpuTempDiffC >= 0 ? '+' : ''}
              {delta.cpuTempDiffC}°C
            </span>
          </div>
        </div>
      )}

      {/* Saved Runs Table */}
      <div className="bg-white rounded-xl border border-[#DCE3EC] overflow-x-auto">
        <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between gap-2">
          <h3 className="text-[13px] font-bold text-[#0E1D30]">Saved Runs ({runs.length})</h3>
          {runs.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setRuns([]);
                setBaselineId(null);
                setCandidateId(null);
                onNotice('Cleared benchmark history.');
              }}
              className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#64748B] hover:text-[#B91C1C] cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              Clear all
            </button>
          )}
        </div>

        {runs.length === 0 ? (
          <div className="py-8 text-center text-[12px] text-[#64748B]">
            Completed runs are saved here automatically so you can compare before and after tweaks.
          </div>
        ) : (
          <table className="w-full text-left border-collapse min-w-[660px]">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-semibold text-[#5B6B7F]">
                <th className="py-2.5 px-4">Run</th>
                <th className="py-2.5 px-3">Machine</th>
                <th className="py-2.5 px-3 text-right">Avg FPS</th>
                <th className="py-2.5 px-3 text-right">1% Low</th>
                <th className="py-2.5 px-3 text-right">Frame Time</th>
                <th className="py-2.5 px-3 text-right">CPU Peak</th>
                <th className="py-2.5 px-4 text-right">Compare / Delete</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F6] text-[12px]">
              {runs.map((run) => {
                const isBase = baselineRun?.id === run.id;
                const isCand = candidateRun?.id === run.id;
                return (
                  <tr key={run.id} className={isCand ? 'bg-[#F0F6FE]' : 'hover:bg-[#F8FAFC]'}>
                    <td className="py-2.5 px-4 font-semibold text-[#0E1D30]">{run.name}</td>
                    <td className="py-2.5 px-3 text-[#64748B]">{run.machineLabel}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-[#0E1D30]">{run.avgFps.toFixed(1)}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums" style={{ color: accentHex }}>{run.low1Fps.toFixed(1)}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#64748B]">{run.avgFrameTimeMs.toFixed(1)}ms</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#B45309]">
                      {run.peakCpuTempC > 0 ? formatTemperature(run.peakCpuTempC, settings.tempUnit) : '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setBaselineId(run.id)}
                          className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                            isBase ? 'bg-[#0E1D30] text-white' : 'bg-[#EEF2F6] text-[#475569] hover:text-[#0E1D30]'
                          }`}
                        >
                          Base
                        </button>
                        <button
                          type="button"
                          onClick={() => setCandidateId(run.id)}
                          style={isCand ? { backgroundColor: accentHex } : undefined}
                          className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                            isCand ? 'text-white' : 'bg-[#EEF2F6] text-[#475569] hover:text-[#0E1D30]'
                          }`}
                        >
                          View
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${run.name}`}
                          onClick={() => setRuns((old) => old.filter((r) => r.id !== run.id))}
                          className="p-1 text-[#94A3B8] hover:text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
        </div>
      )}
    </div>
  );
}
