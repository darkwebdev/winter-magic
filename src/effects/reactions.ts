import type { SpriteKey } from '../scene/sprites';
import { at, type SceneLayout } from '../scene/layout';
import {
  blossom, candyCane, clamp01, easeBack, easeInOut, easeOut, flake, glow, heart, hump, note, snowball, sparkle, star, TAU, type Ctx,
} from './draw';
import { PALETTES } from './aurora';
import { rng } from './rng';

/** A small effect that belongs to one character and may overlap with anything. */
export interface Reaction {
  duration: number;
  /** Draw between the tree and the characters, so it never covers a face. */
  behind?: boolean;
  draw(c: Ctx, l: SceneLayout, age: number, reduced: boolean): void;
}

type Kind = 'heart' | 'star' | 'sparkle';
const PINKS = ['#ff7fae', '#ffb3cf', '#ff9ad5'];
const GOLDS = ['#ffd75e', '#fff0b0', '#ffc2dd'];

/** Particles rising around a character's head and shoulders, starting beside the face, not on it. */
function burst(key: SpriteKey, kinds: Kind[], count: number, seed: number): Reaction {
  const r = rng(seed);
  const bits = Array.from({ length: count }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    return { side, spread: 0.32 + r() * 0.4, rise: 0.25 + r() * 0.45, y: 0.12 + r() * 0.3, delay: r() * 0.45, size: 0.7 + r() * 0.7, kind: kinds[i % kinds.length], tilt: (r() - 0.5) * 0.9, v: i };
  });
  return {
    duration: 1.9,
    draw(c, l, age, reduced) {
      const b = l.boxes[key];
      for (const p of bits) {
        const t = (age - p.delay) / 1.4;
        if (t <= 0 || t >= 1) continue;
        const x = b.x + b.w * (0.5 + p.side * (0.3 + p.spread * easeOut(t) * (reduced ? 0.3 : 1)));
        const y = b.y + b.h * (p.y - p.rise * easeOut(t) * (reduced ? 0.3 : 1));
        const size = l.unit * 0.024 * p.size;
        const alpha = hump(t, 0.12, 0.45);
        if (p.kind === 'heart') heart(c, x, y, size, PINKS[p.v % 3], alpha, p.tilt);
        else if (p.kind === 'star') star(c, x, y, size, GOLDS[p.v % 3], alpha, p.tilt + t);
        else sparkle(c, x, y, size * 1.1, '255,190,225', alpha, p.tilt);
      }
    },
  };
}

function ring(key: SpriteKey, seed: number): Reaction {
  const r = rng(seed);
  const spins = Array.from({ length: 14 }, () => r());
  return {
    duration: 1.5,
    draw(c, l, age, reduced) {
      const b = l.boxes[key];
      const t = age / 1.5;
      spins.forEach((s, i) => {
        const a = (i / spins.length) * TAU;
        const d = b.h * (0.5 + 0.16 * easeOut(t) * (reduced ? 0.3 : 1));
        const x = b.x + b.w / 2 + Math.cos(a) * d * 0.85;
        const y = b.y + b.h * 0.45 + Math.sin(a) * d;
        if (i % 2) star(c, x, y, l.unit * 0.02 * (0.7 + s * 0.6), GOLDS[i % 3], hump(t, 0.15, 0.5), a);
        else flake(c, x, y, l.unit * 0.022 * (0.7 + s * 0.6), i, hump(t, 0.15, 0.5), a);
      });
    },
  };
}

const PETALS = ['#ff86b8', '#c58bff', '#ffb0a0', '#8fb8ff'];

/** Flowers open in the snow around her feet, then drift away as petals of light. */
function flowers(seed: number): Reaction {
  const r = rng(seed);
  const n = 11;
  const all = Array.from({ length: n }, (_, i) => ({ x: i / (n - 1), y: r(), delay: 0.1 + Math.abs(i - 5) * 0.09, size: 0.75 + r() * 0.5, rot: r() * TAU, c: PETALS[i % 4] }));
  return {
    duration: 2.8,
    draw(c, l, age, reduced) {
      const b = l.boxes.princess;
      for (const p of all) {
        const t = age - p.delay;
        if (t <= 0) continue;
        const leave = easeInOut((age - 2.1) / 0.7);
        const x = b.x + b.w * (-0.3 + p.x * 1.5);
        const y = b.y + b.h * (0.97 + (p.y - 0.5) * 0.09 - leave * 0.1);
        blossom(c, x, y, l.unit * 0.026 * p.size * easeBack(t / 0.45), p.c, 1 - leave, p.rot + (reduced ? 0 : t * 0.35));
        sparkle(c, x, y - l.unit * 0.03 * easeOut(t / 0.8), l.unit * 0.014, '255,225,245', hump(t / 0.8, 0.1, 0.6), t);
      }
    },
  };
}

/** Three snowballs juggled over her head, the last toss bursting into flakes. */
function juggle(): Reaction {
  return {
    duration: 2.7,
    draw(c, l, age, reduced) {
      const b = l.boxes.princess;
      const cx = b.x + b.w * 0.45;
      const base = b.y - b.h * 0.01;
      for (let i = 0; i < 3; i++) {
        const q = age * (reduced ? 0.5 : 1.05) + i / 3;
        const t = q % 1;
        const side = Math.floor(q) % 2 ? 1 : -1;
        const x = cx + side * b.w * 0.36 * (t * 2 - 1);
        const y = base - Math.sin(t * Math.PI) * b.h * (reduced ? 0.12 : 0.3);
        const out = clamp01((age - 2.1) / 0.6);
        snowball(c, x, y, l.unit * 0.025 * easeBack(age / 0.3), out > 0 ? 0 : 1);
        for (let j = 0; j < 7 && out > 0; j++) {
          const a = (j / 7) * TAU + i;
          const d = l.unit * 0.07 * easeOut(out);
          flake(c, x + Math.cos(a) * d, y + Math.sin(a) * d, l.unit * 0.015, j, 1 - out, a + out);
        }
      }
    },
  };
}

function confetti(seed: number): Reaction {
  const r = rng(seed);
  const COLORS = ['#ff6fa8', '#ffd75e', '#7fd8ff', '#a98bff', '#8df0b4', '#ffffff'];
  const bits = Array.from({ length: 46 }, (_, i) => ({ side: i % 2 ? 1 : -1, vx: 0.08 + r() * 0.55, vy: 0.75 + r() * 0.6, c: COLORS[i % 6], spin: 4 + r() * 6, phase: r() * TAU, size: 0.7 + r() * 0.6 }));
  return {
    duration: 2.3,
    draw(c, l, age, reduced) {
      const b = l.boxes.princess;
      const s = reduced ? 0.4 : 1;
      for (const p of bits) {
        // thrown up beside her, then fluttering down
        const x = b.x + b.w * (0.5 + p.side * (0.42 + p.vx * easeOut(age / 1.2) * s)) + Math.sin(age * 4 + p.phase) * l.unit * 0.008;
        const y = b.y + b.h * (0.45 - (p.vy * age * 1.25 - 0.62 * age * age) * s);
        c.save();
        c.globalAlpha = hump(age / 2.3, 0.03, 0.3);
        c.translate(x, y);
        c.rotate(p.phase + age * p.spin * 0.4);
        c.scale(1, reduced ? 1 : Math.cos(age * p.spin + p.phase));
        c.fillStyle = p.c;
        const w = l.unit * 0.017 * p.size;
        c.fillRect(-w / 2, -w * 0.3, w, w * 0.6);
        c.restore();
      }
    },
  };
}

/** Heart balloons on strings float up from her raised hand. */
function balloons(seed: number): Reaction {
  const r = rng(seed);
  const all = [0, 1, 2].map((i) => ({ dx: (i - 1) * 0.3, delay: i * 0.22, c: ['#ff6f9f', '#ffd0e4', '#b58bff'][i], phase: r() * TAU, size: i === 0 ? 1.1 : 0.9 }));
  return {
    duration: 3,
    draw(c, l, age, reduced) {
      const b = l.boxes.princess;
      for (const p of all) {
        const t = (age - p.delay) / 2.5;
        if (t <= 0 || t >= 1) continue;
        const alpha = hump(t, 0.08, 0.35);
        const R = l.unit * 0.042 * p.size * easeBack(t * 5);
        const x = b.x + b.w * (0.12 + p.dx * easeOut(t * 1.5)) + Math.sin(age * 2 + p.phase) * l.unit * 0.012;
        const y = b.y + b.h * (0.16 - (reduced ? 0.2 : 0.62) * Math.pow(t, 1.15)) - R;
        c.globalAlpha = alpha * 0.85;
        c.strokeStyle = '#fff';
        c.lineWidth = Math.max(1, l.unit * 0.0028);
        c.beginPath();
        c.moveTo(x, y + R * 0.75);
        c.quadraticCurveTo(x + Math.sin(age * 3 + p.phase) * R * 0.5, y + R * 1.5, x, y + R * 2.3);
        c.stroke();
        c.globalAlpha = 1;
        heart(c, x, y, R, p.c, alpha, Math.sin(age * 2 + p.phase) * 0.12);
      }
    },
  };
}

function candy(seed: number): Reaction {
  const r = rng(seed);
  const all = Array.from({ length: 12 }, (_, i) => ({ side: i % 2 ? 1 : -1, x: r(), delay: r() * 0.7, spin: (r() - 0.5) * 5, size: 0.8 + r() * 0.5, cane: i % 3 !== 2, v: i }));
  return {
    duration: 2.5,
    draw(c, l, age, reduced) {
      const b = l.boxes.princess;
      for (const p of all) {
        const t = (age - p.delay) / 1.7;
        if (t <= 0 || t >= 1) continue;
        // falls beside her and bounces once on the snow
        const drop = t < 0.6 ? (t / 0.6) ** 2 : 1 - Math.sin(((t - 0.6) / 0.4) * Math.PI) * 0.12;
        const x = b.x + b.w * (0.5 + p.side * (0.42 + p.x * 0.4 + t * 0.08));
        const y = b.y + b.h * (reduced ? 0.75 + 0.2 * drop : -0.3 + 1.24 * drop);
        const size = l.unit * 0.034 * p.size;
        const alpha = hump(t, 0.1, 0.25);
        if (p.cane) candyCane(c, x, y, size, alpha, reduced ? 0.2 : p.spin * t);
        else star(c, x, y, size * 0.8, GOLDS[p.v % 3], alpha, p.spin * t);
      }
    },
  };
}

function music(seed: number): Reaction {
  const r = rng(seed);
  const COLORS = ['#ffe27a', '#ff9ad5', '#9fe0ff', '#c9a8ff'];
  const all = Array.from({ length: 9 }, (_, i) => ({ side: i % 2 ? 1 : -1, delay: i * 0.17, phase: r() * TAU, size: 0.8 + r() * 0.45, c: COLORS[i % 4] }));
  return {
    duration: 2.9,
    draw(c, l, age, reduced) {
      const b = l.boxes.princess;
      for (const p of all) {
        const t = (age - p.delay) / 1.5;
        if (t <= 0 || t >= 1) continue;
        const x = b.x + b.w * (0.5 + p.side * (0.38 + 0.3 * easeOut(t))) + Math.sin(t * 7 + p.phase) * l.unit * 0.014 * (reduced ? 0 : 1);
        const y = b.y + b.h * (0.32 - (reduced ? 0.15 : 0.5) * t);
        note(c, x, y, l.unit * 0.032 * p.size * easeBack(t * 4), p.c, hump(t, 0.1, 0.4), Math.sin(t * 5 + p.phase) * 0.25);
      }
    },
  };
}

/** A tree ball bursting like a little firework; `nx` and `ny` are its place on the tree. */
export function ballBurst(nx: number, ny: number, rgb: string, seed: number): Reaction {
  const r = rng(seed);
  const rays = Array.from({ length: 34 }, (_, i) => ({ a: (i / 34) * TAU + r() * 0.2, d: i % 2 ? 1 : 0.58 + r() * 0.2, size: 0.7 + r() * 0.6, life: 0.95 + r() * 0.45 }));
  const glass = Array.from({ length: 9 }, () => ({ a: r() * TAU, d: 0.3 + r() * 0.5, size: 0.6 + r() * 0.8, spin: (r() - 0.5) * 14 }));
  return {
    duration: 1.5,
    behind: true,
    draw(c, l, late, reduced) {
      const age = late - 0.1; // the ball swells for a moment first
      if (age <= 0) return;
      const { x, y } = at(l.boxes.tree, [nx, ny]);
      const reach = l.unit * (reduced ? 0.09 : 0.19);
      glow(c, x, y, reach * (0.5 + 0.7 * easeOut(age / 0.4)), rgb, 0.85 * (1 - easeOut(age / 0.75)));
      rays.forEach((p, i) => {
        const t = age / p.life;
        const alpha = hump(t, 0.03, 0.55);
        for (let tail = 0; tail < 3; tail++) {
          const d = reach * p.d * easeOut((age - tail * 0.045) / (p.life * 0.75));
          sparkle(c, x + Math.cos(p.a) * d, y + Math.sin(p.a) * d + t * t * l.unit * 0.05,
            l.unit * 0.021 * p.size * (1 - tail * 0.28), i % 3 ? rgb : '255,255,255', alpha * (1 - tail * 0.33), p.a);
        }
      });
      for (const g of glass) {
        const t = age / 0.9;
        if (t >= 1) break;
        const d = reach * g.d * easeOut(t);
        const s = l.unit * 0.012 * g.size;
        c.save();
        c.globalAlpha = 1 - t * t;
        c.translate(x + Math.cos(g.a) * d, y + Math.sin(g.a) * d + t * t * l.unit * 0.12);
        c.rotate(g.a + g.spin * (reduced ? 0 : t));
        c.fillStyle = `rgb(${rgb})`;
        c.beginPath();
        c.moveTo(-s, -s * 0.5);
        c.quadraticCurveTo(0, -s * 1.2, s, -s * 0.4);
        c.lineTo(s * 0.1, s * 0.8);
        c.fill();
        c.restore();
      }
    },
  };
}

/** Light bursting from the spot where the aurora was touched; `x` and `y` are 0..1 across the picture. */
export function auroraSparks(x: number, y: number, palette: number, seed: number): Reaction {
  const r = rng(seed);
  const colors = PALETTES[palette].map((c) => c.join(','));
  const bits = Array.from({ length: 18 }, (_, i) => ({ a: (i / 18) * TAU + r() * 0.3, d: 0.08 + r() * 0.17, size: 0.6 + r() * 0.8, life: 0.8 + r() * 0.6 }));
  return {
    duration: 1.5,
    draw(c, l, age, reduced) {
      const cx = x * l.w;
      const cy = y * l.h;
      glow(c, cx, cy, l.unit * (0.07 + 0.16 * easeOut(age / 0.7)), colors[0], hump(age / 0.9, 0.12, 0.7) * 0.6);
      bits.forEach((b, i) => {
        const t = age / b.life;
        const d = l.unit * b.d * easeOut(t) * (reduced ? 0.3 : 1);
        sparkle(c, cx + Math.cos(b.a) * d, cy + Math.sin(b.a) * d + l.unit * 0.05 * t * t,
          l.unit * 0.024 * b.size, i % 3 ? colors[i % 2] : '255,255,255', hump(t, 0.1, 0.5), b.a + t);
      });
    },
  };
}

/** A puff of snow at his paws as he lands. */
export function snowPuff(): Reaction {
  return {
    duration: 0.7,
    draw(c, l, age) {
      const b = l.boxes.tabby;
      for (let i = 0; i < 10; i++) {
        const side = i % 2 ? 1 : -1;
        const out = easeOut(age / 0.7) * (0.25 + (i % 5) * 0.07);
        glow(c, b.x + b.w * (0.5 + side * (0.25 + out)), b.y + b.h * (0.97 - Math.sin(Math.min(1, age / 0.7) * Math.PI) * 0.03 * (1 + (i % 3))),
          l.unit * (0.012 + (i % 3) * 0.004), '240,247,255', hump(age / 0.7, 0.1, 0.6));
      }
    },
  };
}

export function castGlow(): Reaction {
  return {
    duration: 0.9,
    draw(c, l, age) {
      const t = age / 0.9;
      const a = hump(t, 0.15, 0.6);
      glow(c, l.hand.x, l.hand.y, l.unit * (0.06 + 0.07 * easeOut(t)), '170,220,255', a);
      sparkle(c, l.hand.x, l.hand.y, l.unit * 0.06, '170,220,255', a, t * 0.8);
    },
  };
}

export type SpriteMove = 'bounce' | 'giggle' | 'surprise' | 'twirl' | 'hops' | 'sway' | 'float' | 'cast' | 'shake' | 'purr';

export interface CharacterReaction {
  id: string;
  move: SpriteMove;
  create(seed: number): Reaction;
}

export const PRINCESS_REACTIONS: readonly CharacterReaction[] = [
  { id: 'bounce', move: 'bounce', create: (s) => burst('princess', ['heart'], 12, s) },
  { id: 'giggle', move: 'giggle', create: (s) => burst('princess', ['star', 'sparkle'], 14, s) },
  { id: 'surprise', move: 'surprise', create: (s) => ring('princess', s) },
  { id: 'twirl', move: 'twirl', create: (s) => burst('princess', ['heart', 'star', 'sparkle'], 15, s) },
  { id: 'flowers', move: 'sway', create: flowers },
  { id: 'juggle', move: 'giggle', create: juggle },
  { id: 'confetti', move: 'hops', create: confetti },
  { id: 'balloons', move: 'float', create: balloons },
  { id: 'candy', move: 'surprise', create: candy },
  { id: 'music', move: 'sway', create: music },
];

export const TABBY_PURR: CharacterReaction = { id: 'purr', move: 'purr', create: (s) => burst('tabby', ['heart'], 4, s) };

const MOVES: Record<SpriteMove, { frames: string[]; ms: number; loop?: boolean }> = {
  bounce: { ms: 1050, frames: ['none', 'scale(1.06,.93)', 'translateY(-11%) scale(.97,1.04)', 'scale(1.05,.94)', 'translateY(-6%) scale(.98,1.03)', 'scale(1.02,.98)', 'none'] },
  giggle: { ms: 1000, frames: ['none', 'rotate(-3deg)', 'rotate(3deg) scale(1.02,.98)', 'rotate(-3deg)', 'rotate(2.5deg) scale(1.02,.98)', 'rotate(-1.5deg)', 'none'] },
  surprise: { ms: 900, frames: ['none', 'scale(1.09,.88)', 'translateY(-14%) scale(.94,1.08)', 'translateY(-12%) scale(.96,1.05)', 'scale(1.05,.95)', 'none'] },
  twirl: { ms: 1150, frames: ['none', 'translateY(-3%) rotate(-6deg)', 'translateY(-7%) rotate(6deg)', 'translateY(-7%) rotate(-5deg)', 'translateY(-2%) rotate(3deg)', 'none'] },
  hops: { ms: 1500, frames: ['none', 'scale(1.06,.93)', 'translateY(-10%)', 'scale(1.05,.94)', 'translateY(-12%) rotate(3deg)', 'scale(1.05,.94)', 'translateY(-8%) rotate(-3deg)', 'scale(1.03,.97)', 'none'] },
  sway: { ms: 2200, frames: ['none', 'rotate(-3.5deg)', 'rotate(3.5deg)', 'rotate(-3.5deg)', 'rotate(3.5deg)', 'rotate(-2deg)', 'none'] },
  float: { ms: 2400, frames: ['none', 'scale(1.04,.95)', 'translateY(-7%) rotate(-2deg)', 'translateY(-12%) rotate(2deg)', 'translateY(-8%) rotate(-1.5deg)', 'scale(1.03,.97)', 'none'] },
  cast: { ms: 700, frames: ['none', 'rotate(-1.4deg) scale(1.005,.99)', 'rotate(1.8deg) scale(1,1.015)', 'none'] },
  shake: { ms: 900, frames: ['none', 'rotate(-1.3deg)', 'rotate(1.3deg)', 'rotate(-1deg)', 'rotate(.8deg)', 'rotate(-.4deg)', 'none'] },
  purr: { ms: 260, loop: true, frames: ['none', 'translateX(.5%) scale(1.008,.996)', 'none', 'translateX(-.5%) scale(1.008,.996)', 'none'] },
};

/** Whole-sprite movement only: the artwork has no separate limbs, ears or tails. */
export function moveSprite(el: HTMLElement, move: SpriteMove, reduced: boolean): Animation {
  for (const a of el.getAnimations()) if (!(a instanceof CSSTransition)) a.cancel();
  const { frames, ms, loop } = MOVES[move];
  const calm = ['none', 'scale(1.012)', 'none'];
  return el.animate(
    (reduced ? calm : frames).map((transform) => ({ transform, easing: 'ease-in-out' })),
    { duration: reduced ? 900 : ms, iterations: loop ? Infinity : 1 },
  );
}

/** When the paws touch down, in seconds; the thud and snow puff wait for it. */
export const HOP_LANDS = 0.46;

/** Leaps in from an offset (where the sprite was) and settles at its new resting place. */
export function hopSprite(el: HTMLElement, from: { x: number; y: number }, height: number, reduced: boolean): Animation {
  for (const a of el.getAnimations()) if (!(a instanceof CSSTransition)) a.cancel();
  if (reduced) {
    return el.animate([{ transform: `translate(${from.x}px, ${from.y}px)` }, { transform: 'none' }], { duration: 600, easing: 'ease-in-out' });
  }
  const lean = from.x > 0 ? -5 : 5;
  const at = (k: number, y: number, rest: string) => `translate(${from.x * k}px, ${y}px) ${rest}`;
  const ms = 820;
  const land = (HOP_LANDS * 1000) / ms;
  return el.animate([
    { offset: 0, transform: at(1, from.y, 'rotate(0deg) scale(1,1)'), easing: 'ease-out' },
    { offset: 0.12, transform: at(1, from.y * 0.7, 'rotate(0deg) scale(1.07,.9)'), easing: 'cubic-bezier(.2,.6,.5,1)' },
    { offset: (0.12 + land) / 2, transform: at(0.5, -height, `rotate(${lean}deg) scale(.96,1.06)`), easing: 'cubic-bezier(.5,0,.8,.4)' },
    { offset: land, transform: at(0, 0, 'rotate(0deg) scale(.98,1.03)'), easing: 'ease-out' },
    { offset: land + 0.12, transform: at(0, 0, 'rotate(0deg) scale(1.08,.9)'), easing: 'ease-in-out' },
    { offset: land + 0.26, transform: at(0, -height * 0.08, 'rotate(0deg) scale(.985,1.03)'), easing: 'ease-in-out' },
    { offset: 1, transform: at(0, 0, 'rotate(0deg) scale(1,1)') },
  ], { duration: ms });
}
