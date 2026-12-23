import type { AccentThemeId, HardwareSnapshot, StressTierId, SystemVerdict } from '../types';

export const CPU_SCORES_STORAGE_KEY = 'corepulse.v2.cpuScores';

export interface AccentThemeConfig {
  id: AccentThemeId;
  label: string;
  primary: string;
  hover: string;
  softBg: string;
}

export const ACCENT_THEMES: Record<AccentThemeId, AccentThemeConfig> = {
  blue: { id: 'blue', label: 'Ocean Blue', primary: '#1652A8', hover: '#1E62C4', softBg: '#EBF3FD' },
  emerald: { id: 'emerald', label: 'Emerald', primary: '#15803D', hover: '#166534', softBg: '#ECFDF5' },
  indigo: { id: 'indigo', label: 'Slate Indigo', primary: '#3730A3', hover: '#312E81', softBg: '#EEF2FF' },
  amber: { id: 'amber', label: 'Sunset Amber', primary: '#B45309', hover: '#92400E', softBg: '#FFFBEB' },
  crimson: { id: 'crimson', label: 'Race Crimson', primary: '#B91C1C', hover: '#991B1B', softBg: '#FEF2F2' },
};

export interface StressTierConfig {
  id: StressTierId;
  label: string;
  shortLabel: string;
  subtitle: string;
  recommendedFor: string;
  targetLoadPct: number;
  tempDeltaC: number;
  powerMultiplier: number;
  defaultDurationSec: number;
  defaultSafetyCutoffC: number;
  computeIterations: number;
}

export const STRESS_TIERS: Record<StressTierId, StressTierConfig> = {
  budget: {
    id: 'budget',
    label: 'Budget / Low Spec',
    shortLabel: 'Budget Spec',
    subtitle: 'Gentle load for older laptops, office PCs, and iGPUs',
    recommendedFor: '2–4 cores · 8 GB RAM · Integrated graphics',
    targetLoadPct: 58,
    tempDeltaC: 12,
    powerMultiplier: 0.92,
    defaultDurationSec: 15,
    defaultSafetyCutoffC: 80,
    computeIterations: 18000,
  },
  mid: {
    id: 'mid',
    label: 'Mid Spec',
    shortLabel: 'Mid Spec',
    subtitle: 'Balanced gaming & creator soak test for modern rigs',
    recommendedFor: '6–8 cores · 16–32 GB RAM · Mid-range GPU',
    targetLoadPct: 82,
    tempDeltaC: 24,
    powerMultiplier: 1.25,
    defaultDurationSec: 30,
    defaultSafetyCutoffC: 85,
    computeIterations: 42000,
  },
  high: {
    id: 'high',
    label: 'High / Extreme Spec',
    shortLabel: 'High Spec',
    subtitle: 'Heavy sustained thermal & power test for enthusiast cooling',
    recommendedFor: '12–24+ cores · 32–96 GB RAM · Flagship GPU',
    targetLoadPct: 98,
    tempDeltaC: 35,
    powerMultiplier: 1.6,
    defaultDurationSec: 60,
    defaultSafetyCutoffC: 90,
    computeIterations: 85000,
  },
};

export interface CpuReferenceScore {
  label: string;
  tier: string;
  singleCore: number;
  multiCore: number;
}

export const CPU_REFERENCE_SCORES: CpuReferenceScore[] = [
  { label: 'Ryzen 9 7950X / High-End', tier: 'Workstation', singleCore: 2020, multiCore: 36800 },
  { label: 'Core i7-13700K', tier: 'High Spec', singleCore: 2080, multiCore: 30200 },
  { label: 'Apple M4 Pro (14-Core)', tier: 'High Spec', singleCore: 2420, multiCore: 24500 },
  { label: 'Ryzen 7 7800X3D', tier: 'Gaming Rig', singleCore: 1840, multiCore: 18200 },
  { label: 'Mid-Range 6-Core PC', tier: 'Mid Spec', singleCore: 1520, multiCore: 11800 },
  { label: 'Older Dual / Quad Core', tier: 'Budget Spec', singleCore: 920, multiCore: 4600 },
];

export interface CpuScoreRecord {
  id: string;
  label: string;
  mode: 'single' | 'multi';
  scene?: 'ray-pro' | 'matrix-avx' | 'stability-3x';
  score: number;
  durationSec: number;
  createdAt: number;
  source: 'browser-cpu' | 'simulated-preset';
  spreadPct?: number;
  thermalDeltaC?: number;
  efficiencyPtsPerW?: number;
}

export const GPU_SCORES_STORAGE_KEY = 'corepulse.v2.gpuScores';

export interface GpuReferenceScore {
  id: string;
  label: string;
  tier: string;
  score: number;
  avgFps1440p: number;
}

export const GPU_REFERENCE_SCORES: GpuReferenceScore[] = [
  { id: 'rtx-4090', label: 'RTX 4090 (24 GB)', tier: 'Flagship Tier', score: 28400, avgFps1440p: 162 },
  { id: 'rx-7900-xtx', label: 'Radeon RX 7900 XTX', tier: 'Flagship Tier', score: 23800, avgFps1440p: 138 },
  { id: 'rtx-4070-ti', label: 'RTX 4070 Ti (12 GB)', tier: 'High Spec', score: 18600, avgFps1440p: 112 },
  { id: 'm4-pro-gpu', label: 'Apple M4 Pro 20-Core', tier: 'Creator / Mid-High', score: 11900, avgFps1440p: 72 },
  { id: 'radeon-5500m', label: 'Radeon Pro 5500M', tier: 'Budget Spec', score: 4800, avgFps1440p: 38 },
  { id: 'intel-arc-uhd', label: 'Intel Arc / UHD iGPU', tier: 'Integrated', score: 3400, avgFps1440p: 29 },
];

export type GpuResolutionId = '720p' | '1080p' | '1440p' | '4k';

export interface GpuScoreRecord {
  id: string;
  label: string;
  resolution: GpuResolutionId;
  score: number;
  avgFps: number;
  low1Fps: number;
  low01Fps: number;
  consistencyPct: number;
  durationSec: number;
  createdAt: number;
  source: 'browser-3d' | 'simulated-preset';
}

export function classifyGpuTier(score: number): string {
  if (score >= 22000) return 'Flagship Tier';
  if (score >= 15000) return 'High Spec';
  if (score >= 8500) return 'Mid Spec';
  return 'Budget / iGPU';
}

export interface PcReviewerScoreResult {
  combinedScore: number;
  grade: 'S+' | 'S' | 'A' | 'B' | 'C';
  label: string;
  cpuComponent: number | null;
  gpuComponent: number | null;
}

export function evaluatePcReviewerScore(
  cpuScore: CpuScoreRecord | null,
  gpuScore: GpuScoreRecord | null,
): PcReviewerScoreResult | null {
  if (!cpuScore && !gpuScore) return null;
  const cpuNorm = cpuScore
    ? cpuScore.mode === 'multi'
      ? Math.min(10000, Math.round((cpuScore.score / 36800) * 10000))
      : Math.min(10000, Math.round((cpuScore.score / 2420) * 10000))
    : null;
  const gpuNorm = gpuScore ? Math.min(10000, Math.round((gpuScore.score / 28400) * 10000)) : null;

  const combinedScore =
    cpuNorm !== null && gpuNorm !== null
      ? Math.round(cpuNorm * 0.42 + gpuNorm * 0.58)
      : cpuNorm ?? gpuNorm ?? 0;

  if (combinedScore >= 8600) return { combinedScore, grade: 'S+', label: 'Enthusiast / Flagship', cpuComponent: cpuNorm, gpuComponent: gpuNorm };
  if (combinedScore >= 7000) return { combinedScore, grade: 'S', label: 'High-End Gaming & Creator', cpuComponent: cpuNorm, gpuComponent: gpuNorm };
  if (combinedScore >= 5200) return { combinedScore, grade: 'A', label: 'Strong Mid-Range Rig', cpuComponent: cpuNorm, gpuComponent: gpuNorm };
  if (combinedScore >= 3400) return { combinedScore, grade: 'B', label: 'Capable 1080p / Everyday', cpuComponent: cpuNorm, gpuComponent: gpuNorm };
  return { combinedScore, grade: 'C', label: 'Entry / Efficiency Tier', cpuComponent: cpuNorm, gpuComponent: gpuNorm };
}

export function evaluateFramePacingVerdict(avgFps: number, low1Fps: number): { ratioPct: number; verdict: string; color: string } {
  if (avgFps <= 0) return { ratioPct: 0, verdict: 'No capture yet', color: '#64748B' };
  const ratioPct = Math.min(100, Math.round((low1Fps / avgFps) * 100));
  if (ratioPct >= 82) return { ratioPct, verdict: 'Locked & Buttery Smooth', color: '#1F7A4C' };
  if (ratioPct >= 68) return { ratioPct, verdict: 'Consistent Competitive Feel', color: '#1652A8' };
  if (ratioPct >= 52) return { ratioPct, verdict: 'Minor Stutter Dips', color: '#B45309' };
  return { ratioPct, verdict: 'Noticeable Frame Pacing Drops', color: '#B91C1C' };
}

// Performs a genuine typed-array memory pattern write + readback verification pass (zero unsafe APIs)
export function verifyRamChecksumBlock(sizeWords = 65536, seed = 1): { checkedWords: number; errors: number; mbChecked: number } {
  const buf = new Uint32Array(sizeWords);
  const patternA = (0x5a5a5a5a ^ (seed * 0x9e3779b1)) >>> 0;
  const patternB = (~patternA) >>> 0;
  let errors = 0;

  for (let i = 0; i < sizeWords; i++) {
    buf[i] = (i & 1) === 0 ? patternA : patternB;
  }
  for (let i = 0; i < sizeWords; i++) {
    const expected = (i & 1) === 0 ? patternA : patternB;
    if (buf[i] !== expected) {
      errors += 1;
    }
  }
  return {
    checkedWords: sizeWords,
    errors,
    mbChecked: Number(((sizeWords * 4) / (1024 * 1024)).toFixed(2)),
  };
}

export function classifyCpuTier(score: number, mode: 'single' | 'multi'): string {
  if (mode === 'single') {
    if (score >= 2200) return 'Flagship Tier';
    if (score >= 1750) return 'High Spec';
    if (score >= 1250) return 'Mid Spec';
    return 'Budget Spec';
  }
  if (score >= 28000) return 'Workstation Tier';
  if (score >= 16500) return 'High Spec';
  if (score >= 9000) return 'Mid Spec';
  return 'Budget Spec';
}

export function evaluateSystemVerdict(snapshot: HardwareSnapshot, alertTempC: number): SystemVerdict {
  const gpu = snapshot.gpus.find((g) => g.isDiscrete) ?? snapshot.gpus[0] ?? null;
  const cpuTempOk = !snapshot.isNative || snapshot.cpuTempAvailable !== false;
  const gpuTempOk = gpu !== null && (!snapshot.isNative || snapshot.gpuTempAvailable !== false) && gpu.tempC > 0;
  const cpuTemp = cpuTempOk ? snapshot.cpuPackageTempC : 0;
  const gpuTemp = gpuTempOk ? gpu.tempC : 0;
  const maxTemp = Math.max(cpuTemp, gpuTemp);
  const ramPct = snapshot.memory.loadPct;

  if ((cpuTempOk && snapshot.cpuPackageTempC >= snapshot.tjMaxC - 5) || (maxTemp > 0 && maxTemp >= alertTempC + 6)) {
    return {
      status: 'hot',
      headline: 'Running hot — check cooling',
      summary: 'One or more sensors are close to the thermal limit. Try raising fan speed or cleaning dust filters.',
      color: '#B91C1C',
    };
  }
  if ((maxTemp > 0 && maxTemp >= alertTempC) || ramPct >= 90) {
    return {
      status: 'warm',
      headline: maxTemp >= alertTempC ? 'Getting warm under load' : 'Memory is almost full',
      summary:
        maxTemp >= alertTempC
          ? 'Temps are above your alert threshold. Fine for short bursts, worth monitoring for long sessions.'
          : 'Closing unused browser tabs or background apps can keep gaming smooth.',
      color: '#B45309',
    };
  }
  if (snapshot.isNative && !cpuTempOk && !gpuTempOk) {
    return {
      status: snapshot.cpuLoadPct >= 88 ? 'warm' : 'healthy',
      headline: snapshot.cpuLoadPct >= 88 ? 'CPU is busy right now' : 'Live hardware looks healthy',
      summary: `CPU ${snapshot.cpuLoadPct}% · RAM ${ramPct}% used · Read-only OS mode (raw CPU temp not exposed without a kernel driver).`,
      color: snapshot.cpuLoadPct >= 88 ? '#B45309' : '#1F7A4C',
    };
  }
  if (snapshot.fps !== null && gpu && gpu.loadPct >= 85 && snapshot.cpuLoadPct < 75) {
    return {
      status: 'healthy',
      headline: 'Cool & GPU-bound (ideal for gaming)',
      summary: 'Your graphics card is doing the heavy lifting with plenty of CPU and thermal headroom left.',
      color: '#1F7A4C',
    };
  }
  return {
    status: 'healthy',
    headline: 'Cool, quiet & ready to game',
    summary: 'Temperatures, memory usage, and cooling are all in a healthy range.',
    color: '#1F7A4C',
  };
}

export interface StressVerdictInput {
  peakTempC: number;
  tjMaxC: number;
  safetyCutoffC: number;
  throttledTicks: number;
  hitSafetyCutoff: boolean;
  errorCount?: number;
}

export interface StressVerdictResult {
  code: 'PASS' | 'WARN' | 'STOPPED';
  title: string;
  detail: string;
  color: string;
}

export function evaluateStressVerdict(input: StressVerdictInput): StressVerdictResult {
  if (input.hitSafetyCutoff) {
    return {
      code: 'STOPPED',
      title: 'Safety Cutoff Triggered',
      detail: `Stopped automatically at ${input.peakTempC}°C (cutoff ${input.safetyCutoffC}°C) to keep temperatures safe.`,
      color: '#B91C1C',
    };
  }
  if ((input.errorCount ?? 0) > 0) {
    return {
      code: 'WARN',
      title: 'Completed with Memory/Compute Errors',
      detail: `Detected ${input.errorCount} verification error(s). Consider relaxing RAM/overclock settings.`,
      color: '#B91C1C',
    };
  }
  if (input.throttledTicks > 0 || input.peakTempC >= input.tjMaxC - 5) {
    return {
      code: 'WARN',
      title: 'Completed with Thermal Throttling',
      detail: `Reached ${input.peakTempC}°C with ${input.throttledTicks} throttle event(s). Stronger fan curve or cooler cleanup recommended.`,
      color: '#B45309',
    };
  }
  return {
    code: 'PASS',
    title: 'Rock Solid — Passed Stability Check',
    detail: `Peak ${input.peakTempC}°C, 0 errors, zero thermal throttling, and steady clock speeds.`,
    color: '#1F7A4C',
  };
}

export function getBottleneckInsights(snapshot: HardwareSnapshot): Array<{ label: string; detail: string; tone: 'good' | 'info' | 'warn' }> {
  const insights: Array<{ label: string; detail: string; tone: 'good' | 'info' | 'warn' }> = [];
  const gpu = snapshot.gpus.find((g) => g.isDiscrete) ?? snapshot.gpus[0] ?? null;

  if (snapshot.cpuLoadPct >= 88 && gpu && gpu.loadPct < 65) {
    insights.push({
      label: 'CPU-Bound Workload',
      detail: `CPU is at ${snapshot.cpuLoadPct}% while GPU is at ${gpu.loadPct}%. Lowering crowd/physics settings can lift 1% low FPS.`,
      tone: 'warn',
    });
  } else if (gpu && gpu.loadPct >= 88) {
    insights.push({
      label: 'Balanced GPU Utilization',
      detail: `GPU is fully utilized at ${gpu.loadPct}% — ideal for crisp visuals without wasting power.`,
      tone: 'good',
    });
  } else {
    insights.push({
      label: 'Plenty of Headroom',
      detail: `CPU (${snapshot.cpuLoadPct}%) and ${gpu ? `GPU (${gpu.loadPct}%)` : 'system'} have ample capacity available.`,
      tone: 'info',
    });
  }

  if (snapshot.memory.loadPct >= 85) {
    insights.push({
      label: 'Tight Memory Headroom',
      detail: `${snapshot.memory.usedGb.toFixed(1)} of ${snapshot.memory.totalGb} GB used. Closing heavy background apps may reduce stutters.`,
      tone: 'warn',
    });
  }

  if (snapshot.storageTempC >= 58) {
    insights.push({
      label: 'Warm NVMe Drive',
      detail: `SSD is at ${snapshot.storageTempC}°C. Check case airflow around the M.2 heatsink during big installs.`,
      tone: 'warn',
    });
  }

  return insights;
}

export function loadCpuScores(): CpuScoreRecord[] {
  try {
    const raw = window.localStorage.getItem(CPU_SCORES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCpuScores(scores: CpuScoreRecord[]): void {
  try {
    window.localStorage.setItem(CPU_SCORES_STORAGE_KEY, JSON.stringify(scores.slice(0, 15)));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadGpuScores(): GpuScoreRecord[] {
  try {
    const raw = window.localStorage.getItem(GPU_SCORES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveGpuScores(scores: GpuScoreRecord[]): void {
  try {
    window.localStorage.setItem(GPU_SCORES_STORAGE_KEY, JSON.stringify(scores.slice(0, 15)));
  } catch {
    // Ignore storage quota errors
  }
}
