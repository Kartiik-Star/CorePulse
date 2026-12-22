import { jsPDF } from 'jspdf';
import type { BrowserBenchResult, PcClassificationOutput } from './pcClassifier';
import type { IoBenchSnapshot } from './ioBench';

export interface PdfReportInput {
  machineLabel: string;
  osLabel: string;
  ramGb: number;
  isRealBrowserRun: boolean;
  classification: PcClassificationOutput;
  browserResult: BrowserBenchResult | null;
  ioSnapshot: IoBenchSnapshot;
}

async function loadLogoDataUrl(): Promise<string | null> {
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('logo load failed'));
      img.src = './assets/corepulse/CorePulse.png';
    });
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, 160, 160);
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

/**
 * Generates a crisp, watermark-free PDF benchmark report with the visible CorePulse logo.
 * Runs 100% locally in the browser — zero data leaves the user's device.
 */
export async function exportBenchmarkPdfReport(input: PdfReportInput): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = 210;
  const margin = 14;
  const contentW = pageW - margin * 2;
  let y = 14;

  // Header band (clean dark navy, zero watermark)
  doc.setFillColor(12, 23, 38);
  doc.roundedRect(margin, y, contentW, 24, 3, 3, 'F');

  const logoData = await loadLogoDataUrl();
  if (logoData) {
    doc.addImage(logoData, 'PNG', margin + 5, y + 4, 16, 16);
  } else {
    doc.setFillColor(22, 82, 168);
    doc.roundedRect(margin + 5, y + 4, 16, 16, 3, 3, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('CP', margin + 13, y + 13.5, { align: 'center' });
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('CorePulse Hardware Report', margin + 25, y + 10.5);

  doc.setTextColor(175, 195, 220);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(
    `v0.3 · ${input.isRealBrowserRun ? 'Measured Browser Run' : 'Simulated Preset Preview'} · ${new Date().toLocaleString()}`,
    margin + 25,
    y + 17,
  );

  doc.setTextColor(56, 189, 248);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('100% LOCAL · ZERO TELEMETRY', pageW - margin - 5, y + 13.5, { align: 'right' });

  y += 30;

  // Grade & True Power Summary
  const cls = input.classification;
  doc.setFillColor(244, 247, 251);
  doc.setDrawColor(214, 223, 235);
  doc.roundedRect(margin, y, contentW, 25, 2.5, 2.5, 'FD');

  doc.setFillColor(22, 82, 168);
  doc.roundedRect(margin + 4, y + 4, 17, 17, 2.5, 2.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(cls.grade, margin + 12.5, y + 14.8, { align: 'center' });

  doc.setTextColor(14, 29, 48);
  doc.setFontSize(12.5);
  doc.text(cls.headline, margin + 25, y + 9.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Score: ${cls.overallScore}/1,000 (Top ${100 - cls.percentile + 1}%) · ${cls.truePowerLabel} · ${input.ramGb} GB RAM`,
    margin + 25,
    y + 15,
  );
  doc.text(`Rig: ${input.machineLabel} · ${input.osLabel} · Balance: ${cls.balanceTag}`, margin + 25, y + 20);

  y += 31;

  // Intel & AMD Alternatives Row
  doc.setTextColor(14, 29, 48);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('Intel, AMD & NVIDIA Closest Equivalents', margin, y);
  y += 4;

  const colW = (contentW - 4) / 2;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(218, 226, 236);
  doc.roundedRect(margin, y, colW, 18, 2, 2, 'FD');
  doc.roundedRect(margin + colW + 4, y, colW, 18, 2, 2, 'FD');

  doc.setFontSize(8.5);
  doc.setTextColor(22, 82, 168);
  doc.text('CPU ALTERNATIVES', margin + 3.5, y + 5.5);
  doc.setTextColor(14, 29, 48);
  doc.setFont('helvetica', 'normal');
  doc.text(`Intel: ${cls.intelCpuAlt.name} (CB24 ${cls.intelCpuAlt.cb24Multi})`, margin + 3.5, y + 10.5);
  doc.text(`AMD:   ${cls.amdCpuAlt.name} (CB24 ${cls.amdCpuAlt.cb24Multi})`, margin + 3.5, y + 15);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(22, 82, 168);
  doc.text('GPU ALTERNATIVES', margin + colW + 7.5, y + 5.5);
  doc.setTextColor(14, 29, 48);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `NVIDIA: ${cls.nvidiaGpuAlt.name} (${cls.nvidiaGpuAlt.timeSpyGraphics ?? 'N/A'})`,
    margin + colW + 7.5,
    y + 10.5,
  );
  doc.text(
    `AMD:    ${cls.amdGpuAlt.name} (${cls.amdGpuAlt.timeSpyGraphics ?? 'N/A'})`,
    margin + colW + 7.5,
    y + 15,
  );

  y += 24;

  // Measured Test Results Table (CPU / GPU / RAM / SSD / Wi-Fi)
  doc.setTextColor(14, 29, 48);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('Benchmark & I/O Speed Results', margin, y);
  y += 3.5;

  const br = input.browserResult;
  const io = input.ioSnapshot;
  const rows: [string, string, string][] = [
    ['CPU Integer / Prime Sieve', br ? `${br.primeMops} M/s` : 'Not run yet', 'In-browser compute'],
    ['CPU Float64 Matrix / FPU', br ? `${br.matrixGflops} GFLOPS` : 'Not run yet', '220x220 dense matmul'],
    ['Multi-Core Worker Scaling', br ? `${br.multiThreadScaling}x (${br.logicalCores} threads)` : 'Not run yet', 'Inline Web Workers'],
    ['GPU WebGL2 Raymarcher', br ? `${br.gpuFps} FPS (1% low ${br.gpuLow1Fps})` : 'Not run yet', br?.usedWebgl2 ? 'WebGL2 GLSL' : 'Fallback / pending'],
    ['RAM Bandwidth (Read / Write)', io.ram ? `${io.ram.readGbps} / ${io.ram.writeGbps} GB/s` : 'Not run yet', io.ram ? `Copy ${io.ram.copyGbps} GB/s · ${io.ram.latencyNs} ns` : '32 MB typed array'],
    ['SSD / Storage Speed', io.ssd ? `${io.ssd.seqReadMbps} / ${io.ssd.seqWriteMbps} MB/s` : 'Not run yet', io.ssd ? `${io.ssd.backend} · ${io.ssd.random4kIops} IOPS` : 'Browser sandbox'],
    ['Wi-Fi / Network Probe', io.wifi ? `${io.wifi.throughputMbps} Mbps · ${io.wifi.pingMs} ms` : 'Not run yet', io.wifi ? `Jitter ${io.wifi.jitterMs} ms · ${io.wifi.connectionType}` : 'Same-origin RTT'],
  ];

  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, contentW, 6.5, 'F');
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(71, 85, 105);
  doc.text('Test Module', margin + 3, y + 4.4);
  doc.text('Measured Result', margin + 72, y + 4.4);
  doc.text('Notes / Backend', margin + 126, y + 4.4);
  y += 6.5;

  doc.setFont('helvetica', 'normal');
  for (let i = 0; i < rows.length; i++) {
    if (i % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y, contentW, 6.5, 'F');
    }
    doc.setTextColor(14, 29, 48);
    doc.text(rows[i][0], margin + 3, y + 4.4);
    doc.setFont('helvetica', 'bold');
    doc.text(rows[i][1], margin + 72, y + 4.4);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(91, 107, 127);
    doc.text(rows[i][2], margin + 126, y + 4.4);
    y += 6.5;
  }

  y += 7;

  // Best At vs Not Good At
  doc.setTextColor(14, 29, 48);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('Strengths & Weak Spots', margin, y);
  y += 4;

  const boxH = 26;
  doc.setFillColor(240, 253, 244);
  doc.setDrawColor(187, 247, 208);
  doc.roundedRect(margin, y, colW, boxH, 2, 2, 'FD');

  doc.setFillColor(254, 242, 242);
  doc.setDrawColor(254, 202, 202);
  doc.roundedRect(margin + colW + 4, y, colW, boxH, 2, 2, 'FD');

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(21, 128, 61);
  doc.text('BEST AT', margin + 3.5, y + 5.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(7.8);
  cls.bestAt.slice(0, 3).forEach((line, i) => {
    doc.text(`• ${line}`, margin + 3.5, y + 10.8 + i * 5.2, { maxWidth: colW - 7 });
  });

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(185, 28, 28);
  doc.text('NOT GOOD AT / WATCH', margin + colW + 7.5, y + 5.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(7.8);
  cls.notGoodAt.slice(0, 3).forEach((line, i) => {
    doc.text(`• ${line}`, margin + colW + 7.5, y + 10.8 + i * 5.2, { maxWidth: colW - 7 });
  });

  y += boxH + 7;

  // Rigs It Beats + Power Estimate
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(14, 29, 48);
  doc.text('Published Hardware Below This Score ("Rigs It Beats")', margin, y);
  y += 5;

  doc.setFontSize(8.2);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(51, 65, 85);
  const cpuBeatList = cls.beatenCpus.length > 0 ? cls.beatenCpus.map((c) => c.name).join(', ') : 'Entry baseline tier';
  const gpuBeatList = cls.beatenGpus.length > 0 ? cls.beatenGpus.map((g) => g.name).join(', ') : 'Entry baseline tier';
  doc.text(`CPUs outscored: ${cpuBeatList}`, margin, y, { maxWidth: contentW });
  y += 9;
  doc.text(`GPUs outscored: ${gpuBeatList}`, margin, y, { maxWidth: contentW });
  y += 9;

  // Estimated FPS & Power Strip
  doc.setFillColor(244, 247, 251);
  doc.setDrawColor(214, 223, 235);
  doc.roundedRect(margin, y, contentW, 20, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(14, 29, 48);
  doc.text('Estimated Game FPS (Rule-Based)', margin + 4, y + 6);
  doc.text('Power & PSU Guidance', margin + 108, y + 6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  const fpsStr = cls.gameFpsEstimates.map((f) => `${f.resolution}: ~${f.estimatedFps} FPS`).join('  ·  ');
  doc.text(fpsStr, margin + 4, y + 13);
  doc.text(
    `~${cls.powerEstimate.estLoadWatts}W load · Rec PSU ${cls.powerEstimate.recommendedPsuW}W · ~$${cls.powerEstimate.estAnnualCostUsd}/yr`,
    margin + 108,
    y + 13,
  );

  y += 28;

  // Upgrade Recommendations
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(14, 29, 48);
  doc.text('Rule-Based Upgrade Insights (No AI)', margin, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(51, 65, 85);
  cls.upgradeTips.slice(0, 4).forEach((tip) => {
    doc.text(`• ${tip}`, margin, y, { maxWidth: contentW });
    y += 5.5;
  });

  // Clean Footer (no watermark anywhere)
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, 281, pageW - margin, 281);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'CorePulse v0.3 · Free & Open Source (MIT License, Copyright 2026 Kartiik) · github.com/Kartiik-Star/CorePulse',
    margin,
    286,
  );
  doc.text('Deterministic Algorithm · No AI · Zero Tracking', pageW - margin, 286, { align: 'right' });

  const dateSlug = new Date().toISOString().slice(0, 10);
  doc.save(`CorePulse-v0.3-Report-${dateSlug}.pdf`);
}
