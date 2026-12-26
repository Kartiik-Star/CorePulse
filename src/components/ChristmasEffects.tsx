import { useEffect, useRef, useState } from 'react';
import type { ChristmasConfig } from '../types';
import { getFlakeRadiusRange, getLightBulbColors } from '../utils/seasonalTheme';

interface SnowParticle {
  x: number;
  y: number;
  r: number;
  speedBase: number;
  phase: number;
  swayFreq: number;
  driftFactor: number;
  alpha: number;
  rot: number;
  rotBase: number;
  isFlake: boolean;
}

function drawCrystalFlake(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3;
    const x2 = Math.cos(angle) * r;
    const y2 = Math.sin(angle) * r;
    ctx.moveTo(0, 0);
    ctx.lineTo(x2, y2);
    const branchLen = r * 0.44;
    const bx = x2 * 0.6;
    const by = y2 * 0.6;
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(angle + 0.58) * branchLen, by + Math.sin(angle + 0.58) * branchLen);
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(angle - 0.58) * branchLen, by + Math.sin(angle - 0.58) * branchLen);
  }
  ctx.stroke();
}

function createParticle(
  width: number,
  height: number,
  minR: number,
  maxR: number,
  snowStyle: ChristmasConfig['snowStyle'],
  startRandomY: boolean,
  idx: number,
): SnowParticle {
  const r = minR + Math.random() * (maxR - minR);
  const ratio = (r - minR) / Math.max(maxR - minR, 0.01);
  const isFlake =
    snowStyle === 'flakes' ? true : snowStyle === 'dots' ? false : idx % 3 === 0;
  return {
    x: Math.random() * Math.max(width, 320),
    y: startRandomY
      ? Math.random() * Math.max(height, 320)
      : -r * 3 - Math.random() * 48,
    r,
    // Pixels per second at snowSpeed = 1.0 (smooth & unmistakable across all viewports)
    speedBase: 36 + ratio * 58 + Math.random() * 14,
    phase: Math.random() * Math.PI * 2,
    swayFreq: 0.75 + Math.random() * 0.9,
    driftFactor: 0.45 + Math.random() * 0.95,
    alpha: 0.68 + Math.random() * 0.3,
    rot: Math.random() * Math.PI * 2,
    rotBase: (Math.random() - 0.5) * 1.15,
    isFlake,
  };
}

interface ChristmasSnowCanvasProps {
  config: ChristmasConfig;
  subtle?: boolean;
}

export function ChristmasSnowCanvas({ config, subtle = false }: ChristmasSnowCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const configRef = useRef<ChristmasConfig>(config);
  const particlesRef = useRef<SnowParticle[]>([]);

  // Keep latest config in a ref so slider tweaks apply live without freezing/resetting flakes
  useEffect(() => {
    const prevStyle = configRef.current.snowStyle;
    const prevSize = configRef.current.snowSize;
    configRef.current = config;

    const particles = particlesRef.current;
    if (particles.length === 0) return;

    const [minR, maxR] = getFlakeRadiusRange(config.snowSize);
    if (prevSize !== config.snowSize || prevStyle !== config.snowStyle) {
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.isFlake =
          config.snowStyle === 'flakes'
            ? true
            : config.snowStyle === 'dots'
              ? false
              : i % 3 === 0;
        const r = minR + Math.random() * (maxR - minR);
        p.r = r;
      }
    }

    const width = window.innerWidth;
    const height = window.innerHeight;
    if (particles.length < config.snowIntensity) {
      for (let i = particles.length; i < config.snowIntensity; i++) {
        particles.push(createParticle(width, height, minR, maxR, config.snowStyle, true, i));
      }
    } else if (particles.length > config.snowIntensity) {
      particles.length = config.snowIntensity;
    }
  }, [config]);

  const active = Boolean(config.enabled && config.snowEnabled);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const motionScale = prefersReduced ? 0.55 : 1;

    let width = Math.max(window.innerWidth, 1);
    let height = Math.max(window.innerHeight, 1);

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextW = Math.max(window.innerWidth, 1);
      const nextH = Math.max(window.innerHeight, 1);
      if (width > 1 && particlesRef.current.length > 0) {
        const sx = nextW / width;
        const sy = nextH / height;
        for (const p of particlesRef.current) {
          p.x *= sx;
          p.y *= sy;
        }
      }
      width = nextW;
      height = nextH;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const initCfg = configRef.current;
    const [initMinR, initMaxR] = getFlakeRadiusRange(initCfg.snowSize);
    particlesRef.current = Array.from({ length: initCfg.snowIntensity }, (_, i) =>
      createParticle(width, height, initMinR, initMaxR, initCfg.snowStyle, true, i),
    );

    let rafId = 0;
    let lastTime = 0;
    let elapsed = 0;

    const onVisibility = () => {
      if (!document.hidden) lastTime = 0;
    };

    const frame = (now: number) => {
      if (!document.hidden) {
        const rawDt = lastTime === 0 ? 1 / 60 : (now - lastTime) / 1000;
        lastTime = now;
        const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
        elapsed += dt;

        const cfg = configRef.current;
        const speedMul = cfg.snowSpeed * motionScale;
        const driftPx = (cfg.snowDrift / 100) * 44;
        const [minR, maxR] = getFlakeRadiusRange(cfg.snowSize);
        const particles = particlesRef.current;

        ctx.clearRect(0, 0, width, height);

        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          p.y += p.speedBase * speedMul * dt;
          p.x += Math.sin(elapsed * p.swayFreq + p.phase) * driftPx * p.driftFactor * dt;
          p.rot += p.rotBase * speedMul * dt;

          if (p.y > height + p.r * 3) {
            particles[i] = createParticle(width, height, minR, maxR, cfg.snowStyle, false, i);
            continue;
          }
          if (p.x > width + 24) p.x = -16;
          else if (p.x < -24) p.x = width + 16;

          ctx.save();
          ctx.translate(p.x, p.y);
          if (p.isFlake) {
            ctx.rotate(p.rot);
            const arm = p.r * 1.55;
            // Subtle cool-blue outer stroke keeps flakes crisp over both light cards and dark navy rail
            ctx.strokeStyle = `rgba(14, 72, 128, ${(p.alpha * 0.28).toFixed(2)})`;
            ctx.lineWidth = Math.max(1.8, p.r * 0.42);
            ctx.lineCap = 'round';
            drawCrystalFlake(ctx, arm);

            ctx.strokeStyle = `rgba(255, 255, 255, ${p.alpha.toFixed(2)})`;
            ctx.lineWidth = Math.max(1.05, p.r * 0.24);
            drawCrystalFlake(ctx, arm);
          } else {
            // Soft sky-tinted outer ring for contrast on white panels
            ctx.fillStyle = `rgba(96, 165, 220, ${(p.alpha * 0.3).toFixed(2)})`;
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

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [active]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      data-testid="christmas-snow-canvas"
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-40 ${subtle ? 'opacity-45' : ''}`}
    />
  );
}

interface ChristmasLightsProps {
  config: ChristmasConfig;
}

export function ChristmasLights({ config }: ChristmasLightsProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [stripWidth, setStripWidth] = useState(1100);

  const visible = Boolean(config.enabled && config.lightsEnabled);

  useEffect(() => {
    if (!visible) return;
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const next = Math.round(el.getBoundingClientRect().width);
      if (next > 0) setStripWidth(next);
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [visible]);

  if (!visible) return null;

  const colors = getLightBulbColors(config.lightsStyle);
  const bulbCount = Math.max(10, Math.min(34, Math.round(stripWidth / 44)));
  const wireH = 28;
  const sag = 7.5;
  const baseCordY = 4;

  // Build cord path and compute exact (x, y) bulb positions hanging directly from the cord
  const segCount = bulbCount;
  const segW = stripWidth / segCount;
  let pathD = `M 0 ${baseCordY}`;
  const bulbs: Array<{ x: number; y: number; color: string; delay: string; alt: boolean }> = [];

  for (let i = 0; i < segCount; i++) {
    const x0 = i * segW;
    const xMid = x0 + segW / 2;
    const x1 = x0 + segW;
    const yDip = baseCordY + sag;
    pathD += ` Q ${xMid.toFixed(1)} ${(baseCordY + sag * 1.45).toFixed(1)} ${x1.toFixed(1)} ${baseCordY}`;
    bulbs.push({
      x: xMid,
      y: yDip,
      color: colors[i % colors.length],
      delay: `${((i % 5) * 0.28).toFixed(2)}s`,
      alt: i % 2 === 1,
    });
  }

  return (
    <div
      ref={containerRef}
      data-testid="christmas-lights"
      aria-hidden="true"
      className="pointer-events-none relative w-full h-[28px] select-none shrink-0 bg-[#0B1726] border-b border-white/10 overflow-hidden"
    >
      <svg
        width={stripWidth}
        height={wireH}
        viewBox={`0 0 ${stripWidth} ${wireH}`}
        className="block w-full h-full"
        preserveAspectRatio="none"
      >
        <path
          d={pathD}
          fill="none"
          stroke="rgba(148,163,184,0.55)"
          strokeWidth="1.4"
        />
      </svg>

      {bulbs.map((b, i) => (
        <div
          key={i}
          className="absolute -translate-x-1/2 flex flex-col items-center"
          style={{ left: `${b.x}px`, top: `${b.y - 1.5}px` }}
        >
          {/* Socket cap */}
          <span className="block w-[5px] h-[3px] rounded-t-[1px] bg-[#334155]" />
          {/* Glowing twinkling bulb */}
          <span
            className={`festive-bulb ${b.alt ? 'festive-bulb-b' : 'festive-bulb-a'} relative block w-[8px] h-[11px] rounded-b-full rounded-t-[2px]`}
            style={{
              backgroundColor: b.color,
              boxShadow: `0 0 6px 1px ${b.color}, 0 0 14px 3px ${b.color}99`,
              animationDelay: b.delay,
            }}
          >
            <span className="absolute left-[1.5px] top-[2px] w-[2px] h-[3.5px] rounded-full bg-white/80" />
          </span>
        </div>
      ))}
    </div>
  );
}
