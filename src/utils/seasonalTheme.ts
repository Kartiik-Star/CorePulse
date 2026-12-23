import type { ChristmasConfig, SnowFlakeSize, SnowFlakeStyle, LightsStyle, SeasonalTint } from '../types';

export function isDecemberMonth(date: Date = new Date()): boolean {
  return date.getMonth() === 11;
}

export function createDefaultChristmasConfig(date: Date = new Date()): ChristmasConfig {
  const active = isDecemberMonth(date);
  return {
    enabled: active,
    snowEnabled: true,
    snowIntensity: 48,
    snowSpeed: 1.0,
    snowSize: 'medium',
    snowDrift: 40,
    snowStyle: 'mixed',
    lightsEnabled: true,
    lightsStyle: 'classic',
    paletteTint: 'winter',
    greetingEnabled: true,
    greetingText: 'Merry Christmas!',
  };
}

export const DEFAULT_CHRISTMAS_CONFIG: ChristmasConfig = createDefaultChristmasConfig();

const VALID_SIZES: ReadonlySet<SnowFlakeSize> = new Set(['small', 'medium', 'large']);
const VALID_STYLES: ReadonlySet<SnowFlakeStyle> = new Set(['flakes', 'dots', 'mixed']);
const VALID_LIGHTS: ReadonlySet<LightsStyle> = new Set(['warm', 'classic', 'icy']);
const VALID_TINTS: ReadonlySet<SeasonalTint> = new Set(['none', 'winter', 'festive']);

function clampNum(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

export function sanitizeChristmasConfig(raw: unknown): ChristmasConfig {
  const base = DEFAULT_CHRISTMAS_CONFIG;
  if (!raw || typeof raw !== 'object') return { ...base };
  const input = raw as Partial<ChristmasConfig>;

  const rawGreeting = typeof input.greetingText === 'string' ? input.greetingText : base.greetingText;
  const cleanGreeting = rawGreeting.replace(/[<>]/g, '').trim().slice(0, 48) || base.greetingText;

  return {
    enabled: typeof input.enabled === 'boolean' ? input.enabled : base.enabled,
    snowEnabled: typeof input.snowEnabled === 'boolean' ? input.snowEnabled : base.snowEnabled,
    snowIntensity: Math.round(clampNum(input.snowIntensity, 10, 120, base.snowIntensity)),
    snowSpeed: Number(clampNum(input.snowSpeed, 0.3, 2.5, base.snowSpeed).toFixed(1)),
    snowSize: input.snowSize && VALID_SIZES.has(input.snowSize) ? input.snowSize : base.snowSize,
    snowDrift: Math.round(clampNum(input.snowDrift, 0, 100, base.snowDrift)),
    snowStyle: input.snowStyle && VALID_STYLES.has(input.snowStyle) ? input.snowStyle : base.snowStyle,
    lightsEnabled: typeof input.lightsEnabled === 'boolean' ? input.lightsEnabled : base.lightsEnabled,
    lightsStyle: input.lightsStyle && VALID_LIGHTS.has(input.lightsStyle) ? input.lightsStyle : base.lightsStyle,
    paletteTint: input.paletteTint && VALID_TINTS.has(input.paletteTint) ? input.paletteTint : base.paletteTint,
    greetingEnabled: typeof input.greetingEnabled === 'boolean' ? input.greetingEnabled : base.greetingEnabled,
    greetingText: cleanGreeting,
  };
}

export function getLightBulbColors(style: LightsStyle): string[] {
  switch (style) {
    case 'warm':
      return ['#FDE68A', '#FBBF24', '#FEF3C7', '#F59E0B'];
    case 'icy':
      return ['#BAE6FD', '#FFFFFF', '#7DD3FC', '#E0F2FE'];
    case 'classic':
    default:
      return ['#EF4444', '#22C55E', '#FBBF24', '#60A5FA'];
  }
}

export function getFlakeRadiusRange(size: SnowFlakeSize): [number, number] {
  switch (size) {
    case 'small':
      return [1.2, 2.8];
    case 'large':
      return [3.2, 6.6];
    case 'medium':
    default:
      return [2.0, 4.4];
  }
}

export function getSeasonalBackdropClass(config: ChristmasConfig): string {
  if (!config.enabled || config.paletteTint === 'none') return 'app-canvas-backdrop';
  if (config.paletteTint === 'festive') return 'app-canvas-festive';
  return 'app-canvas-winter';
}
