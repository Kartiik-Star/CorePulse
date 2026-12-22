import type { OverlayItemKey, OverlayLayout } from '../types';

export interface CorePulseSkin {
  format: 'corepulse-skin';
  schemaVersion: 1;
  id: string;
  name: string;
  author: string;
  version: string;
  category?: string;
  description: string;
  headerTitle: string;
  layout: OverlayLayout;
  fontFamily?: 'mono' | 'system-mono' | 'sans';
  paddingScale?: 'tight' | 'normal' | 'comfortable';
  bgColor: string;
  borderColor: string;
  accentColor: string;
  labelColor: string;
  valueColor: string;
  opacityPct: number;
  borderRadius: number;
  borderWidth: number;
  borderStyle?: 'solid' | 'dashed' | 'none';
  backdropBlur?: boolean;
  glowStrength?: number;
  fontScale: 'compact' | 'standard' | 'large';
  activeItems?: OverlayItemKey[];
}

export const SKIN_STORAGE_KEY = 'corepulse.v3.customSkins';
const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const VALID_LAYOUTS: OverlayLayout[] = ['stacked', 'bar', 'compact', 'graph', 'pill', 'grid', 'ticker'];
const VALID_SCALES: CorePulseSkin['fontScale'][] = ['compact', 'standard', 'large'];
const VALID_FONTS: NonNullable<CorePulseSkin['fontFamily']>[] = ['mono', 'system-mono', 'sans'];
const VALID_PADDINGS: NonNullable<CorePulseSkin['paddingScale']>[] = ['tight', 'normal', 'comfortable'];
const VALID_BORDER_STYLES: NonNullable<CorePulseSkin['borderStyle']>[] = ['solid', 'dashed', 'none'];

export const STARTER_SKINS: CorePulseSkin[] = [
  {
    format: 'corepulse-skin',
    schemaVersion: 1,
    id: 'corepulse-slate',
    name: 'CorePulse Slate',
    author: 'CorePulse Team',
    version: '1.0.0',
    category: 'Overclock',
    description: 'Clean dark slate HUD designed for low distraction and crisp tabular alignment.',
    headerTitle: 'COREPULSE',
    layout: 'grid',
    fontFamily: 'mono',
    paddingScale: 'normal',
    bgColor: '#0A1320',
    borderColor: '#2B425E',
    accentColor: '#38BDF8',
    labelColor: '#94A3B8',
    valueColor: '#F1F5F9',
    opacityPct: 88,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: 'solid',
    backdropBlur: true,
    glowStrength: 0,
    fontScale: 'standard',
  },
  {
    format: 'corepulse-skin',
    schemaVersion: 1,
    id: 'afterburner-amber',
    name: 'Afterburner Amber',
    author: 'CorePulse Team',
    version: '1.0.0',
    category: 'Retro',
    description: 'High-contrast orange/amber numeric layout inspired by classic RTSS OSD telemetry.',
    headerTitle: 'OSD TELEMETRY',
    layout: 'stacked',
    fontFamily: 'mono',
    paddingScale: 'normal',
    bgColor: '#09090B',
    borderColor: '#F59E0B',
    accentColor: '#F97316',
    labelColor: '#FBBF24',
    valueColor: '#FFFFFF',
    opacityPct: 82,
    borderRadius: 4,
    borderWidth: 1,
    borderStyle: 'solid',
    backdropBlur: false,
    glowStrength: 0,
    fontScale: 'standard',
  },
  {
    format: 'corepulse-skin',
    schemaVersion: 1,
    id: 'clean-studio-light',
    name: 'Clean Studio Light',
    author: 'CorePulse Team',
    version: '1.0.0',
    category: 'Creator',
    description: 'Crisp minimalist frosted-white bar suited for video editors, streamers, and bright apps.',
    headerTitle: 'STUDIO HUD',
    layout: 'bar',
    fontFamily: 'sans',
    paddingScale: 'normal',
    bgColor: '#F8FAFC',
    borderColor: '#CBD5E1',
    accentColor: '#1652A8',
    labelColor: '#475569',
    valueColor: '#0F172A',
    opacityPct: 92,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'solid',
    backdropBlur: true,
    glowStrength: 0,
    fontScale: 'standard',
  },
  {
    format: 'corepulse-skin',
    schemaVersion: 1,
    id: 'esports-emerald',
    name: 'Esports Emerald',
    author: 'CorePulse Team',
    version: '1.0.0',
    category: 'Gaming',
    description: 'Razor-sharp ultra-compact ticker built for 240Hz+ competitive shooters.',
    headerTitle: 'LIVE FPS',
    layout: 'ticker',
    fontFamily: 'mono',
    paddingScale: 'tight',
    bgColor: '#04140D',
    borderColor: '#10B981',
    accentColor: '#34D399',
    labelColor: '#6EE7B7',
    valueColor: '#ECFDF5',
    opacityPct: 86,
    borderRadius: 6,
    borderWidth: 1,
    borderStyle: 'solid',
    backdropBlur: true,
    glowStrength: 6,
    fontScale: 'compact',
  },
  {
    format: 'corepulse-skin',
    schemaVersion: 1,
    id: 'creator-graphite',
    name: 'Creator Graphite',
    author: 'CorePulse Team',
    version: '1.0.0',
    category: 'Creator',
    description: 'Subtle neutral graphite strip that blends cleanly beside DaVinci, Premiere, or Blender.',
    headerTitle: 'SYSTEM',
    layout: 'graph',
    fontFamily: 'mono',
    paddingScale: 'normal',
    bgColor: '#18181B',
    borderColor: '#3F3F46',
    accentColor: '#A1A1AA',
    labelColor: '#A1A1AA',
    valueColor: '#FAFAFA',
    opacityPct: 88,
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: 'solid',
    backdropBlur: true,
    glowStrength: 0,
    fontScale: 'standard',
  },
  {
    format: 'corepulse-skin',
    schemaVersion: 1,
    id: 'crimson-overclock',
    name: 'Crimson Overclock',
    author: 'CorePulse Team',
    version: '1.0.0',
    category: 'Overclock',
    description: 'Bold dark-carbon telemetry grid with red accent lines for stress testing & OC tuning.',
    headerTitle: 'OC LAB',
    layout: 'grid',
    fontFamily: 'mono',
    paddingScale: 'comfortable',
    bgColor: '#11090C',
    borderColor: '#7F1D1D',
    accentColor: '#F43F5E',
    labelColor: '#FDA4AF',
    valueColor: '#FFF1F2',
    opacityPct: 90,
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: 'solid',
    backdropBlur: true,
    glowStrength: 8,
    fontScale: 'standard',
  },
  {
    format: 'corepulse-skin',
    schemaVersion: 1,
    id: 'nordic-frost',
    name: 'Nordic Frost',
    author: 'CorePulse Team',
    version: '1.0.0',
    category: 'Minimal',
    description: 'Cool low-contrast Nordic slate palette crafted for long coding & gaming sessions.',
    headerTitle: 'FROST',
    layout: 'compact',
    fontFamily: 'sans',
    paddingScale: 'normal',
    bgColor: '#1E2530',
    borderColor: '#4C566A',
    accentColor: '#88C0D0',
    labelColor: '#A5B4C6',
    valueColor: '#ECEFF4',
    opacityPct: 86,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'solid',
    backdropBlur: true,
    glowStrength: 0,
    fontScale: 'standard',
  },
  {
    format: 'corepulse-skin',
    schemaVersion: 1,
    id: 'retro-terminal',
    name: 'Retro CRT Phosphor',
    author: 'CorePulse Team',
    version: '1.0.0',
    category: 'Retro',
    description: 'Classic monochrome green terminal readout with crisp sharp corners.',
    headerTitle: 'MONITOR.EXE',
    layout: 'stacked',
    fontFamily: 'system-mono',
    paddingScale: 'normal',
    bgColor: '#020B04',
    borderColor: '#16A34A',
    accentColor: '#22C55E',
    labelColor: '#4ADE80',
    valueColor: '#DCFCE7',
    opacityPct: 92,
    borderRadius: 0,
    borderWidth: 1,
    borderStyle: 'dashed',
    backdropBlur: false,
    glowStrength: 10,
    fontScale: 'standard',
  },
];

function safeHex(val: unknown, fallback: string): string {
  return typeof val === 'string' && HEX_RE.test(val) ? val.toUpperCase() : fallback;
}

function safeText(val: unknown, fallback: string, maxLen: number): string {
  if (typeof val !== 'string') return fallback;
  return val.replace(/[<>"'`]/g, '').trim().slice(0, maxLen) || fallback;
}

/**
 * Pure declarative skin validator (zero executable scripts/HTML).
 * Safe for importing community-made `.cpskin.json` files from any website.
 */
export function validateAndParseSkin(rawJson: string): { ok: true; skin: CorePulseSkin } | { ok: false; error: string } {
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Invalid JSON file. Expected a valid .cpskin.json theme.' };
  }
  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Skin file must be a JSON object.' };
  }
  if (parsed.format && parsed.format !== 'corepulse-skin') {
    return { ok: false, error: 'Unsupported format. Expected "format": "corepulse-skin".' };
  }

  const layout = VALID_LAYOUTS.includes(parsed.layout as OverlayLayout)
    ? (parsed.layout as OverlayLayout)
    : 'grid';
  const fontScale = VALID_SCALES.includes(parsed.fontScale as CorePulseSkin['fontScale'])
    ? (parsed.fontScale as CorePulseSkin['fontScale'])
    : 'standard';
  const fontFamily = VALID_FONTS.includes(parsed.fontFamily as NonNullable<CorePulseSkin['fontFamily']>)
    ? (parsed.fontFamily as NonNullable<CorePulseSkin['fontFamily']>)
    : 'mono';
  const paddingScale = VALID_PADDINGS.includes(parsed.paddingScale as NonNullable<CorePulseSkin['paddingScale']>)
    ? (parsed.paddingScale as NonNullable<CorePulseSkin['paddingScale']>)
    : 'normal';
  const borderStyle = VALID_BORDER_STYLES.includes(parsed.borderStyle as NonNullable<CorePulseSkin['borderStyle']>)
    ? (parsed.borderStyle as NonNullable<CorePulseSkin['borderStyle']>)
    : 'solid';

  const opacityRaw = Number(parsed.opacityPct);
  const opacityPct = Number.isFinite(opacityRaw) ? Math.max(20, Math.min(100, Math.round(opacityRaw))) : 88;
  const radiusRaw = Number(parsed.borderRadius);
  const borderRadius = Number.isFinite(radiusRaw) ? Math.max(0, Math.min(24, Math.round(radiusRaw))) : 10;
  const bwRaw = Number(parsed.borderWidth);
  const borderWidth = Number.isFinite(bwRaw) ? Math.max(0, Math.min(3, Math.round(bwRaw))) : 1;
  const glowRaw = Number(parsed.glowStrength);
  const glowStrength = Number.isFinite(glowRaw) ? Math.max(0, Math.min(24, Math.round(glowRaw))) : 0;
  const backdropBlur = typeof parsed.backdropBlur === 'boolean' ? parsed.backdropBlur : true;

  const skin: CorePulseSkin = {
    format: 'corepulse-skin',
    schemaVersion: 1,
    id: safeText(parsed.id, `custom-${Date.now()}`, 48).toLowerCase().replace(/[^a-z0-9-_]/g, '-'),
    name: safeText(parsed.name, 'Imported Skin', 40),
    author: safeText(parsed.author, 'Community Creator', 40),
    version: safeText(parsed.version, '1.0.0', 16),
    category: safeText(parsed.category, 'Custom', 24),
    description: safeText(parsed.description, 'Custom CorePulse overlay skin.', 140),
    headerTitle: safeText(parsed.headerTitle, 'COREPULSE', 22),
    layout,
    fontFamily,
    paddingScale,
    bgColor: safeHex(parsed.bgColor, '#0A1320'),
    borderColor: safeHex(parsed.borderColor, '#2B425E'),
    accentColor: safeHex(parsed.accentColor, '#38BDF8'),
    labelColor: safeHex(parsed.labelColor, '#94A3B8'),
    valueColor: safeHex(parsed.valueColor, '#F1F5F9'),
    opacityPct,
    borderRadius,
    borderWidth,
    borderStyle,
    backdropBlur,
    glowStrength,
    fontScale,
  };

  if (Array.isArray(parsed.activeItems)) {
    skin.activeItems = parsed.activeItems.filter((k): k is OverlayItemKey => typeof k === 'string') as OverlayItemKey[];
  }

  return { ok: true, skin };
}

export function loadSavedSkins(): CorePulseSkin[] {
  try {
    const raw = window.localStorage.getItem(SKIN_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: CorePulseSkin[] = [];
    for (const item of parsed) {
      const check = validateAndParseSkin(JSON.stringify(item));
      if (check.ok) out.push(check.skin);
    }
    return out;
  } catch {
    return [];
  }
}

export function saveCustomSkins(skins: CorePulseSkin[]): void {
  try {
    window.localStorage.setItem(SKIN_STORAGE_KEY, JSON.stringify(skins.slice(0, 20)));
  } catch {
    // Ignore quota errors
  }
}

export function downloadSkinFile(skin: CorePulseSkin): void {
  const slug = skin.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'corepulse-skin';
  const blob = new Blob([JSON.stringify(skin, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug}.cpskin.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
