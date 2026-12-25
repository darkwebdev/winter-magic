import type { SceneLayout } from '../scene/layout';
import { clamp01, type Ctx } from './draw';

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

const STEP = 2;

export class Aurora {
  palette = 0;
  private colors = structuredClone(PALETTES[0]);
  private strip: HTMLCanvasElement | null = null;
  /** Flow clock, sped up while boosted so motion never jumps. */
  private flow = 0;
  private pulse = 0;

  nextPalette(): void {
    this.palette = (this.palette + 1) % PALETTES.length;
    this.pulse = 1;
  }

  update(dt: number, boost: number, reduced: boolean): void {
    this.flow += dt * (reduced ? 0.12 : 0.45) * (1 + boost * 1.4 + this.pulse * 1.2);
    this.pulse = Math.max(0, this.pulse - dt / 2.5);
    const k = 1 - Math.exp(-dt * 2.2);
    PALETTES[this.palette].forEach((target, i) => target.forEach((v, c) => {
      this.colors[i][c] += (v - this.colors[i][c]) * k;
    }));
  }

  /** Lower edge of a ribbon at normalized x, or null outside it. */
  private edge(r: Ribbon, nx: number): number | null {
    const u = (nx - r.x0) / (r.x1 - r.x0);
    if (u <= 0 || u >= 1) return null;
    return r.y0 + (r.y1 - r.y0) * u
      + Math.sin(u * 7 + r.phase + this.flow * 0.55) * 0.045
      + Math.sin(u * 15 - r.phase - this.flow * 0.8) * 0.014;
  }

  hit(l: SceneLayout, x: number, y: number): boolean {
    const pad = 22 / l.horizon;
    const ny = y / l.horizon;
    return (l.tall ? TALL : WIDE).some((r) => {
      const e = this.edge(r, x / l.w);
      return e !== null && ny < e + pad && ny > e - r.height - pad;
    });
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
        const e = this.edge(r, nx);
        if (e === null) continue;
        const u = (nx - r.x0) / (r.x1 - r.x0);
        const rays = 0.62
          + 0.24 * Math.sin(u * 38 + r.phase * 3 + this.flow * 1.1)
          + 0.14 * Math.sin(u * 91 - this.flow * 1.7);
        const ends = clamp01(u / 0.22) * clamp01((1 - u) / 0.18);
        const height = r.height * (0.72 + 0.4 * rays) * (1 + boost * 0.22) * horizon;
        ctx.globalAlpha = clamp01(ends * rays * r.strength * power);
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
