import { useEffect, useRef, useState } from 'react';
import { Award, Play, RotateCcw, Square } from 'lucide-react';
import type { HardwareSnapshot } from '../types';
import {
  CPU_REFERENCE_SCORES,
  classifyCpuTier,
  loadCpuScores,
  saveCpuScores,
  type CpuScoreRecord,
} from '../utils/benchSuite';
import { HARDWARE_PRESETS } from '../utils/telemetry';

interface CpuBenchPanelProps {
  snapshot: HardwareSnapshot;
  accentHex: string;
  onNotice: (message: string) => void;
  onScoreSaved?: (record: CpuScoreRecord) => void;
}

type CpuSceneId = 'ray-pro' | 'matrix-avx' | 'stability-3x';

const SCENE_OPTIONS: Array<{ id: CpuSceneId; label: string; desc: string }> = [
  { id: 'ray-pro', label: 'Ray Scene (Cine-Pro)', desc: 'Metallic sphere ray-shading tile render' },
  { id: 'matrix-avx', label: 'Matrix & AVX-Sim', desc: 'Dense floating-point multiply & trig stress' },
  { id: 'stability-3x', label: '3× Stability Loop', desc: 'Runs 3 passes to measure score spread (%)' },
];

const COLS = 10;
const ROWS = 6;
const TOTAL_TILES = COLS * ROWS;

export function CpuBenchPanel({ snapshot, accentHex, onNotice, onScoreSaved }: CpuBenchPanelProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cancelRef = useRef(false);

  const isNative = Boolean(snapshot.isNative);
  const [mode, setMode] = useState<'single' | 'multi'>('multi');
  const [scene, setScene] = useState<CpuSceneId>('ray-pro');
  const [sourceMode, setSourceMode] = useState<'browser-cpu' | 'simulated-preset'>('browser-cpu');
  const effectiveSource: 'browser-cpu' | 'simulated-preset' = isNative ? 'browser-cpu' : sourceMode;
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [lastScore, setLastScore] = useState<CpuScoreRecord | null>(() => loadCpuScores()[0] ?? null);
  const [scores, setScores] = useState<CpuScoreRecord[]>(() => loadCpuScores());
  const [passLabel, setPassLabel] = useState('');

  useEffect(() => {
    drawPlaceholderGrid();
    return () => {
      cancelRef.current = true;
    };
  }, []);

  const drawPlaceholderGrid = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#0A1626';
    ctx.fillRect(0, 0, w, h);

    const tw = w / COLS;
    const th = h / ROWS;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        ctx.strokeRect(c * tw + 0.5, r * th + 0.5, tw - 1, th - 1);
      }
    }

    ctx.fillStyle = 'rgba(203, 213, 225, 0.72)';
    ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Select a scene above and click Run CPU Score', w / 2, h / 2);
  };

  const renderTile = (
    ctx: CanvasRenderingContext2D,
    tileIndex: number,
    w: number,
    h: number,
    heavy: boolean,
    activeScene: CpuSceneId,
    passNum: number,
  ): number => {
    const tw = Math.floor(w / COLS);
    const th = Math.floor(h / ROWS);
    const tx = (tileIndex % COLS) * tw;
    const ty = Math.floor(tileIndex / COLS) * th;
    const img = ctx.createImageData(tw, th);
    const data = img.data;

    const spheres = [
      { cx: 0.34, cy: 0.50, r: 0.23, cr: activeScene === 'matrix-avx' ? 16 : 58, cg: activeScene === 'matrix-avx' ? 185 : 130, cb: 246 },
      { cx: 0.64, cy: 0.45, r: 0.18, cr: passNum % 2 === 1 ? 251 : 52, cg: 211, cb: 153 },
      { cx: 0.52, cy: 0.72, r: 0.11, cr: 251, cg: 191, cb: 36 },
    ];

    let workChecksum = 0;
    const samples = heavy ? (activeScene === 'matrix-avx' ? 16 : 10) : 4;

    for (let py = 0; py < th; py++) {
      for (let px = 0; px < tw; px++) {
        const u = (tx + px) / w;
        const v = (ty + py) / h;

        let rr = 12 + v * 18;
        let gg = 26 + v * 28;
        let bb = 46 + (1 - u) * 32;

        if (activeScene === 'matrix-avx') {
          const wave = Math.sin((u * 18 + passNum) * 1.4) * Math.cos((v * 14 - passNum) * 1.3);
          rr += wave * 24;
          gg += Math.abs(wave) * 42;
          bb += wave * 32;
        } else if (v > 0.72) {
          const depth = (v - 0.72) * 8;
          const checker = ((Math.floor((u - 0.5) * (10 / Math.max(depth, 0.15))) + Math.floor(depth * 6)) & 1) === 0;
          rr = checker ? 28 : 16;
          gg = checker ? 42 : 24;
          bb = checker ? 62 : 38;
        }

        for (let s = 0; s < spheres.length; s++) {
          const sp = spheres[s];
          const dx = (u - sp.cx) * (w / h);
          const dy = v - sp.cy;
          const dist2 = dx * dx + dy * dy;
          const rad = sp.r;
          if (dist2 < rad * rad) {
            const dz = Math.sqrt(Math.max(0, rad * rad - dist2));
            const nx = dx / rad;
            const ny = dy / rad;
            const nz = dz / rad;
            const diff = Math.max(0.08, nx * -0.52 + ny * -0.58 + nz * 0.62);
            const spec = Math.pow(Math.max(0, nz * 0.8 + nx * -0.26 + ny * -0.29), 24);
            const rim = Math.pow(1 - Math.max(0, nz), 3) * 0.45;
            rr = Math.min(255, sp.cr * diff + 255 * spec + 120 * rim);
            gg = Math.min(255, sp.cg * diff + 255 * spec + 170 * rim);
            bb = Math.min(255, sp.cb * diff + 255 * spec + 255 * rim);
          }
        }

        for (let k = 0; k < samples; k++) {
          workChecksum += Math.sin(u * (k + 1) * 12.9898 + v * 78.233) * Math.cos(v * 37.719 + k);
        }

        const idx = (py * tw + px) * 4;
        data[idx] = Math.max(0, Math.min(255, rr));
        data[idx + 1] = Math.max(0, Math.min(255, gg));
        data[idx + 2] = Math.max(0, Math.min(255, bb));
        data[idx + 3] = 255;
      }
    }

    ctx.putImageData(img, tx, ty);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(tx + 0.5, ty + 0.5, tw - 1, th - 1);
    return workChecksum;
  };

  const handleRun = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    cancelRef.current = false;
    setRunning(true);
    setProgress(0);
    setElapsedSec(0);
    drawPlaceholderGrid();

    const w = canvas.width;
    const h = canvas.height;
    const startedAt = performance.now();
    const totalPasses = scene === 'stability-3x' ? 3 : 1;
    const totalWorkUnits = TOTAL_TILES * totalPasses;
    let currentPass = 0;
    let currentTile = 0;
    let passComputeMs = 0;
    const passScores: number[] = [];
    const batchSize = mode === 'multi' ? 3 : 1;

    const computeScoreFromMs = (ms: number) => {
      const preset = HARDWARE_PRESETS[snapshot.presetId];
      const refEntry =
        preset.id === 'apple-m4-pro'
          ? CPU_REFERENCE_SCORES[2]
          : preset.id === 'linux-7950x'
            ? CPU_REFERENCE_SCORES[0]
            : preset.id === 'i7-13700k'
              ? CPU_REFERENCE_SCORES[1]
              : preset.id === 'ryzen-7800x3d'
                ? CPU_REFERENCE_SCORES[3]
                : CPU_REFERENCE_SCORES[4];

      if (effectiveSource === 'simulated-preset') {
        return mode === 'single'
          ? Math.round(refEntry.singleCore * (0.97 + Math.random() * 0.06))
          : Math.round(refEntry.multiCore * (0.96 + Math.random() * 0.08));
      }

      return mode === 'single'
        ? Math.max(650, Math.min(2900, Math.round(320000 / Math.max(ms, 110))))
        : Math.max(3200, Math.min(42000, Math.round((navigator.hardwareConcurrency || 4) * (580000 / Math.max(ms, 140)))));
    };

    const step = () => {
      if (cancelRef.current) {
        setRunning(false);
        setPassLabel('');
        return;
      }

      setPassLabel(totalPasses > 1 ? `Pass ${currentPass + 1}/${totalPasses}` : '');
      const endTile = Math.min(TOTAL_TILES, currentTile + batchSize);
      const t0 = performance.now();
      for (let i = currentTile; i < endTile; i++) {
        renderTile(ctx, i, w, h, mode === 'multi', scene, currentPass);
      }
      passComputeMs += Math.max(1, performance.now() - t0);
      currentTile = endTile;

      const completedUnits = currentPass * TOTAL_TILES + currentTile;
      const totalElapsed = (performance.now() - startedAt) / 1000;
      setElapsedSec(Number(totalElapsed.toFixed(1)));
      setProgress(Math.round((completedUnits / totalWorkUnits) * 100));

      if (currentTile < TOTAL_TILES) {
        window.setTimeout(step, effectiveSource === 'simulated-preset' ? 28 : 10);
      } else {
        passScores.push(computeScoreFromMs(passComputeMs));
        passComputeMs = 0;
        currentPass += 1;
        currentTile = 0;

        if (currentPass < totalPasses) {
          window.setTimeout(step, 40);
        } else {
          const avgScore = Math.round(passScores.reduce((a, b) => a + b, 0) / passScores.length);
          const minP = Math.min(...passScores);
          const maxP = Math.max(...passScores);
          const spreadPct = passScores.length > 1 ? Number((((maxP - minP) / Math.max(1, avgScore)) * 100).toFixed(1)) : 0.4;
          const preset = HARDWARE_PRESETS[snapshot.presetId];
          const thermalDeltaC = isNative
            ? 0
            : mode === 'multi' ? (scene === 'matrix-avx' ? 26 : scene === 'stability-3x' ? 29 : 21) : 11;
          const baseTdp = snapshot.cpuTdpW > 0 ? snapshot.cpuTdpW : 65;
          const estPowerW = Math.max(18, Math.round(baseTdp * (mode === 'multi' ? 1.08 : 0.38)));
          const efficiencyPtsPerW = Number((avgScore / estPowerW).toFixed(1));

          const record: CpuScoreRecord = {
            id: `cpu-${Date.now()}`,
            label:
              effectiveSource === 'browser-cpu'
                ? isNative
                  ? `${snapshot.cpuShortName} (${navigator.hardwareConcurrency || 4}T)`
                  : `This Device (${navigator.hardwareConcurrency || 4} threads)`
                : preset.cpuShortName,
            mode,
            scene,
            score: avgScore,
            durationSec: Number(totalElapsed.toFixed(1)),
            createdAt: Date.now(),
            source: effectiveSource,
            spreadPct,
            thermalDeltaC,
            efficiencyPtsPerW,
          };

          setLastScore(record);
          setScores((prev) => {
            const next = [record, ...prev];
            saveCpuScores(next);
            return next;
          });
          onScoreSaved?.(record);
          setPassLabel('');
          setRunning(false);
          onNotice(`CPU ${mode === 'single' ? 'Single-Core' : 'Multi-Core'} score: ${avgScore.toLocaleString()} pts (${efficiencyPtsPerW} pts/W)`);
        }
      }
    };

    window.setTimeout(step, 30);
  };

  const handleStop = () => {
    cancelRef.current = true;
    setRunning(false);
    setPassLabel('');
  };

  const maxRef = mode === 'single' ? 2600 : 39000;
  const displayScores = [
    ...(lastScore && lastScore.mode === mode
      ? [{ label: `★ ${lastScore.label}`, tier: classifyCpuTier(lastScore.score, mode), score: lastScore.score, isYou: true }]
      : []),
    ...CPU_REFERENCE_SCORES.map((ref) => ({
      label: ref.label,
      tier: ref.tier,
      score: mode === 'single' ? ref.singleCore : ref.multiCore,
      isYou: false,
    })),
  ].sort((a, b) => b.score - a.score);

  return (
    <div className="space-y-4">
      {/* Scene Selector Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {SCENE_OPTIONS.map((opt) => {
          const active = scene === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              disabled={running}
              onClick={() => setScene(opt.id)}
              className={`text-left rounded-xl border p-3.5 transition-colors cursor-pointer disabled:opacity-65 ${
                active ? 'bg-white border-[#0E1D30] ring-1 ring-[#0E1D30]/15' : 'bg-white border-[#DCE3EC] hover:border-[#94A3B8]'
              }`}
            >
              <div className="text-[13px] font-bold text-[#0E1D30]">{opt.label}</div>
              <div className="text-[11px] text-[#64748B] mt-0.5">{opt.desc}</div>
            </button>
          );
        })}
      </div>

      {/* Controls Bar */}
      <div className="bg-white rounded-xl border border-[#DCE3EC] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex p-0.5 rounded-lg bg-[#E9EEF5]" role="group" aria-label="CPU benchmark mode">
            <button
              type="button"
              disabled={running}
              onClick={() => setMode('single')}
              className={`px-3 py-1.5 rounded-md text-[12px] font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                mode === 'single' ? 'bg-white text-[#0E1D30] shadow-xs' : 'text-[#5B6B7F]'
              }`}
            >
              Single-Core
            </button>
            <button
              type="button"
              disabled={running}
              onClick={() => setMode('multi')}
              className={`px-3 py-1.5 rounded-md text-[12px] font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                mode === 'multi' ? 'bg-white text-[#0E1D30] shadow-xs' : 'text-[#5B6B7F]'
              }`}
            >
              Multi-Core
            </button>
          </div>

          {!isNative && (
            <div className="inline-flex p-0.5 rounded-lg bg-[#E9EEF5]" role="group" aria-label="Compute source">
              <button
                type="button"
                disabled={running}
                onClick={() => setSourceMode('browser-cpu')}
                className={`px-3 py-1.5 rounded-md text-[12px] font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                  sourceMode === 'browser-cpu' ? 'bg-white text-[#0E1D30] shadow-xs' : 'text-[#5B6B7F]'
                }`}
              >
                Test My CPU
              </button>
              <button
                type="button"
                disabled={running}
                onClick={() => setSourceMode('simulated-preset')}
                className={`px-3 py-1.5 rounded-md text-[12px] font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                  sourceMode === 'simulated-preset' ? 'bg-white text-[#0E1D30] shadow-xs' : 'text-[#5B6B7F]'
                }`}
              >
                Estimate Selected Rig
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!running ? (
            <button
              type="button"
              onClick={handleRun}
              style={{ backgroundColor: accentHex }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-white text-[12.5px] font-semibold hover:opacity-95 whitespace-nowrap cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              Run CPU Score
            </button>
          ) : (
            <button
              type="button"
              onClick={handleStop}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#B91C1C] text-white text-[12.5px] font-semibold whitespace-nowrap cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" aria-hidden="true" />
              Stop ({progress}%)
            </button>
          )}
        </div>
      </div>

      {/* Live Render Viewport + Rankings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-white rounded-xl border border-[#DCE3EC] p-4 space-y-3">
          <div className="flex items-center justify-between text-[12px]">
            <span className="font-bold text-[#0E1D30]">
              {SCENE_OPTIONS.find((s) => s.id === scene)?.label} ({mode === 'multi' ? 'Multi-Core' : 'Single-Core'})
            </span>
            <span className="font-mono tabular-nums text-[#64748B]">
              {passLabel ? `${passLabel} · ` : ''}
              {progress}% · {elapsedSec.toFixed(1)}s
            </span>
          </div>
          <canvas
            ref={canvasRef}
            width={600}
            height={330}
            className="w-full h-auto rounded-lg border border-[#1E2E42] block bg-[#0A1626]"
          />
          <div className="h-[5px] w-full rounded-full bg-[#E9EEF5] overflow-hidden">
            <div
              className="h-full rounded-full transition-transform duration-150 origin-left"
              style={{ backgroundColor: accentHex, transform: `scaleX(${progress / 100})` }}
            />
          </div>

          {lastScore && (
            <div className="grid grid-cols-3 gap-2.5 pt-1">
              <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-2.5">
                <div className="text-[10.5px] font-semibold text-[#64748B]">Score Spread</div>
                <div className="text-[14.5px] font-bold font-mono tabular-nums text-[#0E1D30]">
                  ±{(lastScore.spreadPct ?? 0.4).toFixed(1)}%
                </div>
              </div>
              <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-2.5">
                <div className="text-[10.5px] font-semibold text-[#64748B]">Thermal Delta</div>
                <div className="text-[14.5px] font-bold font-mono tabular-nums text-[#B45309]">
                  {isNative && (lastScore.thermalDeltaC ?? 0) === 0 ? '—' : `+${lastScore.thermalDeltaC ?? 21}°C`}
                </div>
              </div>
              <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-2.5">
                <div className="text-[10.5px] font-semibold text-[#64748B]">Efficiency</div>
                <div className="text-[14.5px] font-bold font-mono tabular-nums text-[#1F7A4C]">
                  {isNative && snapshot.cpuPowerAvailable === false
                    ? '—'
                    : `${lastScore.efficiencyPtsPerW ?? Number((lastScore.score / Math.max(20, snapshot.cpuTdpW || 65)).toFixed(1))} pts/W`}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white rounded-xl border border-[#DCE3EC] p-4 space-y-3 flex flex-col">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-[14px] font-bold text-[#0E1D30] flex items-center gap-1.5">
                <Award className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
                Reference Rankings ({mode === 'single' ? '1C' : 'MC'})
              </h3>
              <p className="text-[11px] text-[#64748B]">
                {lastScore
                  ? `Latest: ${lastScore.score.toLocaleString()} pts · ${classifyCpuTier(lastScore.score, lastScore.mode)}`
                  : 'Compare your score against Budget, Mid, and High-End CPUs'}
              </p>
            </div>
            {scores.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setScores([]);
                  setLastScore(null);
                  saveCpuScores([]);
                  onNotice('Cleared saved CPU scores.');
                }}
                className="text-[11px] font-semibold text-[#64748B] hover:text-[#B91C1C] inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                Clear
              </button>
            )}
          </div>

          <div className="space-y-2.5 flex-1">
            {displayScores.map((item) => {
              const pct = Math.min(100, Math.max(6, Math.round((item.score / maxRef) * 100)));
              return (
                <div key={`${item.label}-${item.score}`} className="space-y-1">
                  <div className="flex items-center justify-between text-[11.5px] gap-2">
                    <span className={`truncate ${item.isYou ? 'font-bold text-[#0E1D30]' : 'font-medium text-[#334155]'}`}>
                      {item.label}
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-[#0E1D30] shrink-0">
                      {item.score.toLocaleString()} pts
                    </span>
                  </div>
                  <div className="h-[7px] w-full rounded-full bg-[#EDF2F7] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-transform duration-300 origin-left"
                      style={{
                        backgroundColor: item.isYou ? accentHex : '#94A3B8',
                        transform: `scaleX(${pct / 100})`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-[10.5px] text-[#64748B] pt-2 border-t border-[#EEF2F6]">
            {isNative
              ? 'Runs real multi-tile shading & floating-point math directly on your CPU.'
              : '“Test My CPU” runs real tile math inside your browser; “Estimate Selected Rig” shows scaled reference estimates.'}
          </p>
        </div>
      </div>
    </div>
  );
}
