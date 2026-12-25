import type { SceneLayout } from '../scene/layout';
import { clamp01, lerp, type Ctx } from './draw';

type RGB = [number, number, number];
/** [lower edge, upper veil] */
export const PALETTES: [RGB, RGB][] = [
  [[60, 240, 170], [140, 70, 240]],
  [[70, 210, 255], [70, 90, 245]],
  [[255, 120, 200], [130, 70, 235]],
  [[255, 205, 110], [235, 80, 150]],
  [[150, 255, 130], [30, 170, 200]],
];

interface Ribbon { x0: number; y0: number; x1: number; y1: number; height: number; phase: number; strength: number }

const WIDE: Ribbon[] = [
  { x0: 0.16, y0: 0.6, x1: 0.98, y1: 0.02, height: 0.36, phase: 0, strength: 1 },
  { x0: 0.24, y0: 0.94, x1: 1.08, y1: 0.4, height: 0.32, phase: 2.4, strength: 0.75 },
  { x0: -0.05, y0: 0.34, x1: 0.5, y1: 0.06, height: 0.26, phase: 4.1, strength: 0.4 },
];
const TALL: Ribbon[] = [
  { x0: 0.1, y0: 0.42, x1: 1.08, y1: 0.08, height: 0.24, phase: 0, strength: 1 },
  { x0: 0.3, y0: 0.68, x1: 1.12, y1: 0.36, height: 0.24, phase: 2.4, strength: 0.75 },
  { x0: -0.08, y0: 0.22, x1: 0.7, y1: 0.04, height: 0.16, phase: 4.1, strength: 0.5 },
];

/**
 * How the ribbons are bent. Heights are in sky heights, down is positive.
 * flat: 0 keeps each ribbon's slope, 1 levels it. arch, sway and wave: one, two and six half-waves.
 */
const BENDS = ['flat', 'drop', 'arch', 'sway', 'wave', 'tall', 'rays'] as const;
type Bend = Record<(typeof BENDS)[number], number>;
const CALM: Bend = { flat: 0, drop: 0, arch: 0, sway: 0, wave: 0, tall: 0, rays: 0 };
export const SHAPES: { id: string; bend: Bend }[] = [
  { id: 'ribbons', bend: CALM },
  { id: 'arch', bend: { ...CALM, flat: 1, drop: 0.17, arch: -0.3 } },
  { id: 'waves', bend: { ...CALM, flat: 0.6, wave: 0.085 } },
  { id: 'curtain', bend: { ...CALM, flat: 0.85, drop: 0.16, tall: 0.75, rays: 1 } },
  { id: 'swirl', bend: { ...CALM, flat: 0.9, drop: 0.04, sway: 0.19 } },
  { id: 'bowl', bend: { ...CALM, flat: 1, drop: -0.1, arch: 0.32 } },
];

/** A bright bump that runs both ways along the ribbons from where a finger touched. */
interface Wave { x: number; age: number }
const WAVE_LIFE = 2.4;
const WAVE_SPEED = 1.05;

const STEP = 1;

export class Aurora {
  palette = 0;
  private colors = structuredClone(PALETTES[0]);
  private strip: HTMLCanvasElement | null = null;
  /** Flow clock, sped up while boosted so motion never jumps. */
  private flow = 0;
  private pulse = 0;
  shape = 0;
  private bend: Bend = { ...CALM };
  private speed: Bend = { ...CALM };
  private waves: Wave[] = [];
  private still = false;

  nextPalette(): void {
    this.palette = (this.palette + 1) % PALETTES.length;
    this.pulse = 1;
  }

  /** A finger at `x` (0..1 across the picture): new colors, a new shape and a wave from there. */
  touch(x: number): void {
    this.nextPalette();
    this.shape = (this.shape + 1) % SHAPES.length;
    this.waves.push({ x, age: 0 });
    if (this.waves.length > 4) this.waves.shift();
  }

  update(dt: number, boost: number, reduced: boolean): void {
    this.flow += dt * (reduced ? 0.12 : 0.45) * (1 + boost * 1.4 + this.pulse * 1.2);
    this.pulse = Math.max(0, this.pulse - dt / 2.5);
    this.still = reduced;
    for (const w of this.waves) w.age += dt;
    this.waves = this.waves.filter((w) => w.age < WAVE_LIFE);
    // a soft spring: ribbons swing a little past their new shape, then settle
    const target = SHAPES[this.shape].bend;
    for (const b of BENDS) {
      if (reduced) {
        this.bend[b] += (target[b] - this.bend[b]) * (1 - Math.exp(-dt * 0.9));
        this.speed[b] = 0;
      } else {
        this.speed[b] += ((target[b] - this.bend[b]) * 20 - this.speed[b] * 5.6) * dt;
        this.bend[b] += this.speed[b] * dt;
      }
    }
    const k = 1 - Math.exp(-dt * 3.2);
    PALETTES[this.palette].forEach((target, i) => target.forEach((v, c) => {
      this.colors[i][c] += (v - this.colors[i][c]) * k;
    }));
  }

  /** Lower edge of a ribbon at normalized x, or null outside it. */
  private edge(r: Ribbon, nx: number, l: SceneLayout): number | null {
    const u = (nx - r.x0) / (r.x1 - r.x0);
    if (u <= 0 || u >= 1) return null;
    const b = this.bend;
    const y = lerp(r.y0 + (r.y1 - r.y0) * u, (r.y0 + r.y1) / 2, b.flat) + b.drop
      + Math.sin(u * Math.PI) * b.arch
      + Math.sin(u * 2 * Math.PI) * b.sway
      + Math.sin(u * 6 * Math.PI + r.phase + this.flow * 0.5) * b.wave
      - (this.still ? 0 : this.crest(nx, l) * 0.1)
      + Math.sin(u * 7 + r.phase + this.flow * 0.55) * 0.045
      + Math.sin(u * 15 - r.phase - this.flow * 0.8) * 0.014;
    // ease off near the ground instead of sinking behind the hills
    return y > 0.85 ? 0.85 + 0.12 * Math.tanh((y - 0.85) / 0.12) : y;
  }

  /** 0..1 strength of the passing waves at normalized x. */
  private crest(nx: number, l: SceneLayout): number {
    let sum = 0;
    for (const w of this.waves) {
      const d = (Math.abs(nx - w.x) * l.w) / l.unit - w.age * WAVE_SPEED;
      sum += Math.exp(-((d / 0.15) ** 2)) * (1 - w.age / WAVE_LIFE);
    }
    return Math.min(1, sum);
  }

  /** The visible band of every ribbon at normalized x, as [top, lower edge] in sky heights. */
  bands(l: SceneLayout, nx: number): [number, number][] {
    return (l.tall ? TALL : WIDE).flatMap((r) => {
      const e = this.edge(r, nx, l);
      return e === null ? [] : [[e - r.height * (1 + this.bend.tall), e] as [number, number]];
    });
  }

  hit(l: SceneLayout, x: number, y: number): boolean {
    const pad = 22 / l.horizon;
    const ny = y / l.horizon;
    return this.bands(l, x / l.w).some(([top, low]) => ny < low + pad && ny > top - pad);
  }

  /** `ctx` belongs to a small canvas that CSS stretches over the scene, which also softens it. */
  draw(ctx: Ctx, l: SceneLayout, boost: number): void {
    const W = ctx.canvas.width;
    const H = ctx.canvas.height;
    ctx.clearRect(0, 0, W, H);
    const strip = this.paintStrip();
    const horizon = (l.horizon / l.h) * H;
    const power = 0.82 + boost * 0.5 + Math.sin(this.pulse * Math.PI) * 0.22;
    ctx.globalCompositeOperation = 'lighter';
    for (const r of l.tall ? TALL : WIDE) {
      for (let px = 0; px < W; px += STEP) {
        const nx = px / W;
        const e = this.edge(r, nx, l);
        if (e === null) continue;
        const u = (nx - r.x0) / (r.x1 - r.x0);
        const crest = this.crest(nx, l) * (this.still ? 0.4 : 1);
        const rays = 0.62
          + (0.24 + this.bend.rays * 0.12) * Math.sin(u * 38 + r.phase * 3 + this.flow * 1.1)
          + 0.14 * Math.sin(u * 91 - this.flow * 1.7);
        const ends = clamp01(u / 0.22) * clamp01((1 - u) / 0.18);
        const height = r.height * (0.72 + 0.4 * rays) * (1 + boost * 0.22 + this.bend.tall + crest * 0.45) * horizon;
        ctx.globalAlpha = clamp01(ends * (rays * r.strength * power + crest * 0.6));
        ctx.drawImage(strip, 0, 0, 1, 64, px, e * horizon - height, STEP, height * 1.06);
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  private paintStrip(): HTMLCanvasElement {
    if (!this.strip) {
      this.strip = document.createElement('canvas');
      this.strip.width = 1;
      this.strip.height = 64;
    }
    const c = this.strip.getContext('2d')!;
    const css = (v: RGB, a: number) => `rgba(${v.map(Math.round).join(',')},${a})`;
    const [low, high] = this.colors;
    const g = c.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, css(high, 0));
    g.addColorStop(0.4, css(high, 0.42));
    g.addColorStop(0.74, css(low, 0.62));
    g.addColorStop(0.9, css(low, 0.95));
    g.addColorStop(1, css(low, 0));
    c.clearRect(0, 0, 1, 64);
    c.fillStyle = g;
    c.fillRect(0, 0, 1, 64);
    return this.strip;
  }
}
