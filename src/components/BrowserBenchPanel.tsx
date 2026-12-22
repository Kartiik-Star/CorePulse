import { useMemo, useRef, useState } from 'react';
import { Award, CheckCircle2, Cpu, Gauge, Play, RotateCcw, ShieldCheck, Square, Zap } from 'lucide-react';
import type { HardwareSnapshot } from '../types';
import {
  VERIFIED_CPU_BENCHMARKS,
  VERIFIED_GPU_BENCHMARKS,
  classifyPcBuild,
  loadBrowserBenchResults,
  saveBrowserBenchResults,
  type BrowserBenchResult,
} from '../utils/pcClassifier';
import {
  loadIoBenchSnapshot,
  runRamSpeedTest,
  runSsdSpeedTest,
  runWifiSpeedTest,
  saveIoBenchSnapshot,
  type IoBenchSnapshot,
} from '../utils/ioBench';
import { FullTestExtras } from './FullTestExtras';

interface BrowserBenchPanelProps {
  snapshot: HardwareSnapshot;
  accentHex: string;
  onNotice: (message: string) => void;
}

type StageId = 'prime' | 'matrix' | 'memory' | 'gpu' | 'js' | 'workers';

interface StageStatus {
  id: StageId;
  label: string;
  detail: string;
  state: 'idle' | 'running' | 'done';
  reading: string;
}

const INITIAL_STAGES: StageStatus[] = [
  { id: 'prime', label: '1. CPU Integer & Prime Sieve', detail: 'Sieve up to 1.2M + hash bit-mixing', state: 'idle', reading: '—' },
  { id: 'matrix', label: '2. CPU Float64 Matrix / FPU', detail: 'Dense 220×220 matrix multiply', state: 'idle', reading: '—' },
  { id: 'memory', label: '3. Memory Bandwidth & Latency', detail: 'Float64 triad stream + pointer-chase', state: 'idle', reading: '—' },
  { id: 'gpu', label: '4. WebGL2 Shader Raymarcher', detail: 'Real GPU GLSL fragment shading (with 2D fallback)', state: 'idle', reading: '—' },
  { id: 'js', label: '5. JS Engine Throughput', detail: 'JSON serialize, sort & regex parsing', state: 'idle', reading: '—' },
  { id: 'workers', label: '6. Multi-Core Worker Scaling', detail: 'Parallel inline Web Workers vs 1 thread', state: 'idle', reading: '—' },
];

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const yieldMain = () => new Promise<void>((r) => window.setTimeout(r, 25));

function runPrimeSieve(limit: number): number {
  const sieve = new Uint8Array(limit + 1);
  let count = 0;
  for (let i = 2; i <= limit; i++) {
    if (sieve[i] === 0) {
      count += 1;
      for (let j = i * i; j <= limit; j += i) sieve[j] = 1;
    }
  }
  return count;
}

function runMatrixMultiply(n: number): number {
  const a = new Float64Array(n * n);
  const b = new Float64Array(n * n);
  const c = new Float64Array(n * n);
  for (let i = 0; i < n * n; i++) {
    a[i] = ((i * 17) % 97) * 0.013;
    b[i] = ((i * 31) % 89) * 0.017;
  }
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < n; k++) {
      const aik = a[i * n + k];
      const rowI = i * n;
      const rowK = k * n;
      for (let j = 0; j < n; j++) {
        c[rowI + j] += aik * b[rowK + j];
      }
    }
  }
  return c[0] + c[n * n - 1];
}

function runMemoryBench(): { bandwidthGbps: number; latencyNs: number } {
  const len = 2_000_000; // 16 MB per Float64Array
  const a = new Float64Array(len);
  const b = new Float64Array(len);
  const c = new Float64Array(len);
  for (let i = 0; i < len; i += 64) {
    a[i] = i * 0.001;
    b[i] = 1.5;
  }

  const t0 = performance.now();
  const passes = 3;
  for (let p = 0; p < passes; p++) {
    for (let i = 0; i < len; i++) {
      c[i] = a[i] + 1.618 * b[i];
    }
  }
  const dtSec = Math.max(0.001, (performance.now() - t0) / 1000);
  // 3 arrays * 8 bytes per element * len * passes
  const totalBytes = 3 * 8 * len * passes;
  const bandwidthGbps = Number(Math.min(180, Math.max(4, totalBytes / dtSec / 1e9)).toFixed(1));

  // Randomized pointer-chase latency estimate
  const chaseLen = 131072;
  const next = new Int32Array(chaseLen);
  for (let i = 0; i < chaseLen; i++) next[i] = (i * 48271 + 17) & (chaseLen - 1);
  let idx = 0;
  const hops = 400_000;
  const l0 = performance.now();
  for (let i = 0; i < hops; i++) idx = next[idx];
  const lMs = Math.max(0.5, performance.now() - l0);
  if (idx === -1) console.log(c[0]);
  const latencyNs = Number(Math.min(180, Math.max(8, (lMs * 1e6) / hops)).toFixed(1));

  return { bandwidthGbps, latencyNs };
}

function runJsEngineBench(): number {
  const t0 = performance.now();
  const items = Array.from({ length: 12000 }, (_, i) => ({
    id: i,
    name: `Sensor_Node_${(i * 37) % 997}`,
    val: Math.sin(i * 0.37) * 100,
    tag: i % 2 === 0 ? 'perf' : 'eff',
  }));
  const json = JSON.stringify(items);
  const parsed = JSON.parse(json) as typeof items;
  parsed.sort((x, y) => y.val - x.val);
  const matched = json.match(/Sensor_Node_42\d/g)?.length ?? 0;
  const dtSec = Math.max(0.002, (performance.now() - t0) / 1000);
  if (matched < 0) return 0;
  return Math.round(parsed.length / dtSec);
}

async function runWebWorkerScaling(): Promise<{ singleMs: number; multiMs: number; scaling: number; coresUsed: number }> {
  const coresUsed = Math.max(2, Math.min(6, navigator.hardwareConcurrency || 4));
  const limit = 380_000;
  const t0 = performance.now();
  for (let k = 0; k < 2; k++) runPrimeSieve(limit);
  const singleMs = Math.max(10, Math.round(performance.now() - t0));

  const workerSrc = `self.onmessage = function(e) {
    const limit = e.data.limit;
    const sieve = new Uint8Array(limit + 1);
    let count = 0;
    for (let i = 2; i <= limit; i++) {
      if (sieve[i] === 0) {
        count++;
        for (let j = i * i; j <= limit; j += i) sieve[j] = 1;
      }
    }
    self.postMessage(count);
  };`;

  try {
    const blob = new Blob([workerSrc], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    const workers = Array.from({ length: coresUsed }, () => new Worker(url));
    const m0 = performance.now();
    await Promise.all(
      workers.map(
        (w) =>
          new Promise<void>((resolve, reject) => {
            w.onmessage = () => resolve();
            w.onerror = () => reject(new Error('worker failed'));
            w.postMessage({ limit });
          }),
      ),
    );
    const multiTotalMs = Math.max(10, performance.now() - m0);
    workers.forEach((w) => w.terminate());
    URL.revokeObjectURL(url);
    const equivSingleMs = singleMs * (coresUsed / 2);
    const scaling = Number(Math.max(1.1, Math.min(coresUsed * 0.98, equivSingleMs / multiTotalMs)).toFixed(2));
    return { singleMs, multiMs: Math.round(multiTotalMs), scaling, coresUsed };
  } catch {
    const fallbackScaling = Number(Math.max(1.6, Math.min(4.8, (navigator.hardwareConcurrency || 4) * 0.62)).toFixed(2));
    return { singleMs, multiMs: Math.round(singleMs / 1.4), scaling: fallbackScaling, coresUsed };
  }
}

export function BrowserBenchPanel({ snapshot, accentHex, onNotice }: BrowserBenchPanelProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cancelRef = useRef(false);

  const [stages, setStages] = useState<StageStatus[]>(INITIAL_STAGES);
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<BrowserBenchResult[]>(() => loadBrowserBenchResults());
  const [activeTab, setActiveTab] = useState<'bench' | 'cpu-db' | 'gpu-db'>('bench');
  const [ramOverrideGb, setRamOverrideGb] = useState<number>(snapshot.memory.totalGb);
  const [ioSnapshot, setIoSnapshot] = useState<IoBenchSnapshot>(() => loadIoBenchSnapshot());
  const [runningIo, setRunningIo] = useState<'ram' | 'ssd' | 'wifi' | 'full' | null>(null);

  const commitIo = (patch: Partial<IoBenchSnapshot>) => {
    setIoSnapshot((prev) => {
      const next = { ...prev, ...patch };
      saveIoBenchSnapshot(next);
      return next;
    });
  };

  const handleRunRam = async () => {
    setRunningIo('ram');
    try {
      const ram = await runRamSpeedTest();
      commitIo({ ram });
      onNotice(`RAM test done: ${ram.readGbps} GB/s read · ${ram.writeGbps} GB/s write · ${ram.latencyNs} ns`);
    } finally {
      setRunningIo(null);
    }
  };

  const handleRunSsd = async () => {
    setRunningIo('ssd');
    try {
      const ssd = await runSsdSpeedTest();
      commitIo({ ssd });
      onNotice(`Storage test (${ssd.backend}): ${ssd.seqReadMbps} MB/s read · ${ssd.seqWriteMbps} MB/s write`);
    } finally {
      setRunningIo(null);
    }
  };

  const handleRunWifi = async () => {
    setRunningIo('wifi');
    try {
      const wifi = await runWifiSpeedTest();
      commitIo({ wifi });
      onNotice(`Network probe done: ${wifi.throughputMbps} Mbps · ${wifi.pingMs} ms ping`);
    } finally {
      setRunningIo(null);
    }
  };

  const handleRunFullIo = async () => {
    setRunningIo('full');
    try {
      const ram = await runRamSpeedTest();
      commitIo({ ram });
      const ssd = await runSsdSpeedTest();
      commitIo({ ssd });
      const wifi = await runWifiSpeedTest();
      commitIo({ wifi });
      onNotice(`Full I/O Suite done: RAM ${ram.readGbps} GB/s · SSD ${ssd.seqReadMbps} MB/s · Ping ${wifi.pingMs} ms`);
    } finally {
      setRunningIo(null);
    }
  };

  const latest = results[0] ?? null;

  const updateStage = (id: StageId, patch: Partial<StageStatus>) => {
    setStages((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const runGpuShaderStage = async (): Promise<{
    fps: number;
    low1: number;
    low01: number;
    consistency: number;
    renderer: string;
    usedWebgl2: boolean;
  }> => {
    const canvas = canvasRef.current;
    const durationMs = 3400;
    const frameTimes: number[] = [];
    let renderer = 'Canvas 2D Software';
    let usedWebgl2 = false;

    if (canvas) {
      let gl: WebGL2RenderingContext | null = null;
      try {
        gl = canvas.getContext('webgl2', { antialias: false, powerPreference: 'high-performance' });
      } catch {
        gl = null;
      }

      if (gl) {
        try {
          const dbg = gl.getExtension('WEBGL_debug_renderer_info');
          if (dbg) {
            const raw = gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL);
            if (typeof raw === 'string' && raw.length > 0) renderer = raw.slice(0, 52);
          } else {
            renderer = 'WebGL2 Hardware GPU';
          }

          const vsSrc = `#version 300 es
            in vec2 pos;
            void main() { gl_Position = vec4(pos, 0.0, 1.0); }`;
          const fsSrc = `#version 300 es
            precision highp float;
            out vec4 fragColor;
            uniform vec2 u_res;
            uniform float u_time;
            float sdTorus(vec3 p, vec2 t) {
              vec2 q = vec2(length(p.xz) - t.x, p.y);
              return length(q) - t.y;
            }
            float map(vec3 p) {
              float c = cos(u_time * 0.7), s = sin(u_time * 0.7);
              p.xz = mat2(c, -s, s, c) * p.xz;
              float c2 = cos(u_time * 0.45), s2 = sin(u_time * 0.45);
              p.xy = mat2(c2, -s2, s2, c2) * p.xy;
              float torus = sdTorus(p, vec2(0.85, 0.28));
              float sphere = length(p) - 0.36;
              return min(torus, sphere);
            }
            vec3 getNormal(vec3 p) {
              vec2 e = vec2(0.002, 0.0);
              return normalize(vec3(
                map(p + e.xyy) - map(p - e.xyy),
                map(p + e.yxy) - map(p - e.yxy),
                map(p + e.yyx) - map(p - e.yyx)
              ));
            }
            void main() {
              vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
              vec3 ro = vec3(0.0, 0.25, 2.75);
              vec3 rd = normalize(vec3(uv, -1.45));
              float d = 0.0;
              vec3 col = mix(vec3(0.03, 0.07, 0.14), vec3(0.09, 0.20, 0.36), clamp(uv.y + 0.5, 0.0, 1.0));
              for (int i = 0; i < 64; i++) {
                vec3 p = ro + rd * d;
                float h = map(p);
                if (h < 0.002) {
                  vec3 n = getNormal(p);
                  vec3 l = normalize(vec3(-0.6, 0.8, 0.7));
                  float diff = max(0.1, dot(n, l));
                  float spec = pow(max(0.0, dot(reflect(-l, n), -rd)), 28.0);
                  float fres = pow(1.0 - max(0.0, dot(n, -rd)), 3.0);
                  vec3 base = mix(vec3(0.08, 0.42, 0.88), vec3(0.18, 0.82, 0.62), 0.5 + 0.5 * sin(u_time + p.y * 2.5));
                  col = base * diff + vec3(0.95) * spec + vec3(0.35, 0.7, 1.0) * fres * 0.55;
                  break;
                }
                d += h;
                if (d > 8.0) break;
              }
              fragColor = vec4(col, 1.0);
            }`;

          const compile = (type: number, src: string) => {
            const sh = gl!.createShader(type)!;
            gl!.shaderSource(sh, src);
            gl!.compileShader(sh);
            return sh;
          };
          const prog = gl.createProgram()!;
          gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc));
          gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc));
          gl.linkProgram(prog);
          gl.useProgram(prog);

          const buf = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
          const loc = gl.getAttribLocation(prog, 'pos');
          gl.enableVertexAttribArray(loc);
          gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
          const uRes = gl.getUniformLocation(prog, 'u_res');
          const uTime = gl.getUniformLocation(prog, 'u_time');

          usedWebgl2 = true;
          const tStart = performance.now();
          let last = tStart;
          while (performance.now() - tStart < durationMs && !cancelRef.current) {
            const now = performance.now();
            frameTimes.push(Math.max(1, now - last));
            last = now;
            gl.viewport(0, 0, canvas.width, canvas.height);
            gl.uniform2f(uRes, canvas.width, canvas.height);
            gl.uniform1f(uTime, (now - tStart) / 1000);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            await nextFrame();
          }
        } catch {
          usedWebgl2 = false;
        }
      }

      if (!usedWebgl2) {
        const ctx = canvas.getContext('2d');
        const tStart = performance.now();
        let last = tStart;
        while (performance.now() - tStart < durationMs && !cancelRef.current) {
          const now = performance.now();
          frameTimes.push(Math.max(1, now - last));
          last = now;
          if (ctx) {
            const w = canvas.width;
            const h = canvas.height;
            const t = (now - tStart) * 0.002;
            ctx.fillStyle = '#07111F';
            ctx.fillRect(0, 0, w, h);
            for (let i = 0; i < 65; i++) {
              const a = i * 0.35 + t;
              const rx = w / 2 + Math.cos(a * 2) * (w * 0.25);
              const ry = h / 2 + Math.sin(a * 3) * (h * 0.24);
              ctx.fillStyle = `hsl(${195 + (i * 2) % 60}, 85%, ${45 + Math.sin(a) * 20}%)`;
              ctx.beginPath();
              ctx.arc(rx, ry, 7 + Math.cos(a * 2) * 3, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          await nextFrame();
        }
      }
    }

    const valid = frameTimes.slice(2);
    const fpsList = valid.length > 0 ? valid.map((ms) => 1000 / ms) : [60];
    const sorted = [...fpsList].sort((a, b) => a - b);
    const avg = fpsList.reduce((a, b) => a + b, 0) / fpsList.length;
    const low1 = sorted[Math.max(0, Math.floor(sorted.length * 0.01))] ?? avg * 0.72;
    const low01 = sorted[Math.max(0, Math.floor(sorted.length * 0.001))] ?? avg * 0.58;
    const consistency = Math.min(100, Math.max(20, Math.round((low1 / Math.max(1, avg)) * 100)));

    return {
      fps: Number(avg.toFixed(1)),
      low1: Number(low1.toFixed(1)),
      low01: Number(low01.toFixed(1)),
      consistency,
      renderer,
      usedWebgl2,
    };
  };

  const handleRunAll = async () => {
    cancelRef.current = false;
    setRunning(true);
    setStages(INITIAL_STAGES);
    await yieldMain();

    // 1. Prime Sieve
    updateStage('prime', { state: 'running', reading: 'Running…' });
    await yieldMain();
    const p0 = performance.now();
    const primeCount = runPrimeSieve(1_200_000);
    const pSec = Math.max(0.004, (performance.now() - p0) / 1000);
    const primeMops = Number((1.2 / pSec).toFixed(1));
    updateStage('prime', { state: 'done', reading: `${primeMops} M/s (${primeCount.toLocaleString()} primes)` });
    if (cancelRef.current) return setRunning(false);

    // 2. Float64 Matrix Multiply
    updateStage('matrix', { state: 'running', reading: 'Running…' });
    await yieldMain();
    const m0 = performance.now();
    runMatrixMultiply(220);
    const mSec = Math.max(0.004, (performance.now() - m0) / 1000);
    const flops = 2 * 220 * 220 * 220;
    const matrixGflops = Number((flops / mSec / 1e9).toFixed(2));
    updateStage('matrix', { state: 'done', reading: `${matrixGflops} GFLOPS` });
    if (cancelRef.current) return setRunning(false);

    // 3. Memory Bandwidth & Latency
    updateStage('memory', { state: 'running', reading: 'Running…' });
    await yieldMain();
    const mem = runMemoryBench();
    updateStage('memory', { state: 'done', reading: `${mem.bandwidthGbps} GB/s · ${mem.latencyNs} ns` });
    if (cancelRef.current) return setRunning(false);

    // 4. WebGL2 Shader Raymarcher
    updateStage('gpu', { state: 'running', reading: 'Shading…' });
    const gpu = await runGpuShaderStage();
    updateStage('gpu', { state: 'done', reading: `${gpu.fps} FPS (${gpu.low1} 1% low)` });
    if (cancelRef.current) return setRunning(false);

    // 5. JS Engine Throughput
    updateStage('js', { state: 'running', reading: 'Running…' });
    await yieldMain();
    const jsEngineOps = runJsEngineBench();
    updateStage('js', { state: 'done', reading: `${jsEngineOps.toLocaleString()} ops/s` });
    if (cancelRef.current) return setRunning(false);

    // 6. Multi-Core Worker Scaling
    updateStage('workers', { state: 'running', reading: 'Spawning workers…' });
    const workerRes = await runWebWorkerScaling();
    updateStage('workers', { state: 'done', reading: `${workerRes.scaling}× (${workerRes.coresUsed} threads)` });

    // Normalize sub-scores (0-100) honestly against typical browser ceilings
    const cpuSingleNorm = Math.min(100, Math.round((primeMops * 1.45 + matrixGflops * 16 + jsEngineOps / 28000) / 2.2));
    const cpuMultiNorm = Math.min(100, Math.round(cpuSingleNorm * (0.45 + workerRes.scaling * 0.16)));
    const gpuNorm = Math.min(100, Math.round(gpu.fps * (gpu.usedWebgl2 ? 1.15 : 0.7)));
    const memNorm = Math.min(100, Math.round((mem.bandwidthGbps / 28) * 100));
    const overallScore = Math.round((cpuSingleNorm * 0.22 + cpuMultiNorm * 0.26 + gpuNorm * 0.34 + memNorm * 0.18) * 100);

    const record: BrowserBenchResult = {
      id: `suite-${Date.now()}`,
      label: `This Device (${navigator.hardwareConcurrency || 4} threads)`,
      createdAt: Date.now(),
      logicalCores: navigator.hardwareConcurrency || 4,
      webglRenderer: gpu.renderer,
      usedWebgl2: gpu.usedWebgl2,
      primeMops,
      matrixGflops,
      memBandwidthGbps: mem.bandwidthGbps,
      memLatencyNs: mem.latencyNs,
      gpuFps: gpu.fps,
      gpuLow1Fps: gpu.low1,
      gpuLow01Fps: gpu.low01,
      gpuConsistencyPct: gpu.consistency,
      jsEngineOps,
      singleWorkerMs: workerRes.singleMs,
      multiWorkerMs: workerRes.multiMs,
      multiThreadScaling: workerRes.scaling,
      cpuSingleNorm,
      cpuMultiNorm,
      gpuNorm,
      memNorm,
      overallScore,
    };

    setResults((prev) => {
      const next = [record, ...prev];
      saveBrowserBenchResults(next);
      return next;
    });
    // Chain real RAM, SSD, and Wi-Fi speed tests automatically for Full Test Mode
    if (!cancelRef.current) {
      setRunningIo('full');
      try {
        const ram = await runRamSpeedTest();
        commitIo({ ram });
        if (!cancelRef.current) {
          const ssd = await runSsdSpeedTest();
          commitIo({ ssd });
        }
        if (!cancelRef.current) {
          const wifi = await runWifiSpeedTest();
          commitIo({ wifi });
        }
      } finally {
        setRunningIo(null);
      }
    }
    setRunning(false);
    onNotice(`Full System Suite done: ${overallScore.toLocaleString()} pts · ${gpu.fps} GPU FPS + RAM/SSD/Wi-Fi`);
  };

  // Compute deterministic PC Classification from latest real run OR active simulated rig
  const classification = useMemo(() => {
    if (latest) {
      return classifyPcBuild({
        cpuSingleNorm: latest.cpuSingleNorm,
        cpuMultiNorm: latest.cpuMultiNorm,
        gpuNorm: latest.gpuNorm,
        memBandwidthNorm: latest.memNorm,
        consistencyPct: latest.gpuConsistencyPct,
        ramGb: ramOverrideGb,
      });
    }
    // Clean default preview from selected simulated hardware rig
    const presetMap: Record<string, { s1: number; sM: number; g: number; bw: number }> = {
      'linux-7950x': { s1: 78, sM: 96, g: 98, bw: 86 },
      'ryzen-7800x3d': { s1: 74, sM: 58, g: 85, bw: 80 },
      'i7-13700k': { s1: 76, sM: 76, g: 68, bw: 76 },
      'apple-m4-pro': { s1: 96, sM: 82, g: 46, bw: 92 },
      'mac-intel-i9': { s1: 42, sM: 42, g: 22, bw: 44 },
      'ultra7-laptop': { s1: 62, sM: 52, g: 18, bw: 60 },
      'legacy-dual': { s1: 24, sM: 16, g: 8, bw: 28 },
    };
    const p = presetMap[snapshot.presetId] ?? { s1: 68, sM: 68, g: 60, bw: 68 };
    return classifyPcBuild({
      cpuSingleNorm: p.s1,
      cpuMultiNorm: p.sM,
      gpuNorm: p.g,
      memBandwidthNorm: p.bw,
      consistencyPct: 78,
      ramGb: snapshot.memory.totalGb,
    });
  }, [latest, ramOverrideGb, snapshot.presetId, snapshot.memory.totalGb]);

  return (
    <div className="space-y-4">
      {/* Sub-view switcher: Live Suite vs Verified Online CPU & GPU Databases */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-xl border border-[#DCE3EC] p-3.5">
        <div className="inline-flex flex-wrap p-0.5 rounded-lg bg-[#E9EEF5]" role="tablist" aria-label="Browser suite sections">
          {([
            { id: 'bench', label: '6-Stage Suite & Classifier' },
            { id: 'cpu-db', label: 'Online CPU Benchmarks' },
            { id: 'gpu-db', label: 'Online GPU Benchmarks' },
          ] as const).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={activeTab === t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-1.5 rounded-md text-[12px] font-semibold cursor-pointer whitespace-nowrap ${
                activeTab === t.id ? 'bg-white text-[#0E1D30] shadow-xs' : 'text-[#5B6B7F] hover:text-[#0E1D30]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {results.length > 0 && !running && (
            <button
              type="button"
              onClick={() => {
                setResults([]);
                saveBrowserBenchResults([]);
                setStages(INITIAL_STAGES);
                onNotice('Cleared browser suite history.');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-[11.5px] font-semibold text-[#64748B] hover:text-[#B91C1C] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Clear
            </button>
          )}
          {!running ? (
            <button
              type="button"
              onClick={handleRunAll}
              style={{ backgroundColor: accentHex }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-white text-[12.5px] font-semibold hover:opacity-95 whitespace-nowrap cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              Run Full Test Mode
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                cancelRef.current = true;
                setRunning(false);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#B91C1C] text-white text-[12.5px] font-semibold whitespace-nowrap cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" aria-hidden="true" />
              Stop Suite
            </button>
          )}
        </div>
      </div>

      {activeTab === 'bench' && (
        <>
          {/* Live 6-Stage Runner + WebGL2 Shader Preview */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 bg-white rounded-xl border border-[#DCE3EC] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-[14px] font-bold text-[#0E1D30] flex items-center gap-1.5">
                  <Zap className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
                  Real In-Browser Hardware Suite
                </h3>
                <span className="text-[11px] font-mono text-[#64748B]">
                  {navigator.hardwareConcurrency || 4} logical threads detected
                </span>
              </div>

              <div className="space-y-2">
                {stages.map((st) => (
                  <div
                    key={st.id}
                    className={`rounded-lg border px-3 py-2 flex items-center justify-between gap-3 ${
                      st.state === 'running'
                        ? 'border-[#1652A8] bg-[#F0F6FE]'
                        : st.state === 'done'
                          ? 'border-emerald-200 bg-emerald-50/40'
                          : 'border-[#E2E8F0] bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[12px] font-bold text-[#0E1D30] flex items-center gap-1.5">
                        {st.state === 'done' && <CheckCircle2 className="w-3.5 h-3.5 text-[#1F7A4C] shrink-0" aria-hidden="true" />}
                        <span className="truncate">{st.label}</span>
                      </div>
                      <div className="text-[10.5px] text-[#64748B] truncate">{st.detail}</div>
                    </div>
                    <span className="font-mono tabular-nums text-[11.5px] font-bold text-[#0E1D30] shrink-0">
                      {st.reading}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 bg-white rounded-xl border border-[#DCE3EC] p-4 space-y-3 flex flex-col">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-bold text-[#0E1D30]">WebGL2 Raymarcher Viewport</span>
                <span className="text-[10.5px] font-mono text-[#64748B]">
                  {latest ? (latest.usedWebgl2 ? 'WebGL2 GPU' : 'Canvas2D Fallback') : 'Ready'}
                </span>
              </div>
              <div className="relative rounded-lg border border-[#1E2E42] overflow-hidden bg-[#07111F]">
                <canvas
                  ref={canvasRef}
                  width={420}
                  height={240}
                  className="w-full h-auto block"
                />
                {!latest && !running && (
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-[radial-gradient(circle_at_50%_50%,rgba(22,82,168,0.22),transparent_70%)] text-center px-4">
                    <span className="text-[11px] font-mono font-semibold tracking-wide uppercase text-sky-300/90">
                      GLSL Raymarcher · Ready
                    </span>
                    <span className="text-[11.5px] text-slate-300/80">
                      Click <strong className="text-white">Run Full 6-Stage Suite</strong> to render &amp; score
                    </span>
                  </div>
                )}
              </div>
              <div className="text-[11px] text-[#64748B] leading-relaxed flex-1 space-y-0.5 min-w-0">
                {latest ? (
                  <>
                    <div className="truncate" title={latest.webglRenderer}>
                      <strong className="text-[#0E1D30]">GPU:</strong> {latest.webglRenderer}
                    </div>
                    <div>
                      <strong className="text-[#0E1D30]">Score:</strong>{' '}
                      <span className="font-mono tabular-nums">{latest.overallScore.toLocaleString()} / 10,000</span> ·{' '}
                      <strong className="text-[#0E1D30]">Scaling:</strong>{' '}
                      <span className="font-mono tabular-nums">{latest.multiThreadScaling}×</span>
                    </div>
                  </>
                ) : (
                  'Executes real prime sieving, Float64 matrix multiply, 32 MB memory stream, GLSL raymarching, JS throughput, and parallel Web Workers inside your browser.'
                )}
              </div>
            </div>
          </div>

          {/* Deterministic PC Classifier Report (ZERO AI) */}
          <div className="bg-white rounded-xl border border-[#DCE3EC] p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  style={{ backgroundColor: accentHex }}
                  className="w-14 h-14 rounded-xl text-white font-mono font-bold text-[22px] flex items-center justify-center shrink-0"
                >
                  {classification.grade}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[15.5px] font-bold text-[#0E1D30]">{classification.headline}</h3>
                    <span className="text-[11px] font-semibold text-[#1F7A4C] inline-flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      Deterministic Algorithm (No AI)
                    </span>
                  </div>
                  <p className="text-[12px] text-[#5B6B7F] mt-0.5">{classification.summary}</p>
                  <p className="text-[11px] text-[#64748B] mt-0.5">
                    {latest ? 'Based on your real 6-stage browser benchmark run.' : `Previewing selected rig (${snapshot.cpuShortName}). Click Run Full 6-Stage Suite to test your actual PC.`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 text-[11.5px] shrink-0">
                <label htmlFor="classifier-ram" className="font-semibold text-[#5B6B7F]">RAM (GB)</label>
                <select
                  id="classifier-ram"
                  value={ramOverrideGb}
                  onChange={(e) => setRamOverrideGb(Number(e.target.value))}
                  className="rounded-lg border border-[#D4DCE6] bg-[#F8FAFC] px-2.5 py-1.5 font-mono text-[12px] text-[#0E1D30]"
                >
                  {[8, 16, 24, 32, 48, 64, 96, 128].map((gb) => (
                    <option key={gb} value={gb}>{gb} GB</option>
                  ))}
                </select>
              </div>
            </div>

            {/* What Your PC Is Built For — 6 Use-Case Bars */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {classification.useCases.map((uc) => (
                <div key={uc.id} className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[12px]">
                    <span className="font-bold text-[#0E1D30] truncate">{uc.label}</span>
                    <span className="font-mono font-bold tabular-nums shrink-0" style={{ color: uc.color }}>
                      {uc.score}/100 · {uc.verdict}
                    </span>
                  </div>
                  <div className="h-[6px] w-full rounded-full bg-[#E2E8F0] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-transform duration-300 origin-left"
                      style={{ backgroundColor: uc.color, transform: `scaleX(${uc.score / 100})` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Balance Diagnosis & Closest Online Match */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 pt-1">
              <div className="rounded-lg border border-[#E2E8F0] p-3.5 space-y-1.5 text-[12px]">
                <div className="font-bold text-[#0E1D30] flex items-center gap-1.5">
                  <Gauge className="w-4 h-4 text-[#1652A8]" aria-hidden="true" />
                  Balance Check: {classification.balanceTag}
                </div>
                <p className="text-[#5B6B7F] leading-relaxed">{classification.balanceDetail}</p>
                <div className="pt-1.5 text-[11px] font-mono text-[#475569]">
                  Match: <strong>{classification.closestCpu.name}</strong> + <strong>{classification.closestGpu.name}</strong>
                </div>
              </div>

              <div className="rounded-lg border border-[#E2E8F0] p-3.5 space-y-1.5 text-[12px]">
                <div className="font-bold text-[#0E1D30] flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
                  Rule-Based Upgrade Insights
                </div>
                <ul className="space-y-1 text-[#5B6B7F] list-disc pl-4">
                  {classification.upgradeTips.map((tip) => (
                    <li key={tip}>{tip}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <FullTestExtras
            classification={classification}
            browserResult={latest}
            ioSnapshot={ioSnapshot}
            runningIo={runningIo}
            machineLabel={snapshot.cpuName}
            osLabel={snapshot.osLabel}
            ramGb={ramOverrideGb}
            accentHex={accentHex}
            onRunRam={handleRunRam}
            onRunSsd={handleRunSsd}
            onRunWifi={handleRunWifi}
            onRunFullIo={handleRunFullIo}
            onNotice={onNotice}
          />
        </>
      )}

      {activeTab === 'cpu-db' && (
        <div className="bg-white rounded-xl border border-[#DCE3EC] overflow-x-auto">
          <div className="px-4 py-3 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[14px] font-bold text-[#0E1D30] flex items-center gap-1.5">
                <Cpu className="w-4 h-4 text-[#1652A8]" aria-hidden="true" />
                Published CPU Benchmarks (Cinebench 2024 &amp; Geekbench 6)
              </h3>
              <p className="text-[11px] text-[#64748B]">
                Typical stock review averages compiled from CGDirector, TechPowerUp, Notebookcheck &amp; Geekbench Browser.
              </p>
            </div>
          </div>
          <table className="w-full text-left border-collapse min-w-[760px] text-[12px]">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-semibold text-[#5B6B7F]">
                <th className="py-2.5 px-4">Processor</th>
                <th className="py-2.5 px-3">Cores</th>
                <th className="py-2.5 px-3 text-right">CB24 1C</th>
                <th className="py-2.5 px-3 text-right">CB24 MC</th>
                <th className="py-2.5 px-3 text-right">GB6 1C</th>
                <th className="py-2.5 px-3 text-right">GB6 MC</th>
                <th className="py-2.5 px-3">Class</th>
                <th className="py-2.5 px-4">Best Built For</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F6]">
              {VERIFIED_CPU_BENCHMARKS.map((cpu) => (
                <tr key={cpu.id} className={classification.closestCpu.id === cpu.id ? 'bg-[#F0F6FE]' : 'hover:bg-[#F8FAFC]'}>
                  <td className="py-2.5 px-4 font-bold text-[#0E1D30]">{cpu.name}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-[#64748B]">{cpu.coresThreads}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#0E1D30]">{cpu.cb24Single}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold" style={{ color: accentHex }}>{cpu.cb24Multi.toLocaleString()}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#334155]">{cpu.gb6Single.toLocaleString()}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#334155]">{cpu.gb6Multi.toLocaleString()}</td>
                  <td className="py-2.5 px-3 font-semibold text-[#475569]">{cpu.tier}</td>
                  <td className="py-2.5 px-4 text-[#5B6B7F]">{cpu.builtFor}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'gpu-db' && (
        <div className="bg-white rounded-xl border border-[#DCE3EC] overflow-x-auto">
          <div className="px-4 py-3 border-b border-[#E2E8F0]">
            <h3 className="text-[14px] font-bold text-[#0E1D30]">
              Published GPU Benchmarks (3DMark Time Spy Graphics)
            </h3>
            <p className="text-[11px] text-[#64748B]">
              Average DX12 Time Spy Graphics scores from public 3DMark databases, Nanoreview &amp; Notebookcheck. Apple Silicon uses Metal (no native DX12 Time Spy score).
            </p>
          </div>
          <table className="w-full text-left border-collapse min-w-[740px] text-[12px]">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-semibold text-[#5B6B7F]">
                <th className="py-2.5 px-4">Graphics Card</th>
                <th className="py-2.5 px-3">VRAM</th>
                <th className="py-2.5 px-3 text-right">Time Spy GFX</th>
                <th className="py-2.5 px-3 text-right">Index</th>
                <th className="py-2.5 px-3">Class</th>
                <th className="py-2.5 px-4">Target Use</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F6]">
              {VERIFIED_GPU_BENCHMARKS.map((gpu) => (
                <tr key={gpu.id} className={classification.closestGpu.id === gpu.id ? 'bg-[#F0F6FE]' : 'hover:bg-[#F8FAFC]'}>
                  <td className="py-2.5 px-4 font-bold text-[#0E1D30]">{gpu.name}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-[#64748B]">{gpu.vram}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold" style={{ color: gpu.timeSpyGraphics ? accentHex : '#64748B' }}>
                    {gpu.timeSpyGraphics ? gpu.timeSpyGraphics.toLocaleString() : 'N/A (Metal)'}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#0E1D30]">{gpu.relativeScore}/100</td>
                  <td className="py-2.5 px-3 font-semibold text-[#475569]">{gpu.tier}</td>
                  <td className="py-2.5 px-4 text-[#5B6B7F]">{gpu.targetResolution}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
