import { at, type Box } from '../scene/layout';
import { BULBS, ORNAMENTS, STAR_TIPS } from '../scene/sprites';
import { clamp01, easeBack, easeInOut, easeOut, flake, glow, hump, lerp, sparkle, star, TAU, type Ctx } from './draw';
import { rng } from './rng';
import type { EffectDef, Frame } from './types';

const WARM = '255,214,120';
const RAINBOW = ['255,90,100', '255,170,70', '255,235,110', '110,240,140', '90,190,255', '190,120,255'];

/** The one way to light the bulbs; idle twinkle and every light effect use it. */
export function lightBulbs(
  f: Pick<Frame, 'back' | 'layout'>,
  color: (i: number, ny: number) => string,
  level: (i: number, ny: number, nx: number) => number,
  size = 1,
): void {
  const b = f.layout.boxes.tree;
  BULBS.forEach((p, i) => {
    const v = level(i, p[1], p[0]);
    if (v <= 0.01) return;
    const { x, y } = at(b, p);
    glow(f.back, x, y, b.w * (0.028 + 0.03 * v) * size, color(i, p[1]), clamp01(v));
  });
}

export function idleTwinkle(f: Pick<Frame, 'back' | 'layout' | 'time' | 'reduced'>): void {
  const speed = f.reduced ? 0.4 : 1;
  lightBulbs(f, () => WARM, (i) => 0.24 + 0.26 * Math.sin(f.time * speed * (0.9 + (i % 5) * 0.16) + i * 2.4));
  glow(f.back, f.layout.star.x, f.layout.star.y, f.layout.boxes.tree.w * 0.17, WARM, 0.32 + 0.08 * Math.sin(f.time * 0.9 * speed));
}

/** Half-width of the foliage at normalized height. */
const girth = (ny: number) => 0.06 + 0.42 * clamp01((ny - 0.08) / 0.78);

let tintCanvas: HTMLCanvasElement | null = null;
function rainbowTree(f: Frame, b: Box, shift: number, alpha: number): void {
  tintCanvas ??= document.createElement('canvas');
  const W = 200;
  const H = Math.round((W * b.h) / b.w);
  if (tintCanvas.width !== W || tintCanvas.height !== H) {
    tintCanvas.width = W;
    tintCanvas.height = H;
  }
  const c = tintCanvas.getContext('2d')!;
  c.globalCompositeOperation = 'copy';
  c.drawImage(f.tree, 0, 0, W, H);
  c.globalCompositeOperation = 'source-in';
  const g = c.createLinearGradient(0, 0, W * 0.5, H);
  for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, `hsl(${(i * 60 + shift) % 360} 95% 62%)`);
  c.fillStyle = g;
  c.fillRect(0, 0, W, H * 0.9);
  f.back.globalAlpha = alpha;
  f.back.drawImage(tintCanvas, b.x, b.y, b.w, b.h);
  f.back.globalAlpha = 1;
}

function giftBox(c: Ctx, x: number, base: number, s: number, open: number, alpha: number): void {
  c.save();
  c.globalAlpha = alpha;
  c.translate(x, base);
  c.lineJoin = 'round';
  c.lineWidth = Math.max(1, s * 0.03);
  c.strokeStyle = '#5b2a12';
  const box = c.createLinearGradient(0, -s * 0.7, 0, 0);
  box.addColorStop(0, '#ffd877');
  box.addColorStop(1, '#d99632');
  c.fillStyle = box;
  c.beginPath();
  c.roundRect(-s * 0.5, -s * 0.7, s, s * 0.7, s * 0.05);
  c.fill();
  c.stroke();
  c.fillStyle = '#d5243a';
  c.fillRect(-s * 0.09, -s * 0.69, s * 0.18, s * 0.68);
  c.translate(-s * 0.56, -s * 0.7);
  c.rotate(-open * 1.05);
  c.fillStyle = '#ffe08d';
  c.beginPath();
  c.roundRect(0, -s * 0.2, s * 1.12, s * 0.21, s * 0.05);
  c.fill();
  c.stroke();
  c.fillStyle = '#d5243a';
  c.fillRect(s * 0.47, -s * 0.19, s * 0.18, s * 0.19);
  for (const side of [-1, 1]) {
    c.beginPath();
    c.ellipse(s * 0.56 + side * s * 0.15, -s * 0.29, s * 0.16, s * 0.09, side * -0.45, 0, TAU);
    c.fill();
    c.stroke();
  }
  c.restore();
}

const rainbow: EffectDef = {
  id: 'rainbow',
  create: () => ({
    duration: 4.4,
    draw(f, age, k) {
      rainbowTree(f, f.layout.boxes.tree, age * (f.reduced ? 20 : 70), 0.42 * k);
      lightBulbs(f, (i) => RAINBOW[(i + Math.floor(age * 1.2)) % 6], () => 0.95 * k, 1.5);
    },
  }),
};

const spiral: EffectDef = {
  id: 'gold-spiral',
  create(density, seed) {
    const r = rng(seed);
    const motes = Array.from({ length: Math.round(150 * density) }, (_, i) => ({
      s: i / Math.round(150 * density), dx: r() - 0.5, dy: r() - 0.5, size: 0.6 + r() * 0.9, phase: r() * TAU,
    }));
    return {
      duration: 4.6,
      draw(f, age, k) {
        const b = f.layout.boxes.tree;
        const head = easeInOut(age / 2.4);
        for (const m of motes) {
          if (m.s > head) continue;
          const ny = 0.9 - m.s * 0.8;
          const a = m.s * TAU * 3.5 + (f.reduced ? 0 : age * 1.1);
          const near = Math.sin(a) * 0.5 + 0.5;
          const x = b.x + b.w * (0.5 + Math.cos(a) * girth(ny) * 1.08 + m.dx * 0.03);
          const y = b.y + b.h * (ny + Math.sin(a) * 0.03 + m.dy * 0.025);
          const twinkle = 0.65 + 0.35 * Math.sin(age * 4 + m.phase);
          sparkle(f.back, x, y, b.w * 0.028 * m.size * (0.6 + near * 0.7), '255,205,90', k * twinkle * (0.12 + 0.88 * near));
        }
        glow(f.back, f.layout.star.x, f.layout.star.y, b.w * 0.34, WARM, k * easeInOut((age - 1.9) / 0.7) * 0.8);
      },
    };
  },
};

const shaken: EffectDef = {
  id: 'snow-shake',
  create(density, seed) {
    const r = rng(seed);
    const clumps = Array.from({ length: Math.round(110 * density) }, () => {
      const ny = 0.14 + r() * 0.68;
      return { nx: 0.5 + (r() * 2 - 1) * girth(ny) * 0.95, ny, delay: r() * 1.4, size: 0.4 + r() * 1.3, sway: r() * TAU, v: Math.floor(r() * 3) };
    });
    return {
      duration: 4.2,
      draw(f, age, k) {
        const b = f.layout.boxes.tree;
        clumps.forEach((c, i) => {
          const t = age - c.delay;
          if (t < 0) return;
          const x = b.x + b.w * c.nx + Math.sin(t * 2.2 + c.sway) * b.w * 0.03;
          const y = b.y + b.h * c.ny + b.h * (0.06 * t + 0.085 * t * t) * (f.reduced ? 0.5 : 1);
          const alpha = k * clamp01(t / 0.15) * clamp01((b.y + b.h * 1.02 - y) / (b.h * 0.12));
          if (i % 4 === 0) flake(f.back, x, y, b.w * 0.022 * (0.7 + c.size), c.v, alpha, t + c.sway);
          else glow(f.back, x, y, b.w * 0.02 * c.size, '235,244,255', alpha);
        });
      },
    };
  },
};

const starburst: EffectDef = {
  id: 'star-burst',
  create(density, seed) {
    const r = rng(seed);
    const n = Math.round(34 * density);
    const stars = Array.from({ length: n }, (_, i) => ({
      a: (i / n) * TAU + r() * 0.2, speed: 0.45 + r() * 0.75, size: 0.6 + r(), delay: r() * 0.25,
      fill: ['#ffd75e', '#fff3c0', '#cfe6ff'][i % 3],
    }));
    return {
      duration: 3.8,
      draw(f, age, k) {
        const { star: s, unit: u } = f.layout;
        glow(f.back, s.x, s.y, u * (0.18 + 0.2 * easeOut(age / 0.6)), WARM, k * (1 - 0.6 * clamp01(age / 2.5)));
        for (const p of stars) {
          const t = clamp01((age - p.delay) / 3.1);
          const d = easeOut(t) * p.speed * u * (f.reduced ? 0.25 : 0.62);
          const x = s.x + Math.cos(p.a) * d;
          const y = s.y + Math.sin(p.a) * d * 0.85 + t * t * u * 0.12;
          star(f.back, x, y, u * 0.021 * p.size, p.fill, k * hump(t, 0.06, 0.5), p.a + age * (f.reduced ? 0 : 1.4));
        }
      },
    };
  },
};

const ornaments: EffectDef = {
  id: 'ornament-bounce',
  create: () => ({
    duration: 4,
    draw(f, age, k) {
      const b = f.layout.boxes.tree;
      const c = f.back;
      ORNAMENTS.forEach(([nx, ny, nr], i) => {
        const t = age - i * 0.1;
        if (t < 0) return;
        const settle = Math.exp(-t * 0.75);
        const hop = Math.abs(Math.sin(t * 4.2)) * settle * k * (f.reduced ? 0.3 : 1);
        const r = nr * b.w;
        const x = b.x + nx * b.w;
        const y = b.y + ny * b.h;
        const scale = 1 + 0.42 * hop;
        glow(c, x, y, r * 2.2, WARM, 0.55 * hop);
        // a magnified copy of the ball always covers the one beneath it
        c.save();
        c.translate(x, y - r * 0.3 * hop);
        c.rotate(Math.sin(t * 5) * 0.16 * settle * k);
        f.balls.draw(c, i, 0, 0, r * scale);
        c.restore();
      });
    },
  }),
};

const pulse: EffectDef = {
  id: 'light-pulse',
  create: () => ({
    duration: 4.8,
    draw(f, age, k) {
      // follows the song when there is one, otherwise a slow heartbeat well under strobe speed
      const beat = f.music ?? Math.pow(0.5 + 0.5 * Math.sin(age * TAU * (f.reduced ? 0.4 : 0.9) - 1.5), 2);
      const v = k * (0.3 + 0.7 * beat);
      lightBulbs(f, (i) => (i % 2 ? '255,190,90' : '255,240,190'), () => v * 0.85, 1 + beat * 0.35);
      const b = f.layout.boxes.tree;
      glow(f.back, b.x + b.w / 2, b.y + b.h * 0.55, b.w * 0.62, '255,180,90', v * 0.3);
      glow(f.back, f.layout.star.x, f.layout.star.y, b.w * 0.3, WARM, v);
    },
  }),
};

const gift: EffectDef = {
  id: 'gift-surprise',
  create(density, seed) {
    const r = rng(seed);
    const bits = Array.from({ length: Math.round(38 * density) }, (_, i) => ({
      vx: (r() - 0.5) * 0.5, vy: 0.55 + r() * 0.5, delay: r() * 1.1, size: 0.6 + r() * 0.8, kind: i % 3, spin: r() * 4 - 2,
    }));
    return {
      duration: 4.8,
      draw(f, age, k) {
        const b = f.layout.boxes.tree;
        const s = b.w * 0.2 * easeBack(age / 0.5);
        const { x, y: base } = f.layout.gift;
        const open = easeBack((age - 0.7) / 0.4) * (age > 0.7 ? 1 : 0);
        glow(f.back, x, base - s * 0.8, b.w * 0.3, WARM, k * open * 0.75);
        giftBox(f.back, x, base, s, open, k);
        for (const p of bits) {
          const t = age - 0.8 - p.delay;
          if (t <= 0) continue;
          const px = x + p.vx * b.h * t * 0.5;
          const py = base - s * 0.8 - b.h * (p.vy * t - 0.36 * t * t) * (f.reduced ? 0.4 : 0.85);
          const alpha = k * hump(t / 2.4, 0.08, 0.4);
          const size = b.w * 0.034 * p.size;
          if (p.kind === 0) star(f.back, px, py, size, '#ffd75e', alpha, t * p.spin);
          else if (p.kind === 1) flake(f.back, px, py, size, 1, alpha, t * p.spin);
          else sparkle(f.back, px, py, size, '255,160,190', alpha);
        }
      },
    };
  },
};

const auroraLink: EffectDef = {
  id: 'aurora-link',
  create(density, seed) {
    const r = rng(seed);
    const motes = Array.from({ length: Math.round(90 * density) }, () => ({ s: r(), off: r() - 0.5, size: 0.5 + r() }));
    return {
      duration: 4.8,
      start: (aurora) => aurora.nextPalette(),
      draw(f, age, k) {
        const { star: s, sky, boxes: { tree: b } } = f.layout;
        f.boostAurora(k * 0.8);
        lightBulbs(f, () => '180,235,255', (i) => k * (0.6 + 0.3 * Math.sin(age * 2 + i)), 1.4);
        glow(f.back, s.x, s.y, b.w * 0.36, WARM, k * 0.8);
        const reach = easeOut(age / 1.4);
        for (const m of motes) {
          const q = (m.s + (f.reduced ? 0 : age * 0.22)) % 1;
          if (q > reach) continue;
          const x = lerp(s.x, sky.x - sky.r, q) + m.off * b.w * 0.06;
          const y = lerp(s.y, Math.max(12, sky.y - sky.r * 0.8), q) - Math.sin(q * Math.PI) * sky.r * 0.5
            + m.off * b.w * 0.14 + Math.sin(q * 8 + age * 1.6) * b.w * 0.025;
          sparkle(f.back, x, y, b.w * 0.026 * m.size, [WARM, '170,240,255', '210,170,255'][Math.floor(m.s * 97) % 3], k * hump(q, 0.1, 0.3));
        }
      },
    };
  },
};

/** The tree's own shuffle bag. */
const BEAMS = ['255,214,110', '255,130,190', '120,200,255', '130,250,180', '200,150,255'];
const FLIGHT = 0.5;

/** Tapping the star itself: it spins, and every one of its five points shoots a firework, twice around. */
export const starFireworks: EffectDef = {
  id: 'star-fireworks',
  create(density, seed) {
    const r = rng(seed);
    const rays = Math.round(28 * Math.max(0.6, density));
    const shots = [0, 1].flatMap((round) => STAR_TIPS.map((_, i) => ({
      i, delay: 0.12 + round * 1.35 + i * 0.1, reach: (round ? 0.3 : 0.2) + r() * 0.05, size: 0.85 + r() * 0.3, turn: r() * TAU, rgb: BEAMS[(i + round * 2) % 5],
    })));
    const jets = Array.from({ length: Math.round(95 * density) }, (_, j) => ({ i: j % 5, delay: r() * 3, fan: (r() - 0.5) * 0.45, d: 0.07 + r() * 0.12, size: 0.6 + r() * 0.7 }));
    // how far the star had turned when each one left it
    const left = new Map<object, number>();
    const turnedAt = (thing: object, now: number) => {
      if (!left.has(thing)) left.set(thing, now);
      return left.get(thing)!;
    };
    return {
      duration: 4.4,
      draw(f, age, k) {
        const { layout: { w, unit, star: middle, boxes: { tree } }, back: c } = f;
        const calm = f.reduced ? 0.6 : 1;
        const tips = STAR_TIPS.map((p) => {
          const { x, y } = at(tree, p);
          return { x, y, a: Math.atan2(y - middle.y, x - middle.x), d: Math.hypot(x - middle.x, y - middle.y) };
        });
        const turned = (i: number, by: number) => {
          const { a, d } = tips[i];
          return { x: middle.x + Math.cos(a + by) * d, y: middle.y + Math.sin(a + by) * d, a: a + by };
        };
        glow(c, middle.x, middle.y, unit * 0.22, WARM, k * 0.75 * hump(age / 3.4, 0.08, 0.5));
        // glitter streaming out of the points
        for (const j of jets) {
          const t = (age - j.delay) / 0.75;
          if (t <= 0 || t >= 1) continue;
          const tip = turned(j.i, turnedAt(j, f.starAngle));
          const d = unit * j.d * easeOut(t) * calm;
          sparkle(c, tip.x + Math.cos(tip.a + j.fan) * d, tip.y + Math.sin(tip.a + j.fan) * d + t * t * unit * 0.035,
            unit * 0.017 * j.size, BEAMS[j.i], k * hump(t, 0.08, 0.5));
        }
        for (const s of shots) {
          const fly = (age - s.delay) / FLIGHT;
          if (fly <= 0) continue;
          const tip = tips[s.i];
          // from whichever point is passing by, so the bursts stay evenly spread
          const by = turnedAt(s, f.starAngle);
          const from = turned(s.i, by - Math.round(by / (TAU / 5)) * (TAU / 5));
          const R = unit * 0.13 * s.size * calm;
          // the star may stand close to the edge, so bursts stay inside the picture
          const x = Math.min(w - R * 0.6, Math.max(R * 0.6, tip.x + Math.cos(tip.a) * unit * s.reach * calm));
          const y = Math.max(R * 0.55, tip.y + Math.sin(tip.a) * unit * s.reach * calm);
          if (fly < 1) {
            for (let j = 0; j < 7; j++) {
              const e = easeOut(fly - j * 0.05);
              if (e > 0) sparkle(c, lerp(from.x, x, e), lerp(from.y, y, e), unit * 0.024 * (1 - j / 8), s.rgb, k);
            }
            continue;
          }
          const t = (age - s.delay - FLIGHT) / 1.35;
          if (t >= 1) continue;
          glow(c, x, y, R * (0.5 + 0.8 * easeOut(t * 2)), s.rgb, k * 0.6 * (1 - easeOut(t * 1.7)));
          for (let j = 0; j < rays; j++) {
            const a = s.turn + (j / rays) * TAU;
            const alpha = k * hump(t, 0.03, 0.55);
            for (let tail = 0; tail < 2; tail++) {
              const d = R * (j % 2 ? 1 : 0.6) * easeOut(t * 1.4 - tail * 0.07);
              sparkle(c, x + Math.cos(a) * d, y + Math.sin(a) * d + t * t * unit * 0.045,
                unit * 0.02 * (1 - tail * 0.35), j % 3 ? s.rgb : '255,255,255', alpha * (1 - tail * 0.45), a);
            }
          }
        }
      },
    };
  },
};

export const TREE_EFFECTS: readonly EffectDef[] = [
  rainbow, spiral, shaken, starburst, ornaments, pulse, gift, auroraLink,
];

/** Bulbs light one after another from the ground to the star; shared with the mage's enchantment. */
export function bulbWave(f: Frame, age: number, k: number): void {
  const front = 1.05 - easeInOut(age / 2.2) * 1.1;
  lightBulbs(
    f,
    (i) => (i % 3 === 0 ? '170,220,255' : i % 3 === 1 ? '255,225,140' : '255,170,190'),
    (_, ny) => k * (ny < front ? 0 : 0.55 + 0.45 * Math.exp(-(ny - front) * 7)),
    1.6,
  );
  const lit = easeInOut((age - 1.9) / 0.5);
  glow(f.back, f.layout.star.x, f.layout.star.y, f.layout.boxes.tree.w * 0.42, WARM, k * lit);
  sparkle(f.back, f.layout.star.x, f.layout.star.y, f.layout.boxes.tree.w * 0.24, WARM, k * lit * 0.8, age * 0.25);
}
