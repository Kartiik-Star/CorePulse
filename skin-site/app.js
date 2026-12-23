import { SITE_CONFIG } from './config.js';
import {
  ALL_SENSOR_KEYS,
  SENSOR_GROUPS,
  SENSOR_PRESETS,
  SKIN_TEMPLATES,
  STARTER_COMMUNITY_SKINS,
} from './skins.js';

const PENDING_KEY = 'corepulse.skins.pending';
const APPROVED_KEY = 'corepulse.skins.approvedLocal';
const HEX_RE = /^#[0-9a-fA-F]{6}$/;

const MOCK_TELEMETRY = {
  idle: {
    cpuTemp: '39°C', cpuTjDelta: '61°', cpuUsage: '6%', cpuClock: '3.6G', cpuEffectiveClock: '2.1G',
    cpuPower: '28W', cpuVoltage: '0.892V', cpuThrottle: 'NO',
    gpuTemp: '36°C', gpuHotspot: '44°C', gpuMemTemp: '46°C', gpuUsage: '3%', gpuClock: '420',
    gpuMemClock: '810', gpuPower: '16W', gpuVoltage: '710', gpuVram: '1.2G',
    fps: '—', fpsLow1: '—', fpsLow01: '—', frameTime: '—', frameTimeMax: '—', renderApi: 'Desktop',
    ram: '9/32G', ramSpeed: 'DDR5-6000', ramLatency: '58ns', pcieLink: 'PCIe 4.0×16', bottleneck: 'Idle',
    totalPower: '76W', fanRpm: '820', vrmTemp: '41°C', storageTemp: '34°C', diskIo: '18MB/s', netPing: '11ms', battery: '94%',
  },
  gaming: {
    cpuTemp: '68°C', cpuTjDelta: '32°', cpuUsage: '54%', cpuClock: '5.3G', cpuEffectiveClock: '5.1G',
    cpuPower: '118W', cpuVoltage: '1.214V', cpuThrottle: 'NO',
    gpuTemp: '67°C', gpuHotspot: '79°C', gpuMemTemp: '82°C', gpuUsage: '97%', gpuClock: '2760',
    gpuMemClock: '10502', gpuPower: '258W', gpuVoltage: '1035', gpuVram: '9.4G',
    fps: '168', fpsLow1: '134', fpsLow01: '109', frameTime: '5.9ms', frameTimeMax: '9.4ms', renderApi: 'DX12',
    ram: '19/32G', ramSpeed: 'DDR5-6000', ramLatency: '61ns', pcieLink: 'PCIe 4.0×16', bottleneck: 'GPU Bound',
    totalPower: '412W', fanRpm: '1860', vrmTemp: '62°C', storageTemp: '45°C', diskIo: '412MB/s', netPing: '18ms', battery: '82%',
  },
  stress: {
    cpuTemp: '86°C', cpuTjDelta: '14°', cpuUsage: '100%', cpuClock: '5.1G', cpuEffectiveClock: '4.9G',
    cpuPower: '232W', cpuVoltage: '1.288V', cpuThrottle: 'NO',
    gpuTemp: '76°C', gpuHotspot: '91°C', gpuMemTemp: '92°C', gpuUsage: '100%', gpuClock: '2640',
    gpuMemClock: '10502', gpuPower: '285W', gpuVoltage: '1065', gpuVram: '11.2G',
    fps: '92', fpsLow1: '78', fpsLow01: '65', frameTime: '10.8ms', frameTimeMax: '14.9ms', renderApi: 'Vulkan',
    ram: '27/32G', ramSpeed: 'DDR5-6000', ramLatency: '64ns', pcieLink: 'PCIe 4.0×16', bottleneck: 'Balanced',
    totalPower: '554W', fanRpm: '2450', vrmTemp: '78°C', storageTemp: '52°C', diskIo: '1180MB/s', netPing: '22ms', battery: '61%',
  },
};

const SHORT_LABEL = {
  cpuTemp: 'PKG', cpuTjDelta: 'TjΔ', cpuUsage: 'LOAD', cpuClock: 'CLK', cpuEffectiveClock: 'EFF',
  cpuPower: 'PWR', cpuVoltage: 'VCOR', cpuThrottle: 'THRT',
  gpuTemp: 'TEMP', gpuHotspot: 'HOT', gpuMemTemp: 'VJNC', gpuUsage: 'LOAD', gpuClock: 'CORE',
  gpuMemClock: 'MEM', gpuPower: 'PWR', gpuVoltage: 'mV', gpuVram: 'VRAM',
  fps: 'FPS', fpsLow1: '1%', fpsLow01: '0.1%', frameTime: 'FT', frameTimeMax: 'MAX', renderApi: 'API',
  ram: 'RAM', ramSpeed: 'SPD', ramLatency: 'LAT', pcieLink: 'BUS', bottleneck: 'LIM',
  totalPower: 'SYSW', fanRpm: 'FAN', vrmTemp: 'VRM', storageTemp: 'SSD', diskIo: 'IO', netPing: 'PING', battery: 'BAT',
};

let currentSkin = structuredClone(STARTER_COMMUNITY_SKINS[0]);
let galleryCategory = 'All';
let loadMode = 'gaming';
let hudPos = { x: 24, y: 24 };
let adminToken = '';
let adminUnlocked = false;
let toastTimer = null;

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2800);
}

function hexToRgb(hex) {
  const clean = HEX_RE.test(hex) ? hex.slice(1) : '0A1320';
  return `${parseInt(clean.slice(0, 2), 16)}, ${parseInt(clean.slice(2, 4), 16)}, ${parseInt(clean.slice(4, 6), 16)}`;
}

function fontStack(fam) {
  if (fam === 'sans') return "'Plus Jakarta Sans', system-ui, sans-serif";
  if (fam === 'system-mono') return 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  return "'JetBrains Mono', ui-monospace, monospace";
}

function sanitizeSkin(input) {
  if (!input || typeof input !== 'object') return null;
  if (input.format && input.format !== 'corepulse-skin') return null;
  const s = (v, fb, max) => (typeof v === 'string' ? v.replace(/[<>"'`]/g, '').trim().slice(0, max) || fb : fb);
  const h = (v, fb) => (typeof v === 'string' && HEX_RE.test(v) ? v.toUpperCase() : fb);
  return {
    format: 'corepulse-skin',
    schemaVersion: 1,
    id: s(input.id, `skin-${Date.now().toString(36)}`, 48).toLowerCase().replace(/[^a-z0-9-_]/g, '-'),
    name: s(input.name, 'Custom Skin', 40),
    author: s(input.author, 'Community Creator', 40),
    version: s(input.version, '1.0.0', 16),
    category: s(input.category, 'Gaming', 24),
    description: s(input.description, 'Custom CorePulse overlay skin.', 160),
    headerTitle: s(input.headerTitle, 'COREPULSE', 22),
    layout: ['stacked', 'bar', 'compact', 'graph', 'pill', 'grid', 'ticker'].includes(input.layout) ? input.layout : 'grid',
    fontFamily: ['mono', 'system-mono', 'sans'].includes(input.fontFamily) ? input.fontFamily : 'mono',
    fontScale: ['compact', 'standard', 'large'].includes(input.fontScale) ? input.fontScale : 'standard',
    paddingScale: ['tight', 'normal', 'comfortable'].includes(input.paddingScale) ? input.paddingScale : 'normal',
    bgColor: h(input.bgColor, '#0A1320'),
    borderColor: h(input.borderColor, '#2B425E'),
    accentColor: h(input.accentColor, '#38BDF8'),
    labelColor: h(input.labelColor, '#94A3B8'),
    valueColor: h(input.valueColor, '#F1F5F9'),
    opacityPct: Math.max(20, Math.min(100, Math.round(Number(input.opacityPct) || 88))),
    borderRadius: Math.max(0, Math.min(24, Math.round(Number(input.borderRadius) || 10))),
    borderWidth: Math.max(0, Math.min(3, Math.round(Number(input.borderWidth) ?? 1))),
    borderStyle: ['solid', 'dashed', 'none'].includes(input.borderStyle) ? input.borderStyle : 'solid',
    backdropBlur: Boolean(input.backdropBlur),
    glowStrength: Math.max(0, Math.min(20, Math.round(Number(input.glowStrength) || 0))),
    activeItems: Array.isArray(input.activeItems)
      ? input.activeItems.filter((k) => ALL_SENSOR_KEYS.includes(k))
      : [...SENSOR_PRESETS.reviewer],
  };
}

function downloadSkin(skin) {
  const clean = sanitizeSkin(skin);
  const slug = clean.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'corepulse-skin';
  const blob = new Blob([JSON.stringify(clean, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug}.cpskin.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast(`Downloaded ${slug}.cpskin.json`);
}

function loadLocalArray(key) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function getApprovedSkins() {
  const localApproved = loadLocalArray(APPROVED_KEY);
  let remoteApproved = [];
  if (SITE_CONFIG.submissionApiUrl) {
    try {
      const resp = await fetch(`${SITE_CONFIG.submissionApiUrl.replace(/\/$/, '')}/approved`);
      const data = await resp.json();
      if (Array.isArray(data.skins)) remoteApproved = data.skins;
    } catch {
      // Fallback gracefully to starter skins
    }
  }
  return [...remoteApproved, ...localApproved, ...STARTER_COMMUNITY_SKINS];
}

function applyHudBoxStyle(el, skin) {
  const padMap = { tight: '6px 9px', normal: '10px 13px', comfortable: '14px 16px' };
  const fontMap = { compact: '10px', standard: '11.5px', large: '13.5px' };
  el.style.backgroundColor = `rgba(${hexToRgb(skin.bgColor)}, ${skin.opacityPct / 100})`;
  el.style.borderColor = skin.borderColor;
  el.style.borderWidth = skin.borderStyle === 'none' ? '0px' : `${skin.borderWidth}px`;
  el.style.borderStyle = skin.borderStyle;
  el.style.borderRadius = skin.layout === 'pill' ? '9999px' : `${skin.borderRadius}px`;
  el.style.fontFamily = fontStack(skin.fontFamily);
  el.style.fontSize = fontMap[skin.fontScale] || '11.5px';
  el.style.padding = padMap[skin.paddingScale] || '10px 13px';
  el.style.backdropFilter = skin.backdropBlur ? 'blur(8px)' : 'none';
  el.style.boxShadow = skin.glowStrength > 0 ? `0 0 ${skin.glowStrength * 2}px ${skin.accentColor}55` : '0 8px 24px rgba(0,0,0,0.3)';
}

function renderMiniHudHtml(skin) {
  const t = MOCK_TELEMETRY.gaming;
  const bg = `rgba(${hexToRgb(skin.bgColor)}, ${skin.opacityPct / 100})`;
  const brd = skin.borderStyle === 'none' ? 'none' : `${skin.borderWidth}px ${skin.borderStyle} ${skin.borderColor}`;
  const rad = skin.layout === 'pill' ? '999px' : `${Math.min(14, skin.borderRadius)}px`;
  const glow = skin.glowStrength > 0 ? `box-shadow:0 0 ${skin.glowStrength * 1.4}px ${skin.accentColor}66;` : '';
  const hdr = `<div style="color:${skin.accentColor};font-weight:700;font-size:8.5px;letter-spacing:0.08em;padding-bottom:3px;margin-bottom:4px;border-bottom:1px solid ${skin.borderColor}66;display:flex;justify-content:space-between;gap:8px"><span>${esc(skin.headerTitle)}</span><span style="opacity:.7">${esc(skin.layout.toUpperCase())}</span></div>`;

  let body = '';
  if (skin.layout === 'bar' || skin.layout === 'pill') {
    body = `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;white-space:nowrap;font-size:9.5px">
      <span><span style="color:${skin.labelColor}">CPU</span> <strong style="color:${skin.valueColor}">${t.cpuTemp}</strong></span>
      <span style="opacity:.3">|</span>
      <span><span style="color:${skin.labelColor}">GPU</span> <strong style="color:${skin.valueColor}">${t.gpuTemp}</strong></span>
      <span style="opacity:.3">|</span>
      <span><strong style="color:${skin.accentColor}">${t.fps}</strong> <span style="color:${skin.labelColor}">FPS</span></span>
    </div>`;
    return `<div class="mini-hud" style="background:${bg};border:${brd};border-radius:${rad};font-family:${fontStack(skin.fontFamily)};${glow};padding:9px 11px">${body}</div>`;
  }
  if (skin.layout === 'ticker') {
    body = `<div style="display:flex;flex-wrap:wrap;gap:4px 9px;font-size:9.2px;align-items:center">
      <span><span style="color:${skin.labelColor}">FPS</span> <strong style="color:${skin.accentColor}">${t.fps}</strong></span>
      <span><span style="color:${skin.labelColor}">1%</span> <strong style="color:${skin.valueColor}">${t.fpsLow1}</strong></span>
      <span><span style="color:${skin.labelColor}">CPU</span> <strong style="color:${skin.valueColor}">${t.cpuTemp}</strong></span>
      <span><span style="color:${skin.labelColor}">GPU</span> <strong style="color:${skin.valueColor}">${t.gpuTemp}</strong></span>
      <span><span style="color:${skin.labelColor}">PING</span> <strong style="color:${skin.valueColor}">${t.netPing}</strong></span>
    </div>`;
    return `<div class="mini-hud" style="background:${bg};border:${brd};border-radius:${rad};font-family:${fontStack(skin.fontFamily)};${glow}">${hdr}${body}</div>`;
  }
  if (skin.layout === 'compact') {
    body = `<div style="display:flex;flex-direction:column;gap:2px;font-size:9.5px">
      <div style="display:flex;justify-content:space-between;gap:16px"><span style="color:${skin.labelColor}">CPU</span><strong style="color:${skin.valueColor}">${t.cpuTemp} · ${t.cpuUsage}</strong></div>
      <div style="display:flex;justify-content:space-between;gap:16px"><span style="color:${skin.labelColor}">GPU</span><strong style="color:${skin.valueColor}">${t.gpuTemp} · ${t.gpuUsage}</strong></div>
      <div style="display:flex;justify-content:space-between;gap:16px"><span style="color:${skin.labelColor}">FPS</span><strong style="color:${skin.accentColor}">${t.fps} / ${t.fpsLow1}</strong></div>
    </div>`;
    return `<div class="mini-hud" style="max-width:155px;align-self:flex-end;margin-right:auto;background:${bg};border:${brd};border-radius:${rad};font-family:${fontStack(skin.fontFamily)};${glow}">${hdr}${body}</div>`;
  }
  if (skin.layout === 'stacked') {
    const rows = [
      ['CPU', `${t.cpuTemp} · ${t.cpuUsage}`],
      ['GPU', `${t.gpuTemp} · ${t.gpuPower}`],
      ['FPS', `${t.fps} (1% ${t.fpsLow1})`],
    ];
    body = rows
      .map(([k, v]) => `<div style="display:flex;justify-content:space-between;gap:12px;line-height:1.45"><span style="color:${skin.labelColor}">${k}</span><strong style="color:${skin.valueColor}">${v}</strong></div>`)
      .join('');
    return `<div class="mini-hud" style="max-width:210px;background:${bg};border:${brd};border-radius:${rad};font-family:${fontStack(skin.fontFamily)};${glow}">${hdr}${body}</div>`;
  }
  if (skin.layout === 'graph') {
    body = `<div style="display:flex;justify-content:space-between;font-size:9px;margin-bottom:4px">
        <span><span style="color:${skin.labelColor}">FPS</span> <strong style="color:${skin.valueColor}">${t.fps}</strong></span>
        <span><span style="color:${skin.labelColor}">FT</span> <strong style="color:${skin.accentColor}">${t.frameTime}</strong></span>
        <span><span style="color:${skin.labelColor}">CPU</span> <strong style="color:${skin.valueColor}">${t.cpuTemp}</strong></span>
      </div>
      <svg viewBox="0 0 180 28" style="width:100%;height:28px;display:block" aria-hidden="true">
        <path d="M0 19 L18 15 L36 20 L54 11 L72 16 L90 8 L108 17 L126 12 L144 19 L162 9 L180 14" fill="none" stroke="${skin.accentColor}" stroke-width="2" stroke-linejoin="round"/>
      </svg>`;
    return `<div class="mini-hud" style="background:${bg};border:${brd};border-radius:${rad};font-family:${fontStack(skin.fontFamily)};${glow}">${hdr}${body}</div>`;
  }
  // Default: 'grid' 2x3 deck
  const rows = [
    ['CPU', t.cpuTemp],
    ['GPU', t.gpuTemp],
    ['PWR', t.gpuPower],
    ['VRAM', t.gpuVram],
    ['FPS', t.fps],
    ['1%', t.fpsLow1],
  ];
  return `
    <div class="mini-hud" style="background:${bg};border:${brd};border-radius:${rad};font-family:${fontStack(skin.fontFamily)};${glow}">
      ${hdr}
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:2px 12px">
        ${rows.map(([k, v]) => `<div style="display:flex;justify-content:space-between"><span style="color:${skin.labelColor}">${k}</span><strong style="color:${skin.valueColor}">${v}</strong></div>`).join('')}
      </div>
    </div>`;
}

function renderCardGrid(container, list, isPending = false) {
  if (!list.length) {
    container.innerHTML = `<div class="card"><p class="meta-line" style="margin:0">${isPending ? 'No pending submissions in the review queue.' : 'No skins match this filter yet.'}</p></div>`;
    return;
  }
  container.innerHTML = list
    .map(
      (skin) => `
      <article class="card">
        <div class="mini-stage">${renderMiniHudHtml(skin)}</div>
        <div>
          <div style="font-weight:700;font-size:14px">${esc(skin.name)}</div>
          <div class="meta-line">by ${esc(skin.author)} · ${esc(skin.category || 'Custom')} · v${esc(skin.version)}</div>
          <p class="meta-line" style="margin:6px 0 0">${esc(skin.description)}</p>
        </div>
        <div class="card-actions">
          ${
            isPending
              ? `
                <button type="button" class="btn ok sm" data-approve="${esc(skin.id)}">Approve</button>
                <button type="button" class="btn danger sm" data-reject="${esc(skin.id)}">Reject</button>
                <button type="button" class="btn sm" data-dl="${esc(skin.id)}">JSON</button>
              `
              : `
                <button type="button" class="btn primary sm" data-load="${esc(skin.id)}">Customize</button>
                <button type="button" class="btn sm" data-dl="${esc(skin.id)}">Download</button>
              `
          }
        </div>
      </article>`,
    )
    .join('');

  container.querySelectorAll('[data-load]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const target = list.find((s) => s.id === btn.dataset.load);
      if (target) {
        currentSkin = structuredClone(target);
        syncFormFromSkin();
        renderStageHud();
        renderSensorEditor();
        switchView('builder');
        showToast(`Loaded "${target.name}" in Skin Builder`);
      }
    }),
  );

  container.querySelectorAll('[data-dl]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const target = list.find((s) => s.id === btn.dataset.dl);
      if (target) downloadSkin(target);
    }),
  );

  if (isPending) {
    container.querySelectorAll('[data-approve]').forEach((btn) =>
      btn.addEventListener('click', () => decidePending(btn.dataset.approve, 'approve')),
    );
    container.querySelectorAll('[data-reject]').forEach((btn) =>
      btn.addEventListener('click', () => decidePending(btn.dataset.reject, 'reject')),
    );
  }
}

async function renderGallery() {
  const all = await getApprovedSkins();
  const filtered = galleryCategory === 'All' ? all : all.filter((s) => (s.category || '').toLowerCase() === galleryCategory.toLowerCase());
  document.getElementById('galleryCount').textContent = `${filtered.length} approved skins · Ready to download & import into CorePulse v0.3.`;
  renderCardGrid(document.getElementById('galleryGrid'), filtered, false);
}

function renderTemplates() {
  renderCardGrid(document.getElementById('templatesGrid'), SKIN_TEMPLATES, false);
}

function renderStageHud() {
  const hud = document.getElementById('stageHud');
  const t = MOCK_TELEMETRY[loadMode];
  const active = currentSkin.activeItems || [];
  applyHudBoxStyle(hud, currentSkin);
  hud.style.left = `${hudPos.x}px`;
  hud.style.top = `${hudPos.y}px`;
  document.getElementById('stagePos').textContent = `POS (${hudPos.x}, ${hudPos.y}) · Drag HUD to move`;
  document.getElementById('stageCount').textContent = `${active.length} / ${ALL_SENSOR_KEYS.length} Sensors`;

  const headerHtml = `<div style="display:flex;justify-content:space-between;gap:14px;color:${currentSkin.accentColor};font-weight:700;font-size:0.85em;letter-spacing:0.08em;padding-bottom:4px;margin-bottom:6px;border-bottom:1px solid ${currentSkin.borderColor}66"><span>${esc(currentSkin.headerTitle)}</span><span style="opacity:0.75;font-weight:500">${esc(currentSkin.name)}</span></div>`;

  let bodyHtml = '';
  if (active.length === 0) {
    bodyHtml = `<span style="color:${currentSkin.labelColor}">Enable sensors below</span>`;
  } else if (['ticker', 'bar', 'pill'].includes(currentSkin.layout)) {
    bodyHtml = `<div class="hud-ticker">${active
      .filter((k) => k !== 'frameGraph')
      .map((k) => `<span><span style="color:${currentSkin.labelColor}">${SHORT_LABEL[k]}</span> <strong style="color:${currentSkin.valueColor}">${t[k] || '—'}</strong></span>`)
      .join('')}</div>`;
  } else if (currentSkin.layout === 'stacked' || currentSkin.layout === 'compact') {
    bodyHtml = active
      .filter((k) => k !== 'frameGraph')
      .map((k) => `<div class="hud-row"><span style="color:${currentSkin.labelColor}">${SHORT_LABEL[k]}</span><strong style="color:${currentSkin.valueColor}">${t[k] || '—'}</strong></div>`)
      .join('');
  } else {
    bodyHtml = `<div class="hud-grid">${SENSOR_GROUPS.map((g) => {
      const grpKeys = g.items.map(([k]) => k).filter((k) => active.includes(k) && k !== 'frameGraph');
      if (!grpKeys.length) return '';
      return `<div><div style="color:${currentSkin.accentColor};font-size:0.8em;font-weight:700;margin-bottom:3px">${esc(g.title.split(' ')[0].toUpperCase())}</div>${grpKeys
        .map((k) => `<div class="hud-row"><span style="color:${currentSkin.labelColor}">${SHORT_LABEL[k]}</span><strong style="color:${currentSkin.valueColor}">${t[k] || '—'}</strong></div>`)
        .join('')}</div>`;
    }).join('')}</div>`;
  }

  const graphHtml = active.includes('frameGraph')
    ? `<div style="margin-top:8px;padding-top:6px;border-top:1px solid ${currentSkin.borderColor}55"><svg viewBox="0 0 180 26" style="width:100%;height:26px;display:block"><path d="M0 16 L18 14 L36 18 L54 11 L72 15 L90 9 L108 16 L126 12 L144 17 L162 10 L180 13" fill="none" stroke="${currentSkin.accentColor}" stroke-width="1.8"/></svg></div>`
    : '';

  hud.innerHTML = `${headerHtml}${bodyHtml}${graphHtml}`;
  const jsonText = JSON.stringify(sanitizeSkin(currentSkin), null, 2);
  document.getElementById('jsonPreview').textContent = jsonText;
  document.getElementById('submitJsonPreview').textContent = jsonText;
  const issueBody = [
    `**Skin Name:** ${currentSkin.name}`,
    `**Author:** ${currentSkin.author}`,
    `**Category:** ${currentSkin.category || 'Custom'}`,
    `**Description:** ${currentSkin.description || 'Custom CorePulse overlay skin.'}`,
    '',
    '### Community Rules Confirmation',
    '- [x] No NSFW, explicit, suggestive, or inappropriate/weird anime themes.',
    '- [x] No racism, hate speech, slurs, harassment, or offensive names/titles.',
    '- [x] No spam, ads, scam links, or impersonation.',
    '- [x] Pure declarative `.cpskin.json` only (zero scripts/HTML) — MIT License.',
    '',
    '```json',
    jsonText,
    '```',
  ].join('\n');
  const issueUrl = `${SITE_CONFIG.skinsRepo}/issues/new?labels=${encodeURIComponent('skin-submission,pending-review')}&title=${encodeURIComponent(`[Skin Submission] ${currentSkin.name}`)}&body=${encodeURIComponent(issueBody)}`;
  document.getElementById('btnSubGithub').href = issueUrl;
}

function renderSensorEditor() {
  const host = document.getElementById('sensorEditor');
  const active = new Set(currentSkin.activeItems || []);
  host.innerHTML = SENSOR_GROUPS.map(
    (g) => `
      <div>
        <div class="meta-line" style="font-weight:700;margin-bottom:4px">${esc(g.title)}</div>
        <div class="sensor-wrap">
          ${g.items
            .map(([k, lbl]) => `<button type="button" class="sensor-chip ${active.has(k) ? 'on' : ''}" data-sensor="${k}">${active.has(k) ? '× ' : '+ '}${esc(lbl)}</button>`)
            .join('')}
        </div>
      </div>`,
  ).join('');

  host.querySelectorAll('[data-sensor]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const k = btn.dataset.sensor;
      const set = new Set(currentSkin.activeItems || []);
      if (set.has(k)) set.delete(k);
      else set.add(k);
      currentSkin.activeItems = Array.from(set);
      renderSensorEditor();
      renderStageHud();
    }),
  );
}

const FIELDS = [
  'name', 'author', 'headerTitle', 'version', 'category', 'layout', 'description',
  'bgColor', 'borderColor', 'accentColor', 'labelColor', 'valueColor',
  'fontFamily', 'fontScale', 'paddingScale', 'opacityPct', 'borderRadius',
  'glowStrength', 'borderWidth', 'borderStyle', 'backdropBlur',
];

function syncFormFromSkin() {
  for (const k of FIELDS) {
    const el = document.getElementById(`f-${k}`);
    if (!el) continue;
    if (el.type === 'checkbox') el.checked = Boolean(currentSkin[k]);
    else el.value = currentSkin[k] ?? '';
  }
  document.getElementById('lbl-opacity').textContent = currentSkin.opacityPct;
  document.getElementById('lbl-radius').textContent = currentSkin.borderRadius;
  document.getElementById('lbl-glow').textContent = currentSkin.glowStrength;
}

function bindForm() {
  for (const k of FIELDS) {
    const el = document.getElementById(`f-${k}`);
    if (!el) continue;
    el.addEventListener('input', () => {
      if (el.type === 'checkbox') currentSkin[k] = el.checked;
      else if (el.type === 'range' || k === 'borderWidth') currentSkin[k] = Number(el.value);
      else currentSkin[k] = el.value;
      document.getElementById('lbl-opacity').textContent = currentSkin.opacityPct;
      document.getElementById('lbl-radius').textContent = currentSkin.borderRadius;
      document.getElementById('lbl-glow').textContent = currentSkin.glowStrength;
      renderStageHud();
    });
  }
}

function switchView(view) {
  ['gallery', 'templates', 'builder', 'submit', 'admin'].forEach((v) => {
    document.getElementById(`view-${v}`).classList.toggle('hidden', v !== view);
  });
  document.querySelectorAll('.nav button[data-view]').forEach((b) => {
    b.classList.toggle('active', b.dataset.view === view);
  });
  if (view === 'gallery') renderGallery();
  if (view === 'templates') renderTemplates();
  if (view === 'builder') {
    syncFormFromSkin();
    renderSensorEditor();
    renderStageHud();
  }
  if (view === 'submit') renderStageHud();
  if (view === 'admin' && adminUnlocked) loadPendingQueue();
}

async function submitCurrentSkin() {
  const clean = sanitizeSkin(currentSkin);
  const statusEl = document.getElementById('submitStatus');
  if (SITE_CONFIG.submissionApiUrl) {
    try {
      const resp = await fetch(`${SITE_CONFIG.submissionApiUrl.replace(/\/$/, '')}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(clean),
      });
      if (!resp.ok) throw new Error('Submission failed');
      statusEl.textContent = `Submitted "${clean.name}" for owner review! Only approved skins appear in the gallery.`;
      showToast('Submitted for approval!');
      return;
    } catch {
      statusEl.textContent = 'Live API unreachable — saved to local preview queue instead. You can also use Submit via GitHub Issue.';
    }
  }
  const pending = loadLocalArray(PENDING_KEY);
  pending.unshift({ ...clean, id: `sub-${Date.now().toString(36)}` });
  localStorage.setItem(PENDING_KEY, JSON.stringify(pending.slice(0, 100)));
  statusEl.textContent = `Saved "${clean.name}" to pending review queue. Owner can approve via the secret link or GitHub Issue.`;
  showToast('Added to pending review queue!');
}

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function loadPendingQueue() {
  let pending = loadLocalArray(PENDING_KEY);
  if (SITE_CONFIG.submissionApiUrl && adminToken) {
    try {
      const secretPath = SITE_CONFIG.adminHashRoute.replace(/^#/, '');
      const resp = await fetch(`${SITE_CONFIG.submissionApiUrl.replace(/\/$/, '')}/admin/${secretPath}/queue`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (!resp.ok) throw new Error('Unauthorized');
      const data = await resp.json();
      if (Array.isArray(data.pending)) pending = data.pending;
    } catch {
      showToast('Could not fetch remote queue.');
    }
  }
  renderCardGrid(document.getElementById('pendingGrid'), pending, true);
}

async function decidePending(id, action) {
  if (SITE_CONFIG.submissionApiUrl && adminToken) {
    try {
      const secretPath = SITE_CONFIG.adminHashRoute.replace(/^#/, '');
      await fetch(`${SITE_CONFIG.submissionApiUrl.replace(/\/$/, '')}/admin/${secretPath}/decide`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ id, action }),
      });
      showToast(action === 'approve' ? 'Approved on live gallery!' : 'Submission rejected.');
      loadPendingQueue();
      return;
    } catch {
      showToast('Remote action failed.');
      return;
    }
  }
  const pending = loadLocalArray(PENDING_KEY);
  const target = pending.find((s) => s.id === id);
  localStorage.setItem(PENDING_KEY, JSON.stringify(pending.filter((s) => s.id !== id)));
  if (action === 'approve' && target) {
    const approved = loadLocalArray(APPROVED_KEY);
    approved.unshift(target);
    localStorage.setItem(APPROVED_KEY, JSON.stringify(approved));
    showToast(`Approved "${target.name}" into local gallery!`);
  } else {
    showToast('Submission removed.');
  }
  loadPendingQueue();
}

function setupDrag() {
  const hud = document.getElementById('stageHud');
  const stage = document.getElementById('previewStage');
  let dragging = false;
  let dx = 0;
  let dy = 0;
  hud.addEventListener('pointerdown', (e) => {
    dragging = true;
    const rect = hud.getBoundingClientRect();
    dx = e.clientX - rect.left;
    dy = e.clientY - rect.top;
    hud.setPointerCapture(e.pointerId);
  });
  hud.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const sr = stage.getBoundingClientRect();
    hudPos.x = Math.max(8, Math.min(sr.width - 120, Math.round(e.clientX - sr.left - dx)));
    hudPos.y = Math.max(8, Math.min(sr.height - 80, Math.round(e.clientY - sr.top - dy)));
    hud.style.left = `${hudPos.x}px`;
    hud.style.top = `${hudPos.y}px`;
    document.getElementById('stagePos').textContent = `POS (${hudPos.x}, ${hudPos.y}) · Drag HUD to move`;
  });
  hud.addEventListener('pointerup', () => { dragging = false; });
}

function checkSecretRoute() {
  const h = window.location.hash;
  if (h === SITE_CONFIG.adminHashRoute) {
    switchView('admin');
  } else if (h === '#templates') {
    switchView('templates');
  } else if (h === '#builder') {
    switchView('builder');
  } else if (h === '#submit') {
    switchView('submit');
  } else if (h === '#gallery') {
    switchView('gallery');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('mainRepoLink').href = SITE_CONFIG.mainAppRepo;
  document.querySelectorAll('.nav button[data-view]').forEach((b) =>
    b.addEventListener('click', () => {
      window.location.hash = b.dataset.view;
      switchView(b.dataset.view);
    }),
  );
  document.getElementById('heroOpenBuilder').addEventListener('click', () => switchView('builder'));
  document.getElementById('heroOpenTemplates').addEventListener('click', () => switchView('templates'));

  document.querySelectorAll('#galleryFilters button').forEach((b) =>
    b.addEventListener('click', () => {
      document.querySelectorAll('#galleryFilters button').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      galleryCategory = b.dataset.cat;
      renderGallery();
    }),
  );

  document.querySelectorAll('#loadModeTabs button').forEach((b) =>
    b.addEventListener('click', () => {
      document.querySelectorAll('#loadModeTabs button').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      loadMode = b.dataset.load;
      renderStageHud();
    }),
  );

  document.getElementById('btnToggleBackdrop').addEventListener('click', () => {
    document.getElementById('previewStage').classList.toggle('bright');
  });

  document.querySelectorAll('[data-preset]').forEach((b) =>
    b.addEventListener('click', () => {
      currentSkin.activeItems = [...SENSOR_PRESETS[b.dataset.preset]];
      renderSensorEditor();
      renderStageHud();
    }),
  );

  document.getElementById('btnDownloadSkin').addEventListener('click', () => downloadSkin(currentSkin));
  document.getElementById('btnSubDownload').addEventListener('click', () => downloadSkin(currentSkin));
  document.getElementById('btnCopyJson').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(sanitizeSkin(currentSkin), null, 2));
      showToast('Copied .cpskin.json to clipboard');
    } catch {
      showToast('Clipboard blocked — use Download .cpskin.json instead.');
    }
  });
  document.getElementById('btnImportSkin').addEventListener('click', () => document.getElementById('importInput').click());
  document.getElementById('importInput').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = sanitizeSkin(JSON.parse(await file.text()));
      if (!parsed) throw new Error('Invalid skin');
      currentSkin = parsed;
      syncFormFromSkin();
      renderSensorEditor();
      renderStageHud();
      showToast(`Imported "${parsed.name}"`);
    } catch {
      showToast('Invalid .cpskin.json file.');
    }
  });

  document.getElementById('btnSubmitFromBuilder').addEventListener('click', () => switchView('submit'));
  const checkRulesAgreed = () => {
    const box = document.getElementById('rulesAgree');
    if (box && !box.checked) {
      document.getElementById('submitStatus').textContent = 'Please check the box confirming your skin follows the Community Submission Rules before submitting.';
      showToast('Please agree to the Submission Rules first.');
      return false;
    }
    return true;
  };
  document.getElementById('btnSubGithub').addEventListener('click', (e) => {
    if (!checkRulesAgreed()) e.preventDefault();
  });
  document.getElementById('btnSubQueue').addEventListener('click', () => {
    if (!checkRulesAgreed()) return;
    submitCurrentSkin();
  });

  document.getElementById('btnAdminUnlock').addEventListener('click', async () => {
    const pw = document.getElementById('adminPasswordInput').value;
    const msg = document.getElementById('adminLockMsg');
    if (SITE_CONFIG.submissionApiUrl) {
      adminToken = pw;
      const secretPath = SITE_CONFIG.adminHashRoute.replace(/^#/, '');
      const resp = await fetch(`${SITE_CONFIG.submissionApiUrl.replace(/\/$/, '')}/admin/${secretPath}/queue`, {
        headers: { Authorization: `Bearer ${pw}` },
      }).catch(() => null);
      if (resp && resp.ok) {
        adminUnlocked = true;
        document.getElementById('adminLockBox').classList.add('hidden');
        document.getElementById('adminPanel').classList.remove('hidden');
        loadPendingQueue();
      } else {
        msg.textContent = 'Invalid password or worker endpoint.';
      }
      return;
    }

    if (!SITE_CONFIG.adminPasswordSha256) {
      msg.textContent = 'No password configured yet. Set adminPasswordSha256 in config.js (for local testing) or deploy worker.js (for real security).';
      return;
    }
    const digest = await sha256Hex(pw);
    if (digest === SITE_CONFIG.adminPasswordSha256.toLowerCase()) {
      adminUnlocked = true;
      document.getElementById('adminLockBox').classList.add('hidden');
      document.getElementById('adminPanel').classList.remove('hidden');
      loadPendingQueue();
    } else {
      msg.textContent = 'Incorrect password.';
    }
  });

  document.getElementById('btnAdminLock').addEventListener('click', () => {
    adminUnlocked = false;
    adminToken = '';
    document.getElementById('adminPasswordInput').value = '';
    document.getElementById('adminPanel').classList.add('hidden');
    document.getElementById('adminLockBox').classList.remove('hidden');
  });

  document.getElementById('btnExportApproved').addEventListener('click', () => {
    const approved = loadLocalArray(APPROVED_KEY);
    const blob = new Blob([JSON.stringify(approved, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'approved-skins.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported approved-skins.json');
  });

  bindForm();
  setupDrag();
  initHolidayEffects();
  renderGallery();
  window.addEventListener('hashchange', checkSecretRoute);
  checkSecretRoute();
});

/* Editable Christmas Snow & Twinkling String Lights (zero dependencies) */
function initHolidayEffects() {
  const HOLIDAY_KEY = 'corepulse.skins.holiday';
  const isDec = new Date().getMonth() === 11;
  const defaults = {
    enabled: isDec,
    snowEnabled: true,
    snowIntensity: 48,
    snowSpeed: 1.0,
    snowDrift: 40,
    snowStyle: 'mixed',
    snowSize: 'medium',
    lightsEnabled: true,
    lightsStyle: 'classic',
    greetingText: 'Merry Christmas!',
  };

  let cfg = { ...defaults };
  try {
    const raw = JSON.parse(localStorage.getItem(HOLIDAY_KEY) || 'null');
    if (raw && typeof raw === 'object') {
      cfg = {
        enabled: typeof raw.enabled === 'boolean' ? raw.enabled : defaults.enabled,
        snowEnabled: typeof raw.snowEnabled === 'boolean' ? raw.snowEnabled : defaults.snowEnabled,
        snowIntensity: Math.max(10, Math.min(120, Math.round(Number(raw.snowIntensity) || defaults.snowIntensity))),
        snowSpeed: Math.max(0.3, Math.min(2.5, Number(raw.snowSpeed) || defaults.snowSpeed)),
        snowDrift: Math.max(0, Math.min(100, Math.round(Number(raw.snowDrift ?? defaults.snowDrift)))),
        snowStyle: ['mixed', 'flakes', 'dots'].includes(raw.snowStyle) ? raw.snowStyle : defaults.snowStyle,
        snowSize: ['small', 'medium', 'large'].includes(raw.snowSize) ? raw.snowSize : defaults.snowSize,
        lightsEnabled: typeof raw.lightsEnabled === 'boolean' ? raw.lightsEnabled : defaults.lightsEnabled,
        lightsStyle: ['classic', 'warm', 'icy'].includes(raw.lightsStyle) ? raw.lightsStyle : defaults.lightsStyle,
        greetingText: String(raw.greetingText ?? defaults.greetingText).replace(/[<>]/g, '').trim().slice(0, 48) || defaults.greetingText,
      };
    }
  } catch {
    // Ignore invalid stored config
  }

  const saveCfg = () => {
    try { localStorage.setItem(HOLIDAY_KEY, JSON.stringify(cfg)); } catch {}
  };

  const canvas = document.getElementById('holidaySnowCanvas');
  const ctx = canvas.getContext('2d');
  const lightsBar = document.getElementById('holidayLightsBar');
  const greetingEl = document.getElementById('holidayGreeting');
  const popover = document.getElementById('holidayPopover');
  const triggerBtn = document.getElementById('btnHolidayMenu');
  const closeBtn = document.getElementById('btnHolidayClose');

  const prefersReduced = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const motionScale = prefersReduced ? 0.55 : 1;

  const getRange = (size) => (size === 'small' ? [1.2, 2.8] : size === 'large' ? [3.2, 6.4] : [2.0, 4.4]);
  const getPalette = (style) =>
    style === 'warm'
      ? ['#FDE68A', '#FBBF24', '#FEF3C7', '#F59E0B']
      : style === 'icy'
        ? ['#BAE6FD', '#FFFFFF', '#7DD3FC', '#E0F2FE']
        : ['#EF4444', '#22C55E', '#FBBF24', '#60A5FA'];

  let width = Math.max(window.innerWidth, 1);
  let height = Math.max(window.innerHeight, 1);
  let particles = [];
  let rafId = 0;
  let lastTime = 0;
  let elapsed = 0;

  const makeParticle = (randomY, idx) => {
    const [minR, maxR] = getRange(cfg.snowSize);
    const r = minR + Math.random() * (maxR - minR);
    const ratio = (r - minR) / Math.max(maxR - minR, 0.01);
    const isFlake = cfg.snowStyle === 'flakes' ? true : cfg.snowStyle === 'dots' ? false : idx % 3 === 0;
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -r * 3 - Math.random() * 44,
      r,
      speedBase: 36 + ratio * 58 + Math.random() * 14,
      phase: Math.random() * Math.PI * 2,
      swayFreq: 0.75 + Math.random() * 0.9,
      driftFactor: 0.45 + Math.random() * 0.95,
      alpha: 0.7 + Math.random() * 0.28,
      rot: Math.random() * Math.PI * 2,
      rotBase: (Math.random() - 0.5) * 1.15,
      isFlake,
    };
  };

  const drawFlake = (r) => {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const x2 = Math.cos(a) * r;
      const y2 = Math.sin(a) * r;
      ctx.moveTo(0, 0);
      ctx.lineTo(x2, y2);
      const bl = r * 0.44;
      const bx = x2 * 0.6;
      const by = y2 * 0.6;
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(a + 0.58) * bl, by + Math.sin(a + 0.58) * bl);
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(a - 0.58) * bl, by + Math.sin(a - 0.58) * bl);
    }
    ctx.stroke();
  };

  const resizeCanvas = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(window.innerWidth, 1);
    height = Math.max(window.innerHeight, 1);
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const syncParticlePool = () => {
    const [minR, maxR] = getRange(cfg.snowSize);
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.isFlake = cfg.snowStyle === 'flakes' ? true : cfg.snowStyle === 'dots' ? false : i % 3 === 0;
      if (p.r < minR || p.r > maxR) p.r = minR + Math.random() * (maxR - minR);
    }
    while (particles.length < cfg.snowIntensity) {
      particles.push(makeParticle(true, particles.length));
    }
    if (particles.length > cfg.snowIntensity) {
      particles.length = cfg.snowIntensity;
    }
  };

  const stepSnow = (now) => {
    if (!cfg.enabled || !cfg.snowEnabled) {
      rafId = 0;
      ctx.clearRect(0, 0, width, height);
      return;
    }
    if (!document.hidden) {
      const rawDt = lastTime === 0 ? 1 / 60 : (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      elapsed += dt;
      const speedMul = cfg.snowSpeed * motionScale;
      const driftPx = (cfg.snowDrift / 100) * 44;

      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.y += p.speedBase * speedMul * dt;
        p.x += Math.sin(elapsed * p.swayFreq + p.phase) * driftPx * p.driftFactor * dt;
        p.rot += p.rotBase * speedMul * dt;
        if (p.y > height + p.r * 3) {
          particles[i] = makeParticle(false, i);
          continue;
        }
        if (p.x > width + 24) p.x = -16;
        else if (p.x < -24) p.x = width + 16;

        ctx.save();
        ctx.translate(p.x, p.y);
        if (p.isFlake) {
          ctx.rotate(p.rot);
          ctx.lineCap = 'round';
          ctx.strokeStyle = `rgba(14, 72, 128, ${(p.alpha * 0.28).toFixed(2)})`;
          ctx.lineWidth = Math.max(1.8, p.r * 0.42);
          drawFlake(p.r * 1.55);
          ctx.strokeStyle = `rgba(255, 255, 255, ${p.alpha.toFixed(2)})`;
          ctx.lineWidth = Math.max(1.05, p.r * 0.24);
          drawFlake(p.r * 1.55);
        } else {
          ctx.fillStyle = `rgba(96, 165, 220, ${(p.alpha * 0.32).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(0, 0, p.r + 0.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = `rgba(255, 255, 255, ${p.alpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(0, 0, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }
    rafId = window.requestAnimationFrame(stepSnow);
  };

  let lastLightsKey = '';
  const renderLights = () => {
    const show = cfg.enabled && cfg.lightsEnabled;
    lightsBar.classList.toggle('hidden', !show);
    if (!show) {
      if (lastLightsKey !== 'off') {
        lightsBar.innerHTML = '';
        lastLightsKey = 'off';
      }
      return;
    }
    const w = Math.max(Math.round(lightsBar.getBoundingClientRect().width || window.innerWidth), 320);
    const key = `${w}:${cfg.lightsStyle}`;
    if (key === lastLightsKey) return;
    lastLightsKey = key;

    const colors = getPalette(cfg.lightsStyle);
    const count = Math.max(10, Math.min(34, Math.round(w / 44)));
    const segW = w / count;
    const baseY = 4;
    const sag = 7.5;
    let d = `M 0 ${baseY}`;
    let bulbsHtml = '';
    for (let i = 0; i < count; i++) {
      const xMid = i * segW + segW / 2;
      const x1 = (i + 1) * segW;
      const c = colors[i % colors.length];
      const delay = ((i % 5) * 0.28).toFixed(2);
      d += ` Q ${xMid.toFixed(1)} ${(baseY + sag * 1.45).toFixed(1)} ${x1.toFixed(1)} ${baseY}`;
      bulbsHtml += `<div class="holiday-bulb-wrap" style="left:${xMid.toFixed(1)}px;top:${(baseY + sag - 1.5).toFixed(1)}px"><span class="holiday-bulb-cap"></span><span class="holiday-bulb ${i % 2 === 1 ? 'twinkle-b' : 'twinkle-a'}" style="background:${c};box-shadow:0 0 6px 1px ${c},0 0 14px 3px ${c}99;animation-delay:${delay}s"></span></div>`;
    }
    lightsBar.innerHTML = `<svg width="${w}" height="28" viewBox="0 0 ${w} 28" preserveAspectRatio="none" style="display:block;width:100%;height:100%"><path d="${d}" fill="none" stroke="rgba(148,163,184,0.55)" stroke-width="1.4"/></svg>${bulbsHtml}`;
  };

  const applyHolidayUI = () => {
    triggerBtn.classList.toggle('active', cfg.enabled);
    greetingEl.classList.toggle('hidden', !cfg.enabled || !cfg.greetingText);
    greetingEl.textContent = `❄ ${cfg.greetingText}`;

    document.getElementById('h-enabled').checked = cfg.enabled;
    document.getElementById('h-snowEnabled').checked = cfg.snowEnabled;
    document.getElementById('h-snowIntensity').value = cfg.snowIntensity;
    document.getElementById('h-snowSpeed').value = cfg.snowSpeed;
    document.getElementById('h-snowDrift').value = cfg.snowDrift;
    document.getElementById('h-snowStyle').value = cfg.snowStyle;
    document.getElementById('h-snowSize').value = cfg.snowSize;
    document.getElementById('h-lightsEnabled').checked = cfg.lightsEnabled;
    document.getElementById('h-lightsStyle').value = cfg.lightsStyle;
    document.getElementById('h-greetingText').value = cfg.greetingText;
    document.getElementById('hlbl-density').textContent = String(cfg.snowIntensity);
    document.getElementById('hlbl-speed').textContent = cfg.snowSpeed.toFixed(1);
    document.getElementById('hlbl-drift').textContent = String(cfg.snowDrift);

    renderLights();
    syncParticlePool();
    if (cfg.enabled && cfg.snowEnabled && !rafId) {
      lastTime = 0;
      rafId = window.requestAnimationFrame(stepSnow);
    } else if ((!cfg.enabled || !cfg.snowEnabled) && rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
      ctx.clearRect(0, 0, width, height);
    }
  };

  triggerBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const opening = popover.classList.contains('hidden');
    popover.classList.toggle('hidden', !opening);
    triggerBtn.setAttribute('aria-expanded', String(opening));
  });
  popover.addEventListener('click', (e) => e.stopPropagation());
  closeBtn.addEventListener('click', () => {
    popover.classList.add('hidden');
    triggerBtn.setAttribute('aria-expanded', 'false');
  });
  document.addEventListener('click', () => {
    if (!popover.classList.contains('hidden')) {
      popover.classList.add('hidden');
      triggerBtn.setAttribute('aria-expanded', 'false');
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !popover.classList.contains('hidden')) {
      popover.classList.add('hidden');
      triggerBtn.setAttribute('aria-expanded', 'false');
    }
  });

  ['h-enabled', 'h-snowEnabled', 'h-snowIntensity', 'h-snowSpeed', 'h-snowDrift', 'h-snowStyle', 'h-snowSize', 'h-lightsEnabled', 'h-lightsStyle', 'h-greetingText'].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    const evt = el.type === 'checkbox' || el.tagName === 'SELECT' ? 'change' : 'input';
    el.addEventListener(evt, () => {
      const key = id.slice(2);
      if (el.type === 'checkbox') cfg[key] = el.checked;
      else if (el.type === 'range') cfg[key] = Number(el.value);
      else if (key === 'greetingText') cfg[key] = el.value.replace(/[<>]/g, '').slice(0, 48);
      else cfg[key] = el.value;
      saveCfg();
      applyHolidayUI();
    });
  });

  window.addEventListener('resize', () => {
    const prevW = width;
    const prevH = height;
    resizeCanvas();
    if (prevW > 1 && prevH > 1) {
      const sx = width / prevW;
      const sy = height / prevH;
      for (const p of particles) {
        p.x *= sx;
        p.y *= sy;
      }
    }
    renderLights();
  });
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => renderLights());
    ro.observe(lightsBar);
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) lastTime = 0;
  });

  resizeCanvas();
  applyHolidayUI();
}

