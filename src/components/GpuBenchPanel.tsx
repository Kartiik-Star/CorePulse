import { useEffect, useRef, useState } from 'react';
import { Award, Monitor, Play, RotateCcw, Square } from 'lucide-react';
import type { HardwareSnapshot } from '../types';
import {
  GPU_REFERENCE_SCORES,
  classifyGpuTier,
  loadGpuScores,
  saveGpuScores,
  type GpuResolutionId,
  type GpuScoreRecord,
} from '../utils/benchSuite';
import { HARDWARE_PRESETS } from '../utils/telemetry';

interface GpuBenchPanelProps {
  snapshot: HardwareSnapshot;
  accentHex: string;
  onNotice: (message: string) => void;
  onScoreSaved?: (record: GpuScoreRecord) => void;
}

const RES_CONFIG: Record<GpuResolutionId, { label: string; w: number; h: number; rings: number; segs: number; particles: number }> = {
  '720p': { label: '720p', w: 560, h: 315, rings: 22, segs: 36, particles: 70 },
  '1080p': { label: '1080p', w: 640, h: 360, rings: 30, segs: 46, particles: 120 },
  '1440p': { label: '1440p', w: 720, h: 405, rings: 38, segs: 56, particles: 180 },
  '4k': { label: '4K', w: 800, h: 450, rings: 46, segs: 68, particles: 260 },
};

const DURATION_SEC = 8;

export function GpuBenchPanel({ snapshot, accentHex, onNotice, onScoreSaved }: GpuBenchPanelProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number | null>(null);

  const isNative = Boolean(snapshot.isNative);
  const [resolution, setResolution] = useState<GpuResolutionId>('1080p');
  const [sourceMode, setSourceMode] = useState<'browser-3d' | 'simulated-preset'>('browser-3d');
  const effectiveSource: 'browser-3d' | 'simulated-preset' = isNative ? 'browser-3d' : sourceMode;
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [liveFps, setLiveFps] = useState(0);
  const [lastScore, setLastScore] = useState<GpuScoreRecord | null>(() => loadGpuScores()[0] ?? null);
  const [scores, setScores] = useState<GpuScoreRecord[]>(() => loadGpuScores());

  const drawScene = (ctx: CanvasRenderingContext2D, w: number, h: number, angle: number, res: GpuResolutionId) => {
    const cfg = RES_CONFIG[res];
    const cx = w / 2;
    const cy = h / 2;

    // Deep studio lighting backdrop
    const bg = ctx.createRadialGradient(cx * 1.15, cy * 0.72, 12, cx, cy, Math.max(w, h) * 0.72);
    bg.addColorStop(0, '#1C3F70');
    bg.addColorStop(0.45, '#0D1E34');
    bg.addColorStop(1, '#050B14');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Perspective grid floor
    ctx.strokeStyle = 'rgba(96, 165, 250, 0.16)';
    ctx.lineWidth = 1;
    const horizonY = cy + h * 0.14;
    for (let i = -8; i <= 8; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * 18, horizonY);
      ctx.lineTo(cx + i * 95, h);
      ctx.stroke();
    }
    for (let r = 0; r < 8; r++) {
      const t = ((r / 8) + ((angle * 0.18) % (1 / 8)));
      const y = horizonY + Math.pow(t, 1.8) * (h - horizonY);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // 3D lit particles
    for (let p = 0; p < cfg.particles; p++) {
      const a = p * 2.39996 + angle * 0.35;
      const rad = 0.8 + (p % 13) * 0.14;
      const px = Math.cos(a) * rad;
      const py = Math.sin(p * 1.17 + angle * 0.7) * 0.75;
      const pz = Math.sin(a) * rad + 3.2;
      const s = (Math.min(w, h) * 0.72) / Math.max(0.8, pz);
      const sx = cx + px * s;
      const sy = cy + py * s;
      const alpha = Math.max(0.12, Math.min(0.85, 1.15 - pz / 5.2));
      ctx.fillStyle = p % 3 === 0 ? `rgba(52, 211, 153, ${alpha})` : `rgba(147, 197, 253, ${alpha})`;
      const sz = Math.max(1, 2.8 - pz * 0.4);
      ctx.fillRect(sx, sy, sz, sz);
    }

    // Procedural 3D shaded torus knot facets
    const faces: Array<{ z: number; x: number; y: number; r: number; lum: number; hue: number }> = [];
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const cosB = Math.cos(angle * 0.63);
    const sinB = Math.sin(angle * 0.63);

    for (let i = 0; i < cfg.rings * 2; i++) {
      const u = (i / (cfg.rings * 2)) * Math.PI * 2;
      const cu = Math.cos(u);
      const su = Math.sin(u);
      const knotR = 1.0 + 0.36 * Math.cos(3 * u);
      const kx = knotR * Math.cos(2 * u);
      const ky = knotR * Math.sin(2 * u);
      const kz = 0.42 * Math.sin(3 * u);

      for (let j = 0; j < cfg.segs; j += 3) {
        const v = (j / cfg.segs) * Math.PI * 2;
        const tube = 0.27;
        const ox = kx + tube * Math.cos(v) * cu;
        const oy = ky + tube * Math.cos(v) * su;
        const oz = kz + tube * Math.sin(v);

        // Rotate Y then X
        const rx = ox * cosA + oz * sinA;
        const rz1 = -ox * sinA + oz * cosA;
        const ry = oy * cosB - rz1 * sinB;
        const rz = oy * sinB + rz1 * cosB + 3.9;

        const scale = (Math.min(w, h) * 0.92) / Math.max(1.2, rz);
        const nx = Math.cos(v) * cu;
        const ny = Math.cos(v) * su;
        const nz = Math.sin(v);
        const diff = Math.max(0.12, nx * -0.45 + ny * -0.5 + nz * 0.72);
        const spec = Math.pow(diff, 8) * 0.42;
        const lum = Math.max(0.16, Math.min(1, 0.22 + diff * 0.62 + spec));
        faces.push({
          z: rz,
          x: cx + rx * scale,
          y: cy + ry * scale,
          r: Math.max(2.6, 7.6 * (3.1 / rz)),
          lum,
          hue: 202 + Math.sin(u * 2 + angle) * 34,
        });
      }
    }

    faces.sort((a, b) => b.z - a.z);
    for (let i = 0; i < faces.length; i++) {
      const f = faces[i];
      const light = Math.round(22 + f.lum * 62);
      ctx.fillStyle = `hsl(${f.hue}, 84%, ${light}%)`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Center telemetry watermark
    ctx.fillStyle = 'rgba(226, 232, 240, 0.62)';
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`COREPULSE 3D · ${RES_CONFIG[res].label} · ${faces.length} SHADED NODES`, 14, h - 14);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawScene(ctx, canvas.width, canvas.height, 0.55, resolution);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [resolution]);

  const handleStop = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setRunning(false);
  };

  const handleRun = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    setRunning(true);
    setProgress(0);
    setLiveFps(0);

    const startTime = performance.now();
    let lastFrame = startTime;
    const frameTimes: number[] = [];
    let angle = 0.55;

    const tick = (now: number) => {
      const dt = Math.max(1, now - lastFrame);
      lastFrame = now;
      frameTimes.push(dt);
      const instantFps = Math.min(240, Math.round(1000 / dt));
      if (frameTimes.length % 4 === 0) {
        setLiveFps(instantFps);
      }

      angle += dt * 0.00145;
      drawScene(ctx, canvas.width, canvas.height, angle, resolution);

      const elapsedSec = (now - startTime) / 1000;
      const pct = Math.min(100, Math.round((elapsedSec / DURATION_SEC) * 100));
      setProgress(pct);

      if (elapsedSec < DURATION_SEC) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
        setRunning(false);

        const validDt = frameTimes.slice(2);
        const fpsList = validDt.map((ms) => 1000 / Math.max(1, ms));
        const sortedFps = [...fpsList].sort((a, b) => a - b);
        const avgRealFps = fpsList.reduce((a, b) => a + b, 0) / Math.max(1, fpsList.length);
        const idx1 = Math.max(0, Math.floor(sortedFps.length * 0.01));
        const idx01 = Math.max(0, Math.floor(sortedFps.length * 0.001));
        const low1Real = sortedFps[idx1] ?? avgRealFps * 0.72;
        const low01Real = sortedFps[idx01] ?? avgRealFps * 0.58;
        const consistencyReal = Math.min(100, Math.max(18, Math.round((low1Real / Math.max(1, avgRealFps)) * 100)));

        const resMultiplier = resolution === '720p' ? 0.85 : resolution === '1080p' ? 1.0 : resolution === '1440p' ? 1.35 : 1.85;
        const rawScore = Math.max(1600, Math.min(31000, Math.round(avgRealFps * 145 * resMultiplier)));

        const preset = HARDWARE_PRESETS[snapshot.presetId];
        const gpuRef =
          preset.id === 'linux-7950x'
            ? GPU_REFERENCE_SCORES[0]
            : preset.id === 'ryzen-7800x3d'
              ? GPU_REFERENCE_SCORES[1]
              : preset.id === 'i7-13700k'
                ? GPU_REFERENCE_SCORES[2]
                : preset.id === 'apple-m4-pro'
                  ? GPU_REFERENCE_SCORES[3]
                  : preset.id === 'mac-intel-i9'
                    ? GPU_REFERENCE_SCORES[4]
                    : GPU_REFERENCE_SCORES[5];

        const simScale = resolution === '720p' ? 1.45 : resolution === '1080p' ? 1.18 : resolution === '1440p' ? 1.0 : 0.64;
        const simAvgFps = Math.round(gpuRef.avgFps1440p * simScale * (0.97 + Math.random() * 0.05));
        const simScore = Math.round(gpuRef.score * (resolution === '4k' ? 0.94 : 1.0) * (0.97 + Math.random() * 0.06));
        const primaryGpu = snapshot.gpus.find((g) => g.isDiscrete) ?? snapshot.gpus[0];

        const record: GpuScoreRecord =
          effectiveSource === 'simulated-preset'
            ? {
                id: `gpu-${Date.now()}`,
                label: primaryGpu ? `${primaryGpu.name} (Est.)` : gpuRef.label,
                resolution,
                score: simScore,
                avgFps: simAvgFps,
                low1Fps: Math.round(simAvgFps * 0.78),
                low01Fps: Math.round(simAvgFps * 0.62),
                consistencyPct: 78,
                durationSec: DURATION_SEC,
                createdAt: Date.now(),
                source: 'simulated-preset',
              }
            : {
                id: `gpu-${Date.now()}`,
                label: isNative && primaryGpu ? `${primaryGpu.name} (${resolution})` : `This Browser GPU (${resolution})`,
                resolution,
                score: rawScore,
                avgFps: Number(avgRealFps.toFixed(1)),
                low1Fps: Number(low1Real.toFixed(1)),
                low01Fps: Number(low01Real.toFixed(1)),
                consistencyPct: consistencyReal,
                durationSec: DURATION_SEC,
                createdAt: Date.now(),
                source: 'browser-3d',
              };

        setLastScore(record);
        setScores((prev) => {
          const next = [record, ...prev];
          saveGpuScores(next);
          return next;
        });
        onScoreSaved?.(record);
        onNotice(`3D GPU Score (${resolution}): ${record.score.toLocaleString()} pts · ${record.avgFps} FPS`);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  const maxRef = 30000;
  const displayScores = [
    ...(lastScore
      ? [{ label: `★ ${lastScore.label}`, tier: classifyGpuTier(lastScore.score), score: lastScore.score, isYou: true }]
      : []),
    ...GPU_REFERENCE_SCORES.map((ref) => ({
      label: ref.label,
      tier: ref.tier,
      score: ref.score,
      isYou: false,
    })),
  ].sort((a, b) => b.score - a.score);

  const cfg = RES_CONFIG[resolution];

  return (
    <div className="space-y-4">
      {/* Controls Bar */}
      <div className="bg-white rounded-xl border border-[#DCE3EC] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex p-0.5 rounded-lg bg-[#E9EEF5]" role="group" aria-label="3D render resolution scale">
            {(['720p', '1080p', '1440p', '4k'] as GpuResolutionId[]).map((res) => (
              <button
                key={res}
                type="button"
                disabled={running}
                onClick={() => setResolution(res)}
                className={`px-3 py-1.5 rounded-md text-[12px] font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                  resolution === res ? 'bg-white text-[#0E1D30] shadow-xs' : 'text-[#5B6B7F]'
                }`}
              >
                {RES_CONFIG[res].label}
              </button>
            ))}
          </div>

          {!isNative && (
            <div className="inline-flex p-0.5 rounded-lg bg-[#E9EEF5]" role="group" aria-label="GPU benchmark mode">
              <button
                type="button"
                disabled={running}
                onClick={() => setSourceMode('browser-3d')}
                className={`px-3 py-1.5 rounded-md text-[12px] font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                  sourceMode === 'browser-3d' ? 'bg-white text-[#0E1D30] shadow-xs' : 'text-[#5B6B7F]'
                }`}
              >
                Test My GPU
              </button>
              <button
                type="button"
                disabled={running}
                onClick={() => setSourceMode('simulated-preset')}
                className={`px-3 py-1.5 rounded-md text-[12px] font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                  sourceMode === 'simulated-preset' ? 'bg-white text-[#0E1D30] shadow-xs' : 'text-[#5B6B7F]'
                }`}
              >
                Estimate Selected GPU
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
              Run 3D GPU Bench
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

      {/* Live 3D Scene + Reference Rankings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-white rounded-xl border border-[#DCE3EC] p-4 space-y-3">
          <div className="flex items-center justify-between text-[12px]">
            <span className="font-bold text-[#0E1D30] flex items-center gap-1.5">
              <Monitor className="w-3.5 h-3.5 text-[#1652A8]" aria-hidden="true" />
              3D Geometry &amp; Shader Test ({cfg.label})
            </span>
            <span className="font-mono tabular-nums text-[#64748B]">
              {running ? `${liveFps} FPS · ${progress}%` : lastScore ? `${lastScore.avgFps} avg FPS · ${lastScore.score.toLocaleString()} pts` : 'Ready'}
            </span>
          </div>

          <canvas
            ref={canvasRef}
            width={cfg.w}
            height={cfg.h}
            className="w-full h-auto rounded-lg border border-[#1E2E42] block bg-[#050B14]"
          />

          <div className="h-[5px] w-full rounded-full bg-[#E9EEF5] overflow-hidden">
            <div
              className="h-full rounded-full transition-transform duration-150 origin-left"
              style={{ backgroundColor: accentHex, transform: `scaleX(${progress / 100})` }}
            />
          </div>

          {lastScore && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
              <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-2.5">
                <div className="text-[10.5px] font-semibold text-[#64748B]">GPU Score</div>
                <div className="text-[15px] font-bold font-mono tabular-nums text-[#0E1D30]">{lastScore.score.toLocaleString()}</div>
              </div>
              <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-2.5">
                <div className="text-[10.5px] font-semibold text-[#64748B]">1% Low</div>
                <div className="text-[15px] font-bold font-mono tabular-nums" style={{ color: accentHex }}>{lastScore.low1Fps} FPS</div>
              </div>
              <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-2.5">
                <div className="text-[10.5px] font-semibold text-[#64748B]">0.1% Low</div>
                <div className="text-[15px] font-bold font-mono tabular-nums text-[#B45309]">{lastScore.low01Fps} FPS</div>
              </div>
              <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-2.5">
                <div className="text-[10.5px] font-semibold text-[#64748B]">Consistency</div>
                <div className="text-[15px] font-bold font-mono tabular-nums text-[#1F7A4C]">{lastScore.consistencyPct}%</div>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white rounded-xl border border-[#DCE3EC] p-4 space-y-3 flex flex-col">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-[14px] font-bold text-[#0E1D30] flex items-center gap-1.5">
                <Award className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
                3D GPU Rankings
              </h3>
              <p className="text-[11px] text-[#64748B]">
                {lastScore
                  ? `${classifyGpuTier(lastScore.score)} · ${lastScore.source === 'browser-3d' ? 'Real browser 3D pass' : 'Scaled rig estimate'}`
                  : 'Compare against RTX 4090, RX 7900 XTX, M4 Pro & iGPUs'}
              </p>
            </div>
            {scores.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setScores([]);
                  setLastScore(null);
                  saveGpuScores([]);
                  onNotice('Cleared saved 3D GPU scores.');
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
              ? 'Renders real 3D perspective geometry & shaded particles directly on your GPU.'
              : '“Test My GPU” renders real 3D perspective geometry & particles in your browser; “Estimate Selected GPU” shows reference estimates for the chosen hardware rig.'}
          </p>
        </div>
      </div>
    </div>
  );
}
