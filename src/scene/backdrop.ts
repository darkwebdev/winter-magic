import { rng } from '../effects/rng';
import type { Box, SceneLayout } from './layout';

/*
 * TEMPORARY authored backdrop: an empty snowy night drawn in code until approved
 * background art is supplied. Sky and land are separate so the aurora sits between.
 */

type Ctx = CanvasRenderingContext2D;

export function drawSky(ctx: Ctx, l: SceneLayout): void {
  const g = ctx.createLinearGradient(0, 0, 0, l.horizon * 1.08);
  g.addColorStop(0, '#0a1147');
  g.addColorStop(0.45, '#14287c');
  g.addColorStop(0.8, '#2b53b4');
  g.addColorStop(1, '#5d8ae0');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, l.w, l.h);

  const r = rng(11);
  const count = Math.round(Math.min(260, (l.w * l.horizon) / 2600));
  for (let i = 0; i < count; i++) {
    const x = r() * l.w;
    const y = Math.pow(r(), 1.3) * l.horizon * 0.95;
    const s = 0.4 + Math.pow(r(), 5) * 1.7;
    ctx.fillStyle = `rgba(226,238,255,${0.3 + r() * 0.6})`;
    ctx.beginPath();
    ctx.arc(x, y, s, 0, 7);
    ctx.fill();
  }
}

interface FirTone { leaf: string; deep: string; snow: string; shade: string }
const TONES: FirTone[] = [
  { leaf: '#3a61bb', deep: '#3358b0', snow: '#6f96e2', shade: '#5a81d2' },
  { leaf: '#264a9f', deep: '#1f3f90', snow: '#8fb0f0', shade: '#6289da' },
  { leaf: '#1c3b86', deep: '#152f72', snow: '#b9cffb', shade: '#7c9fe8' },
];

function fir(ctx: Ctx, x: number, base: number, height: number, tone: FirTone, r: () => number): void {
  const tiers = 7;
  const half = height * (0.25 + r() * 0.05);
  for (let i = tiers - 1; i >= 0; i--) {
    const top = base - height * (1 - (i / tiers) * 0.86);
    const bottom = base - height * (1 - ((i + 1.55) / tiers) * 0.86);
    const wide = half * (0.2 + 0.8 * ((i + 1) / tiers)) * (0.92 + r() * 0.16);
    const drop = (bottom - top) * 0.2;
    const lumps = 3 + Math.floor(i / 2);

    ctx.fillStyle = i % 2 ? tone.leaf : tone.deep;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.quadraticCurveTo(x + wide * 0.35, top + (bottom - top) * 0.62, x + wide, bottom);
    for (let k = 0; k < lumps * 2; k++) {
      const xa = x + wide - ((k + 1) / (lumps * 2)) * wide * 2;
      ctx.quadraticCurveTo(xa + wide / lumps / 2, bottom + drop * (k % 2 ? 0.2 : 1.5), xa, bottom);
    }
    ctx.quadraticCurveTo(x - wide * 0.35, top + (bottom - top) * 0.62, x, top);
    ctx.fill();

    // snow lying on the boughs, with a soft shaded underside
    for (const [fill, dy] of [[tone.shade, drop * 0.55], [tone.snow, 0]] as const) {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.quadraticCurveTo(x + wide * 0.3, top + (bottom - top) * 0.5, x + wide * 0.93, bottom - drop * 0.7 + dy * 0.4);
      const dips = lumps + 1;
      for (let k = 0; k < dips; k++) {
        const xa = x + wide * 0.95 - ((k + 1) / dips) * wide * 1.9;
        const mid = xa + (wide * 1.9) / dips / 2;
        const edge = Math.abs(xa - x) / wide;
        const y = top + (bottom - top) * (0.36 + 0.5 * edge) + dy;
        ctx.quadraticCurveTo(mid, y + drop * (k % 2 ? 1.5 : 0.7), xa, k === dips - 1 ? bottom - drop * 0.3 : y);
      }
      ctx.quadraticCurveTo(x - wide * 0.3, top + (bottom - top) * 0.52, x, top);
      ctx.fill();
    }
  }
}

function drift(ctx: Ctx, l: SceneLayout, y: number, amp: number, phase: number, top: string, bottom: string): void {
  const line = (x: number) =>
    y + Math.sin((x / l.unit) * 2.1 + phase) * amp + Math.sin((x / l.unit) * 4.7 + phase * 2.3) * amp * 0.35;
  const g = ctx.createLinearGradient(0, y - amp, 0, y + l.unit * 0.2);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.beginPath();
  ctx.moveTo(-10, l.h + 10);
  for (let x = -10; x <= l.w + 14; x += 7) ctx.lineTo(x, line(x));
  ctx.lineTo(l.w + 14, l.h + 10);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
}

function shadow(ctx: Ctx, b: Box, spread: number, alpha: number, footY = 0.985): void {
  ctx.save();
  ctx.translate(b.x + b.w * 0.5, b.y + b.h * footY);
  ctx.scale(1, 0.17);
  const r = b.w * spread;
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, `rgba(38,62,150,${alpha})`);
  g.addColorStop(0.55, `rgba(48,76,170,${alpha * 0.6})`);
  g.addColorStop(1, 'rgba(60,90,190,0)');
  ctx.fillStyle = g;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();
}

export function drawLand(ctx: Ctx, l: SceneLayout): void {
  const u = l.unit;
  const r = rng(5);

  // three hazy rows of evergreens, taller toward the edges so the middle stays open
  const rows = [
    { tone: TONES[0], step: 0.075, size: 0.12, y: 0.012 },
    { tone: TONES[1], step: 0.15, size: 0.17, y: 0.03 },
  ];
  for (const row of rows) {
    for (let x = -0.05 * u; x < l.w + 0.05 * u; x += row.step * u * (0.6 + r() * 0.8)) {
      const edge = Math.abs(x / l.w - 0.5) * 2;
      fir(ctx, x, l.horizon + row.y * u, row.size * u * (0.7 + r() * 0.45 + edge * 0.45), row.tone, r);
    }
    const mist = ctx.createLinearGradient(0, l.horizon - 0.14 * u, 0, l.horizon + 0.05 * u);
    mist.addColorStop(0, 'rgba(110,150,235,0)');
    mist.addColorStop(1, 'rgba(130,168,242,0.55)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, l.horizon - 0.14 * u, l.w, 0.2 * u);
  }

  drift(ctx, l, l.horizon + 0.02 * u, 0.016 * u, 0.4, '#a9c2f8', '#86a5ee');
  fir(ctx, l.w - 0.03 * u, l.horizon + 0.09 * u, 0.4 * u, TONES[2], r);
  fir(ctx, l.w - 0.2 * u, l.horizon + 0.05 * u, 0.25 * u, TONES[2], r);
  fir(ctx, 0.0, l.horizon + 0.08 * u, 0.34 * u, TONES[2], r);

  drift(ctx, l, l.horizon + 0.07 * u, 0.026 * u, 2.2, '#c3d5fd', '#8fabf1');
  shadow(ctx, l.boxes.tree, 0.55, 0.5, 0.975);
  // the ground runs on well below the characters on tall screens
  const depth = l.h - l.horizon;
  drift(ctx, l, l.horizon + depth * 0.42, 0.026 * u, 4.4, '#d3e0ff', '#a0b8f5');
  drift(ctx, l, l.horizon + depth * 0.66, 0.028 * u, 1.1, '#dfe8ff', '#aabff7');

  const sparkle = rng(23);
  for (let i = 0; i < 130; i++) {
    const y = l.horizon + depth * (0.2 + 0.8 * sparkle());
    ctx.fillStyle = `rgba(255,255,255,${0.25 + sparkle() * 0.6})`;
    ctx.beginPath();
    ctx.arc(sparkle() * l.w, y, 0.5 + sparkle() * 1.1, 0, 7);
    ctx.fill();
  }

  shadow(ctx, l.boxes.mage, 0.6, 0.55, 0.97);
  shadow(ctx, l.boxes.princess, 0.55, 0.5);
  shadow(ctx, l.boxes.tabby, 0.66, 0.6, 0.97);

  drift(ctx, l, l.h - 0.012 * u, 0.012 * u, 3.1, '#f1f5ff', '#c6d5fc');
}
