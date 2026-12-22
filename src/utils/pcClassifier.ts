export interface VerifiedCpuBenchmark {
  id: string;
  name: string;
  vendor: 'AMD' | 'Intel' | 'Apple';
  coresThreads: string;
  platform: 'Desktop' | 'Laptop (Apple Silicon)';
  cb24Single: number;
  cb24Multi: number;
  gb6Single: number;
  gb6Multi: number;
  tier: 'Flagship' | 'High-End' | 'Mid-Range' | 'Budget';
  builtFor: string;
  sourceNote: string;
}

export interface VerifiedGpuBenchmark {
  id: string;
  name: string;
  vendor: 'NVIDIA' | 'AMD' | 'Intel' | 'Apple';
  vram: string;
  apiNote: string;
  timeSpyGraphics: number | null; // DX12 only; null for Apple Silicon (Metal)
  tier: 'Flagship' | 'High-End' | 'Upper-Mid' | 'Mid-Range' | 'Budget' | 'Integrated';
  targetResolution: string;
  relativeScore: number; // Normalized 0-100 across cross-platform comparisons
  sourceNote: string;
}

// Representative stock averages from CGDirector, TechPowerUp, Notebookcheck & Geekbench Browser
export const VERIFIED_CPU_BENCHMARKS: VerifiedCpuBenchmark[] = [
  {
    id: 'r9-9950x',
    name: 'AMD Ryzen 9 9950X',
    vendor: 'AMD',
    coresThreads: '16C / 32T',
    platform: 'Desktop',
    cb24Single: 140,
    cb24Multi: 2285,
    gb6Single: 3320,
    gb6Multi: 21800,
    tier: 'Flagship',
    builtFor: '3D rendering, VFX, compiling & heavy workstations',
    sourceNote: 'Cinebench 2024 / Review avg',
  },
  {
    id: 'i9-14900k',
    name: 'Intel Core i9-14900K',
    vendor: 'Intel',
    coresThreads: '24C (8P+16E) / 32T',
    platform: 'Desktop',
    cb24Single: 141,
    cb24Multi: 2245,
    gb6Single: 2980,
    gb6Multi: 23500,
    tier: 'Flagship',
    builtFor: 'Hybrid gaming, streaming & heavy multitasking',
    sourceNote: 'Cinebench 2024 / Geekbench 6 avg',
  },
  {
    id: 'm4-max',
    name: 'Apple M4 Max (16-Core)',
    vendor: 'Apple',
    coresThreads: '16C (12P+4E) / 16T',
    platform: 'Laptop (Apple Silicon)',
    cb24Single: 177,
    cb24Multi: 1975,
    gb6Single: 3860,
    gb6Multi: 25600,
    tier: 'Flagship',
    builtFor: 'Mobile 4K/8K video, ML & high-efficiency creator work',
    sourceNote: 'Cinebench 2024 / Notebookcheck avg',
  },
  {
    id: 'r9-7950x',
    name: 'AMD Ryzen 9 7950X',
    vendor: 'AMD',
    coresThreads: '16C / 32T',
    platform: 'Desktop',
    cb24Single: 125,
    cb24Multi: 2185,
    gb6Single: 2840,
    gb6Multi: 20950,
    tier: 'Flagship',
    builtFor: 'Production rendering, virtualization & multi-threaded apps',
    sourceNote: 'CGDirector / Geekbench 6 avg',
  },
  {
    id: 'm4-pro',
    name: 'Apple M4 Pro (14-Core)',
    vendor: 'Apple',
    coresThreads: '14C (10P+4E) / 14T',
    platform: 'Laptop (Apple Silicon)',
    cb24Single: 174,
    cb24Multi: 1715,
    gb6Single: 3680,
    gb6Multi: 22400,
    tier: 'High-End',
    builtFor: 'Pro coding, photo/video editing & single-core burst speed',
    sourceNote: 'Cinebench 2024 / Geekbench 6 avg',
  },
  {
    id: 'i7-13700k',
    name: 'Intel Core i7-13700K',
    vendor: 'Intel',
    coresThreads: '16C (8P+8E) / 24T',
    platform: 'Desktop',
    cb24Single: 129,
    cb24Multi: 1608,
    gb6Single: 2630,
    gb6Multi: 19400,
    tier: 'High-End',
    builtFor: 'Balanced high-FPS gaming & creator workloads',
    sourceNote: 'CGDirector / Geekbench 6 avg',
  },
  {
    id: 'r7-9800x3d',
    name: 'AMD Ryzen 7 9800X3D',
    vendor: 'AMD',
    coresThreads: '8C / 16T · 3D V-Cache',
    platform: 'Desktop',
    cb24Single: 131,
    cb24Multi: 1390,
    gb6Single: 3040,
    gb6Multi: 18450,
    tier: 'High-End',
    builtFor: 'Competitive & AAA gaming frame-time champion',
    sourceNote: 'Geekbench 6 / Review avg',
  },
  {
    id: 'm3-max',
    name: 'Apple M3 Max (16-Core)',
    vendor: 'Apple',
    coresThreads: '16C (12P+4E) / 16T',
    platform: 'Laptop (Apple Silicon)',
    cb24Single: 142,
    cb24Multi: 1550,
    gb6Single: 3120,
    gb6Multi: 21100,
    tier: 'High-End',
    builtFor: 'Portable studio editing, Metal 3D & software engineering',
    sourceNote: 'CGDirector / Review avg',
  },
  {
    id: 'i5-13600k',
    name: 'Intel Core i5-13600K',
    vendor: 'Intel',
    coresThreads: '14C (6P+8E) / 20T',
    platform: 'Desktop',
    cb24Single: 115,
    cb24Multi: 1255,
    gb6Single: 2510,
    gb6Multi: 15400,
    tier: 'Mid-Range',
    builtFor: 'Sweet-spot 1440p gaming & everyday creation',
    sourceNote: 'CGDirector avg',
  },
  {
    id: 'r7-7800x3d',
    name: 'AMD Ryzen 7 7800X3D',
    vendor: 'AMD',
    coresThreads: '8C / 16T · 3D V-Cache',
    platform: 'Desktop',
    cb24Single: 107,
    cb24Multi: 1115,
    gb6Single: 2600,
    gb6Multi: 15050,
    tier: 'High-End',
    builtFor: 'Pure gaming efficiency & high 1% low FPS',
    sourceNote: 'CGDirector / Geekbench 6 avg',
  },
  {
    id: 'm3-base',
    name: 'Apple M3 (8-Core)',
    vendor: 'Apple',
    coresThreads: '8C (4P+4E) / 8T',
    platform: 'Laptop (Apple Silicon)',
    cb24Single: 138,
    cb24Multi: 685,
    gb6Single: 2980,
    gb6Multi: 11650,
    tier: 'Mid-Range',
    builtFor: 'Ultra-quiet web, coding, school & light creative work',
    sourceNote: 'Geekbench 6 avg',
  },
  {
    id: 'i5-12400f',
    name: 'Intel Core i5-12400F',
    vendor: 'Intel',
    coresThreads: '6C / 12T',
    platform: 'Desktop',
    cb24Single: 99,
    cb24Multi: 695,
    gb6Single: 2060,
    gb6Multi: 9650,
    tier: 'Budget',
    builtFor: 'Value 1080p gaming & responsive daily multitasking',
    sourceNote: 'Geekbench 6 avg',
  },
  {
    id: 'r5-5600x',
    name: 'AMD Ryzen 5 5600X',
    vendor: 'AMD',
    coresThreads: '6C / 12T',
    platform: 'Desktop',
    cb24Single: 96,
    cb24Multi: 668,
    gb6Single: 2010,
    gb6Multi: 9300,
    tier: 'Budget',
    builtFor: 'Budget 1080p gaming & home/office builds',
    sourceNote: 'CGDirector avg',
  },
];

// Representative stock averages from public 3DMark Time Spy Graphics databases
export const VERIFIED_GPU_BENCHMARKS: VerifiedGpuBenchmark[] = [
  {
    id: 'rtx-4090',
    name: 'NVIDIA GeForce RTX 4090',
    vendor: 'NVIDIA',
    vram: '24 GB GDDR6X',
    apiNote: 'DX12 / Vulkan',
    timeSpyGraphics: 36500,
    tier: 'Flagship',
    targetResolution: '4K Ultra / Path Tracing',
    relativeScore: 100,
    sourceNote: '3DMark Time Spy Graphics avg',
  },
  {
    id: 'rx-7900-xtx',
    name: 'AMD Radeon RX 7900 XTX',
    vendor: 'AMD',
    vram: '24 GB GDDR6',
    apiNote: 'DX12 / Vulkan',
    timeSpyGraphics: 31000,
    tier: 'Flagship',
    targetResolution: '4K High-Refresh Raster',
    relativeScore: 85,
    sourceNote: '3DMark Time Spy Graphics avg',
  },
  {
    id: 'rtx-4080-super',
    name: 'NVIDIA GeForce RTX 4080 Super',
    vendor: 'NVIDIA',
    vram: '16 GB GDDR6X',
    apiNote: 'DX12 / Vulkan',
    timeSpyGraphics: 28250,
    tier: 'Flagship',
    targetResolution: '4K Ultra / 1440p 240Hz',
    relativeScore: 77,
    sourceNote: '3DMark Time Spy Graphics avg',
  },
  {
    id: 'rtx-4070-ti-super',
    name: 'NVIDIA GeForce RTX 4070 Ti Super',
    vendor: 'NVIDIA',
    vram: '16 GB GDDR6X',
    apiNote: 'DX12 / Vulkan',
    timeSpyGraphics: 24250,
    tier: 'High-End',
    targetResolution: '1440p Ultra / Entry 4K',
    relativeScore: 66,
    sourceNote: '3DMark Time Spy Graphics avg',
  },
  {
    id: 'rtx-4070-ti',
    name: 'NVIDIA GeForce RTX 4070 Ti',
    vendor: 'NVIDIA',
    vram: '12 GB GDDR6X',
    apiNote: 'DX12 / Vulkan',
    timeSpyGraphics: 22900,
    tier: 'High-End',
    targetResolution: '1440p High-Refresh',
    relativeScore: 63,
    sourceNote: '3DMark Time Spy Graphics avg',
  },
  {
    id: 'rx-7800-xt',
    name: 'AMD Radeon RX 7800 XT',
    vendor: 'AMD',
    vram: '16 GB GDDR6',
    apiNote: 'DX12 / Vulkan',
    timeSpyGraphics: 19250,
    tier: 'Upper-Mid',
    targetResolution: '1440p High / 1080p Ultra',
    relativeScore: 53,
    sourceNote: '3DMark Time Spy Graphics avg',
  },
  {
    id: 'rtx-3080',
    name: 'NVIDIA GeForce RTX 3080',
    vendor: 'NVIDIA',
    vram: '10 GB GDDR6X',
    apiNote: 'DX12 / Vulkan',
    timeSpyGraphics: 17750,
    tier: 'Upper-Mid',
    targetResolution: '1440p High',
    relativeScore: 49,
    sourceNote: '3DMark Time Spy Graphics avg',
  },
  {
    id: 'rtx-4070',
    name: 'NVIDIA GeForce RTX 4070',
    vendor: 'NVIDIA',
    vram: '12 GB GDDR6X',
    apiNote: 'DX12 / Vulkan',
    timeSpyGraphics: 17750,
    tier: 'Upper-Mid',
    targetResolution: '1440p High / Efficient RT',
    relativeScore: 49,
    sourceNote: '3DMark Time Spy Graphics avg',
  },
  {
    id: 'm4-pro-20c',
    name: 'Apple M4 Pro (20-Core GPU)',
    vendor: 'Apple',
    vram: 'Unified LPDDR5X',
    apiNote: 'Metal 3 (No DX12 Time Spy)',
    timeSpyGraphics: null,
    tier: 'Mid-Range',
    targetResolution: 'Pro Video / 1080p-1440p Metal',
    relativeScore: 39,
    sourceNote: 'Cross-API Metal est. (no DX12)',
  },
  {
    id: 'arc-a770',
    name: 'Intel Arc A770 (16 GB)',
    vendor: 'Intel',
    vram: '16 GB GDDR6',
    apiNote: 'DX12 / Vulkan',
    timeSpyGraphics: 12750,
    tier: 'Mid-Range',
    targetResolution: '1080p Ultra / AV1 Encode',
    relativeScore: 35,
    sourceNote: '3DMark Time Spy Graphics avg',
  },
  {
    id: 'rtx-4060',
    name: 'NVIDIA GeForce RTX 4060',
    vendor: 'NVIDIA',
    vram: '8 GB GDDR6',
    apiNote: 'DX12 / Vulkan',
    timeSpyGraphics: 10400,
    tier: 'Mid-Range',
    targetResolution: '1080p High / Esports',
    relativeScore: 28,
    sourceNote: '3DMark Time Spy Graphics avg',
  },
  {
    id: 'rx-7600',
    name: 'AMD Radeon RX 7600',
    vendor: 'AMD',
    vram: '8 GB GDDR6',
    apiNote: 'DX12 / Vulkan',
    timeSpyGraphics: 10000,
    tier: 'Mid-Range',
    targetResolution: '1080p High',
    relativeScore: 27,
    sourceNote: '3DMark Time Spy Graphics avg',
  },
  {
    id: 'rtx-3060',
    name: 'NVIDIA GeForce RTX 3060 (12 GB)',
    vendor: 'NVIDIA',
    vram: '12 GB GDDR6',
    apiNote: 'DX12 / Vulkan',
    timeSpyGraphics: 8800,
    tier: 'Budget',
    targetResolution: '1080p Medium-High',
    relativeScore: 24,
    sourceNote: '3DMark Time Spy Graphics avg',
  },
  {
    id: 'gtx-1660s',
    name: 'NVIDIA GeForce GTX 1660 Super',
    vendor: 'NVIDIA',
    vram: '6 GB GDDR6',
    apiNote: 'DX12 / Vulkan',
    timeSpyGraphics: 6050,
    tier: 'Budget',
    targetResolution: '1080p Esports / Medium',
    relativeScore: 17,
    sourceNote: '3DMark Time Spy Graphics avg',
  },
  {
    id: 'radeon-780m',
    name: 'AMD Radeon 780M (iGPU)',
    vendor: 'AMD',
    vram: 'Shared System RAM',
    apiNote: 'DX12 / Vulkan (iGPU)',
    timeSpyGraphics: 3050,
    tier: 'Integrated',
    targetResolution: '720p-1080p Light / Handheld',
    relativeScore: 8,
    sourceNote: '3DMark Time Spy Graphics avg',
  },
];

export interface BrowserBenchResult {
  id: string;
  label: string;
  createdAt: number;
  logicalCores: number;
  webglRenderer: string;
  usedWebgl2: boolean;
  primeMops: number; // Million ops/sec
  matrixGflops: number; // Est. GFLOPS (Float64)
  memBandwidthGbps: number; // GB/s
  memLatencyNs: number; // ns
  gpuFps: number;
  gpuLow1Fps: number;
  gpuLow01Fps: number;
  gpuConsistencyPct: number;
  jsEngineOps: number; // Ops/sec (JSON + sort + regex)
  singleWorkerMs: number;
  multiWorkerMs: number;
  multiThreadScaling: number; // e.g., 3.4x
  // Normalized 0-100 sub-scores
  cpuSingleNorm: number;
  cpuMultiNorm: number;
  gpuNorm: number;
  memNorm: number;
  overallScore: number; // 0-10000
}

export const BROWSER_BENCH_STORAGE_KEY = 'corepulse.v2.browserBench';

export function loadBrowserBenchResults(): BrowserBenchResult[] {
  try {
    const raw = window.localStorage.getItem(BROWSER_BENCH_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveBrowserBenchResults(results: BrowserBenchResult[]): void {
  try {
    window.localStorage.setItem(BROWSER_BENCH_STORAGE_KEY, JSON.stringify(results.slice(0, 12)));
  } catch {
    // Ignore quota errors
  }
}

export interface PcClassifierInput {
  cpuSingleNorm: number; // 0-100
  cpuMultiNorm: number; // 0-100
  gpuNorm: number; // 0-100
  memBandwidthNorm: number; // 0-100
  consistencyPct: number; // 0-100
  ramGb: number;
}

export interface UseCaseSuitability {
  id: 'esports' | 'gaming1440' | 'gaming4k' | 'creator' | 'coding' | 'everyday';
  label: string;
  score: number; // 0-100
  verdict: 'Excellent' | 'Great' | 'Capable' | 'Limited';
  color: string;
}

export interface GameFpsEstimate {
  label: string;
  resolution: string;
  estimatedFps: number;
  experience: string;
}

export interface PowerEstimate {
  estLoadWatts: number;
  recommendedPsuW: number;
  annualKwh: number; // Assuming 4 hrs/day mixed load
  estAnnualCostUsd: number; // At $0.16 / kWh
}

export interface PcClassificationOutput {
  overallScore: number; // 0-1000
  grade: 'S+' | 'S' | 'A' | 'B' | 'C' | 'D';
  percentile: number; // 1-99
  headline: string;
  truePowerLabel: string;
  summary: string;
  balanceTag: string;
  balanceDetail: string;
  closestCpu: VerifiedCpuBenchmark;
  closestGpu: VerifiedGpuBenchmark;
  intelCpuAlt: VerifiedCpuBenchmark;
  amdCpuAlt: VerifiedCpuBenchmark;
  nvidiaGpuAlt: VerifiedGpuBenchmark;
  amdGpuAlt: VerifiedGpuBenchmark;
  beatenCpus: VerifiedCpuBenchmark[];
  beatenGpus: VerifiedGpuBenchmark[];
  nextCpuUpgrade: VerifiedCpuBenchmark | null;
  nextGpuUpgrade: VerifiedGpuBenchmark | null;
  bestAt: string[];
  notGoodAt: string[];
  gameFpsEstimates: GameFpsEstimate[];
  powerEstimate: PowerEstimate;
  useCases: UseCaseSuitability[];
  upgradeTips: string[];
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function cpuCompositeScore(cpu: VerifiedCpuBenchmark): number {
  return clamp((cpu.cb24Single / 177) * 100, 0, 100) * 0.45 + clamp((cpu.cb24Multi / 2285) * 100, 0, 100) * 0.55;
}

function findClosestCpu(s1: number, sM: number, vendor?: VerifiedCpuBenchmark['vendor']): VerifiedCpuBenchmark {
  const pool = vendor ? VERIFIED_CPU_BENCHMARKS.filter((c) => c.vendor === vendor) : VERIFIED_CPU_BENCHMARKS;
  let best = pool[0];
  let bestDist = Number.POSITIVE_INFINITY;
  for (const cpu of pool) {
    const refS = clamp((cpu.cb24Single / 177) * 100, 0, 100);
    const refM = clamp((cpu.cb24Multi / 2285) * 100, 0, 100);
    const dist = Math.hypot(s1 - refS, sM - refM);
    if (dist < bestDist) {
      bestDist = dist;
      best = cpu;
    }
  }
  return best;
}

function findClosestGpu(sG: number, vendor?: VerifiedGpuBenchmark['vendor']): VerifiedGpuBenchmark {
  const pool = vendor ? VERIFIED_GPU_BENCHMARKS.filter((g) => g.vendor === vendor) : VERIFIED_GPU_BENCHMARKS;
  let best = pool[0];
  let bestDist = Number.POSITIVE_INFINITY;
  for (const gpu of pool) {
    const dist = Math.abs(sG - gpu.relativeScore);
    if (dist < bestDist) {
      bestDist = dist;
      best = gpu;
    }
  }
  return best;
}

function scoreToVerdict(score: number): { verdict: UseCaseSuitability['verdict']; color: string } {
  if (score >= 82) return { verdict: 'Excellent', color: '#1F7A4C' };
  if (score >= 66) return { verdict: 'Great', color: '#1652A8' };
  if (score >= 46) return { verdict: 'Capable', color: '#B45309' };
  return { verdict: 'Limited', color: '#B91C1C' };
}

function fpsExperience(fps: number): string {
  if (fps >= 180) return 'Ultra-Competitive';
  if (fps >= 120) return 'Buttery Smooth';
  if (fps >= 60) return 'Smooth Playable';
  if (fps >= 40) return 'Console-Like';
  return 'Turn Down Settings';
}

// Pure deterministic rule-based PC classification algorithm (zero AI/LLM calls)
export function classifyPcBuild(input: PcClassifierInput): PcClassificationOutput {
  const s1 = clamp(input.cpuSingleNorm, 0, 100);
  const sM = clamp(input.cpuMultiNorm, 0, 100);
  const sG = clamp(input.gpuNorm, 0, 100);
  const sB = clamp(input.memBandwidthNorm, 0, 100);
  const sC = clamp(input.consistencyPct, 0, 100);
  const ramNorm = clamp((input.ramGb / 32) * 100, 15, 100);

  const overallScore = Math.round((s1 * 0.20 + sM * 0.24 + sG * 0.36 + sB * 0.10 + ramNorm * 0.10) * 10);

  let grade: PcClassificationOutput['grade'] = 'D';
  let truePowerLabel = 'Light Office & Entry';
  if (overallScore >= 860) {
    grade = 'S+';
    truePowerLabel = 'Enthusiast Flagship Powerhouse';
  } else if (overallScore >= 730) {
    grade = 'S';
    truePowerLabel = 'High-End Workstation & 4K Gaming';
  } else if (overallScore >= 590) {
    grade = 'A';
    truePowerLabel = 'Strong 1440p Gaming & Creator';
  } else if (overallScore >= 440) {
    grade = 'B';
    truePowerLabel = 'Solid 1080p Everyday Performer';
  } else if (overallScore >= 290) {
    grade = 'C';
    truePowerLabel = 'Budget Entry & School System';
  }

  const percentile = clamp(Math.round(overallScore / 10), 2, 99);

  const makeCase = (
    id: UseCaseSuitability['id'],
    label: string,
    raw: number,
  ): UseCaseSuitability => {
    const score = Math.round(clamp(raw, 0, 100));
    const { verdict, color } = scoreToVerdict(score);
    return { id, label, score, verdict, color };
  };

  const useCases: UseCaseSuitability[] = [
    makeCase('esports', 'Esports (1080p / 240Hz+)', s1 * 0.44 + sG * 0.34 + sC * 0.22),
    makeCase('gaming1440', 'AAA Gaming (1440p)', s1 * 0.24 + sG * 0.56 + ramNorm * 0.10 + sC * 0.10),
    makeCase('gaming4k', '4K Ultra & Ray Tracing', s1 * 0.14 + sG * 0.74 + ramNorm * 0.12),
    makeCase('creator', 'Video Editing & 3D Rendering', sM * 0.48 + sG * 0.30 + sB * 0.12 + ramNorm * 0.10),
    makeCase('coding', 'Coding, Compiling & Multitasking', sM * 0.44 + s1 * 0.30 + ramNorm * 0.16 + sB * 0.10),
    makeCase('everyday', 'Everyday, Web & School', s1 * 0.40 + ramNorm * 0.35 + sM * 0.25),
  ];

  // Closest overall & cross-vendor Intel / AMD / NVIDIA matches
  const closestCpu = findClosestCpu(s1, sM);
  const intelCpuAlt = findClosestCpu(s1, sM, 'Intel');
  const amdCpuAlt = findClosestCpu(s1, sM, 'AMD');
  const closestGpu = findClosestGpu(sG);
  const nvidiaGpuAlt = findClosestGpu(sG, 'NVIDIA');
  const amdGpuAlt = findClosestGpu(sG, 'AMD');

  // Rigs below your performance score ("Rigs It Beats")
  const userCpuComp = s1 * 0.45 + sM * 0.55;
  const beatenCpus = VERIFIED_CPU_BENCHMARKS.filter((c) => cpuCompositeScore(c) + 1.5 < userCpuComp)
    .sort((a, b) => cpuCompositeScore(b) - cpuCompositeScore(a))
    .slice(0, 5);
  const beatenGpus = VERIFIED_GPU_BENCHMARKS.filter((g) => g.relativeScore + 1.5 < sG)
    .sort((a, b) => b.relativeScore - a.relativeScore)
    .slice(0, 5);

  const nextCpuUpgrade =
    VERIFIED_CPU_BENCHMARKS.filter((c) => cpuCompositeScore(c) > userCpuComp + 5).sort(
      (a, b) => cpuCompositeScore(a) - cpuCompositeScore(b),
    )[0] ?? null;

  const nextGpuUpgrade =
    VERIFIED_GPU_BENCHMARKS.filter((g) => g.relativeScore > sG + 6).sort(
      (a, b) => a.relativeScore - b.relativeScore,
    )[0] ?? null;

  // Balance & bottleneck diagnosis
  let balanceTag = 'Well-Balanced Build';
  let balanceDetail = 'CPU and GPU strengths scale together cleanly across gaming and productivity tasks.';
  const cpuAvg = s1 * 0.5 + sM * 0.5;
  if (sG + 20 < cpuAvg) {
    balanceTag = 'GPU-Limited (Workstation Skew)';
    balanceDetail = 'Strong processor headroom compared to graphics power — great for coding/editing, GPU upgrade lifts gaming most.';
  } else if (s1 + 22 < sG) {
    balanceTag = 'CPU Single-Core Limited';
    balanceDetail = 'Fast graphics card paired with slower single-core CPU speed — high-FPS esports games may dip on 1% lows.';
  } else if (sB < 40 && overallScore >= 500) {
    balanceTag = 'Memory-Bandwidth Watch';
    balanceDetail = 'Memory throughput trails compute speed. Enabling XMP/EXPO or dual-channel RAM helps keep frame times flat.';
  } else if (sG >= 75 && sM >= 70) {
    balanceTag = 'Flagship All-Rounder';
    balanceDetail = 'Top-tier CPU and GPU headroom for 4K gaming, streaming, local compilation, and 3D rendering simultaneously.';
  }

  // Primary purpose headline
  let headline = 'Everyday & Entry 1080p PC';
  if (useCases[2].score >= 76 && useCases[3].score >= 72) {
    headline = 'Flagship 4K Gaming & 3D Workstation';
  } else if (useCases[2].score >= 72) {
    headline = '4K Ultra & Enthusiast Gaming Rig';
  } else if (useCases[3].score >= 76 && useCases[1].score < 62) {
    headline = 'Creator, Rendering & Dev Workstation';
  } else if (useCases[1].score >= 68) {
    headline = 'High-Refresh 1440p Gaming & Creator PC';
  } else if (useCases[0].score >= 60) {
    headline = '1080p Esports & Everyday Gaming Rig';
  }

  // Explicit Best At vs Not Good At
  const sortedCases = [...useCases].sort((a, b) => b.score - a.score);
  const bestAt = sortedCases.slice(0, 3).map((c) => `${c.label} (${c.score}/100 · ${c.verdict})`);
  const notGoodAt: string[] = [];
  for (const c of [...sortedCases].reverse()) {
    if (c.score < 62) notGoodAt.push(`${c.label} (${c.score}/100 · ${c.verdict})`);
  }
  if (input.ramGb < 16) notGoodAt.push('Heavy multitasking / 4K video timelines (under 16 GB RAM)');
  if (sG + 18 < cpuAvg) notGoodAt.push('Native 4K Ultra / heavy ray-traced AAA titles (GPU bottleneck)');
  if (s1 + 18 < sG) notGoodAt.push('Ultra-high 240Hz+ esports 1% lows (single-core CPU bottleneck)');
  if (sB < 45) notGoodAt.push('Bandwidth-sensitive workloads (check dual-channel / XMP/EXPO)');
  if (notGoodAt.length === 0) {
    notGoodAt.push('No major weak spots detected — monitor cooling acoustics & SSD free space (>15%).');
  }

  // Rule-based estimated game FPS (pure formula from normalized GPU + CPU single-core)
  const esportsFps = Math.max(30, Math.round((s1 * 1.45 + sG * 1.85) * 0.95));
  const aaa1440Fps = Math.max(18, Math.round((sG * 1.55 + s1 * 0.45) * 0.72));
  const aaa4kFps = Math.max(12, Math.round((sG * 1.25 + s1 * 0.15) * 0.56));
  const gameFpsEstimates: GameFpsEstimate[] = [
    { label: 'Esports / Comp', resolution: '1080p High', estimatedFps: esportsFps, experience: fpsExperience(esportsFps) },
    { label: 'Modern AAA', resolution: '1440p High', estimatedFps: aaa1440Fps, experience: fpsExperience(aaa1440Fps) },
    { label: 'Heavy RT / AAA', resolution: '4K Ultra', estimatedFps: aaa4kFps, experience: fpsExperience(aaa4kFps) },
  ];

  // Estimated load wattage, PSU headroom & annual electricity cost (4 hrs/day mixed usage @ $0.16/kWh)
  const estLoadWatts = Math.round(95 + sM * 1.35 + sG * 3.1);
  const rawPsu = estLoadWatts * 1.45;
  const psuBuckets = [450, 550, 650, 750, 850, 1000, 1200];
  const recommendedPsuW = psuBuckets.find((w) => w >= rawPsu) ?? 1200;
  const avgMixedWatts = estLoadWatts * 0.52;
  const annualKwh = Math.round((avgMixedWatts * 4 * 365) / 1000);
  const estAnnualCostUsd = Math.round(annualKwh * 0.16 * 10) / 10;

  const summary = `Scores ${overallScore}/1,000 (Grade ${grade}, est. top ${100 - percentile + 1}%). Intel match: ${intelCpuAlt.name} · AMD match: ${amdCpuAlt.name}.`;

  const upgradeTips: string[] = [];
  if (input.ramGb < 16) upgradeTips.push('Upgrading to 16 GB or 32 GB dual-channel RAM will reduce background stutters immediately.');
  if (sG + 18 < cpuAvg) upgradeTips.push('A stronger dedicated GPU would deliver the biggest jump in AAA 1440p/4K frame rates.');
  if (s1 + 18 < sG) upgradeTips.push('A higher-IPC / X3D CPU upgrade would lift 1% low FPS in CPU-heavy esports and racing games.');
  if (sB < 45) upgradeTips.push('Check BIOS XMP/EXPO profiles and dual-channel DIMM slots to boost memory bandwidth.');
  if (sC < 65) upgradeTips.push('Close background apps or check cooling/power limits to flatten frame-time spikes.');
  if (upgradeTips.length === 0) upgradeTips.push('No immediate bottlenecks detected — focus on display refresh rate (144Hz–240Hz OLED) or quiet fan tuning.');

  return {
    overallScore,
    grade,
    percentile,
    headline,
    truePowerLabel,
    summary,
    balanceTag,
    balanceDetail,
    closestCpu,
    closestGpu,
    intelCpuAlt,
    amdCpuAlt,
    nvidiaGpuAlt,
    amdGpuAlt,
    beatenCpus,
    beatenGpus,
    nextCpuUpgrade,
    nextGpuUpgrade,
    bestAt,
    notGoodAt: notGoodAt.slice(0, 4),
    gameFpsEstimates,
    powerEstimate: {
      estLoadWatts,
      recommendedPsuW,
      annualKwh,
      estAnnualCostUsd,
    },
    useCases,
    upgradeTips,
  };
}
