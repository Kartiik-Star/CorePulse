import type { HardwareSnapshot, TelemetrySample } from '../types';

export const MAX_HISTORY_SAMPLES = 60;

export function snapshotToSample(snapshot: HardwareSnapshot): TelemetrySample {
  const primaryGpu = snapshot.gpus.find((g) => g.isDiscrete) ?? snapshot.gpus[0] ?? null;
  return {
    timestamp: snapshot.timestamp,
    cpuTempC: snapshot.cpuPackageTempC,
    cpuLoadPct: snapshot.cpuLoadPct,
    cpuPowerW: snapshot.cpuPowerW,
    cpuClockGhz: snapshot.cpuClockGhz,
    gpuTempC: primaryGpu ? primaryGpu.tempC : null,
    gpuLoadPct: primaryGpu ? primaryGpu.loadPct : null,
    ramLoadPct: snapshot.memory.loadPct,
    fps: snapshot.fps,
    frameTimeMs: snapshot.frameTimeMs,
  };
}

export function appendHistorySample(
  history: TelemetrySample[],
  sample: TelemetrySample,
  maxLength = MAX_HISTORY_SAMPLES,
): TelemetrySample[] {
  const next = history.length >= maxLength ? history.slice(history.length - maxLength + 1) : history.slice();
  next.push(sample);
  return next;
}

export function seedInitialHistory(initial: HardwareSnapshot, count = 24): TelemetrySample[] {
  const samples: TelemetrySample[] = [];
  const baseSample = snapshotToSample(initial);
  const now = initial.timestamp;
  for (let i = count - 1; i >= 0; i--) {
    const wave = Math.sin(i * 0.45) * 1.6 + Math.cos(i * 0.22) * 0.9;
    const fps = baseSample.fps !== null ? Math.max(40, Math.round(baseSample.fps + wave * 4)) : null;
    samples.push({
      ...baseSample,
      timestamp: now - i * 1000,
      cpuTempC: Math.max(25, Math.min(initial.tjMaxC - 1, Math.round(baseSample.cpuTempC + wave))),
      cpuLoadPct: Math.max(1, Math.min(100, Math.round(baseSample.cpuLoadPct + wave * 2.2))),
      cpuPowerW: Math.max(5, Math.round(baseSample.cpuPowerW + wave * 3.1)),
      gpuTempC: baseSample.gpuTempC !== null ? Math.max(28, Math.min(93, Math.round(baseSample.gpuTempC + wave * 0.9))) : null,
      gpuLoadPct: baseSample.gpuLoadPct !== null ? Math.max(1, Math.min(100, Math.round(baseSample.gpuLoadPct + wave * 2))) : null,
      ramLoadPct: Math.max(5, Math.min(99, Math.round(baseSample.ramLoadPct + Math.sin(i * 0.3)))),
      fps,
      frameTimeMs: fps !== null ? Number((1000 / fps).toFixed(1)) : null,
    });
  }
  return samples;
}

export interface ThermalAlertItem {
  id: string;
  source: string;
  tempC: number;
  thresholdC: number;
}

export function evaluateThermalAlerts(snapshot: HardwareSnapshot, thresholdC: number): ThermalAlertItem[] {
  const alerts: ThermalAlertItem[] = [];
  if (snapshot.cpuPackageTempC >= thresholdC) {
    alerts.push({
      id: 'cpu-pkg',
      source: `${snapshot.cpuShortName} Package`,
      tempC: snapshot.cpuPackageTempC,
      thresholdC,
    });
  }
  for (const gpu of snapshot.gpus) {
    if (gpu.tempC >= thresholdC) {
      alerts.push({
        id: gpu.id,
        source: gpu.name,
        tempC: gpu.tempC,
        thresholdC,
      });
    }
  }
  return alerts;
}

export function formatHistoryToCsv(samples: TelemetrySample[]): string {
  const header = [
    'Timestamp',
    'CPU Temp (C)',
    'CPU Load (%)',
    'CPU Power (W)',
    'CPU Clock (GHz)',
    'GPU Temp (C)',
    'GPU Load (%)',
    'RAM Load (%)',
    'FPS',
    'Frame Time (ms)',
  ].join(',');

  const rows = samples.map((s) =>
    [
      new Date(s.timestamp).toISOString(),
      s.cpuTempC,
      s.cpuLoadPct,
      s.cpuPowerW,
      s.cpuClockGhz.toFixed(1),
      s.gpuTempC ?? '',
      s.gpuLoadPct ?? '',
      s.ramLoadPct,
      s.fps ?? '',
      s.frameTimeMs ?? '',
    ].join(','),
  );

  return [header, ...rows].join('\n');
}
