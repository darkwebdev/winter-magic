import type { XY } from '../scene/layout';
import {
  bubble, butterfly, clamp01, easeBack, easeInOut, easeOut, flake, glow, heartPoint, hump, lerp, shard, sparkle, TAU, type Ctx,
} from './draw';
import { rng } from './rng';
import { bulbWave } from './treeEffects';
import type { EffectDef, Frame } from './types';

const ICE = '150,215,255';

/** Glitter flying from the hand to where the magic lands. */
function stream(c: Ctx, f: Frame, to: XY, age: number, k: number, lift = 0.12): void {
  const { hand, unit } = f.layout;
  for (let i = 0; i < 16; i++) {
    const t = (age - i * 0.035) / 0.65;
    if (t <= 0 || t >= 1) continue;
    const e = easeInOut(t);
    const x = lerp(hand.x, to.x, e) + Math.sin(i * 5) * unit * 0.012;
    const y = lerp(hand.y, to.y, e) - Math.sin(t * Math.PI) * unit * lift + Math.cos(i * 7) * unit * 0.012;
    sparkle(c, x, y, unit * 0.022 * (1 - i / 24), ICE, k * hump(t, 0.1, 0.2));
  }
}

const snowflakeStorm: EffectDef = {
  id: 'snowflake-storm',
  create(density, seed) {
    const r = rng(seed);
    const flakes = Array.from({ length: Math.round(78 * density) }, (_, i) => ({
      delay: r() * 1.9, a: r() * TAU, reach: 0.35 + r() * 0.85, size: 0.5 + r() * r() * 1.8, v: i, spin: r() * 3 - 1.5,
    }));
    return {
      duration: 4.6,
      draw(f, age, k) {
        const { hand, unit } = f.layout;
        for (const p of flakes) {
          const t = clamp01((age - p.delay) / 2.7);
          if (t === 0) continue;
          const d = Math.pow(t, 0.75) * p.reach * unit * (f.reduced ? 0.45 : 0.95);
          const a = p.a + (f.reduced ? 0.3 : 2.9) * t;
          flake(f.back, hand.x + Math.cos(a) * d, hand.y + Math.sin(a) * d * 0.72,
            unit * 0.03 * p.size * (0.35 + 0.65 * easeOut(t * 2)), p.v, k * hump(t, 0.1, 0.4), p.spin * age);
        }
      },
    };
  },
};

const iceCrystals: EffectDef = {
  id: 'ice-crystals',
  create(_density, seed) {
    const r = rng(seed);
    const clusters = Array.from({ length: 11 }, (_, i) => ({
      nx: (i + 0.2 + r() * 0.6) / 11,
      front: i % 2 === 0,
      depth: r(),
      size: 0.75 + r() * 0.5,
      delay: 0.35 + r() * 0.6,
      shards: Array.from({ length: 5 }, (_, j) => ({ a: (j - 2) * 0.27 + (r() - 0.5) * 0.14, len: (1 - Math.abs(j - 2) * 0.24) * (0.8 + r() * 0.35) })),
      glints: Array.from({ length: 4 }, () => [r() - 0.5, r(), r() * TAU]),
    }));
    return {
      duration: 4.6,
      draw(f, age, k) {
        const { w, h, unit, horizon, boxes: { tree } } = f.layout;
        stream(f.front, f, { x: f.layout.hand.x + unit * 0.12, y: lerp(horizon, h, 0.6) }, age, k, 0.05);
        for (const c of clusters) {
          const grow = easeBack((age - c.delay) / 0.7);
          if (age < c.delay) continue;
          const ctx = c.front ? f.front : f.back;
          const x = c.nx * w;
          const byTree = x > tree.x - unit * 0.05 && x < tree.x + tree.w;
          const y = c.front ? h + unit * 0.012
            : byTree ? tree.y + tree.h * 1.02 : lerp(horizon + unit * 0.05, horizon + unit * 0.12, c.depth);
          const len = unit * (c.front || byTree ? 0.13 : 0.2) * c.size * grow;
          glow(ctx, x, y - len * 0.4, len * 1.1, ICE, 0.4 * k);
          for (const s of [...c.shards].sort((p, q) => Math.abs(q.a) - Math.abs(p.a)))
            shard(ctx, x + s.a * len * 0.35, y, len * s.len, len * 0.24, s.a, k * 0.95);
          for (const [gx, gy, phase] of c.glints) {
            const tw = Math.max(0, Math.sin(age * 3 + phase));
            sparkle(ctx, x + gx * len, y - gy * len * 1.1, unit * 0.022 * tw, ICE, k * tw);
          }
        }
      },
    };
  },
};

const auroraMagic: EffectDef = {
  id: 'aurora-magic',
  create(density, seed) {
    const r = rng(seed);
    const motes = Array.from({ length: Math.round(80 * density) }, () => ({ s: r(), lane: r() * 2 - 1, size: 0.5 + r(), c: Math.floor(r() * 3) }));
    return {
      duration: 5,
      draw(f, age, k) {
        const { hand, unit, sky } = f.layout;
        f.boostAurora(k);
        for (const m of motes) {
          const q = m.s * 0.5 + age * (f.reduced ? 0.12 : 0.4) - 0.5;
          if (q <= 0 || q >= 1) continue;
          const x = lerp(hand.x, sky.x + sky.r * 1.3 * m.lane, q) + Math.sin(q * 7 + m.lane * 3) * unit * 0.05;
          const y = lerp(hand.y, sky.y - sky.r * 0.8, easeOut(q));
          sparkle(f.back, x, y, unit * 0.02 * m.size, ['120,255,200', '190,150,255', ICE][m.c], k * hump(q, 0.1, 0.4));
        }
      },
    };
  },
};

const shootingStars: EffectDef = {
  id: 'shooting-stars',
  create(density, seed) {
    const r = rng(seed);
    const n = Math.max(7, Math.round(16 * density));
    const stars = Array.from({ length: n }, (_, i) => ({
      delay: i === 0 ? 0.1 : 0.35 + (i / n) * 2.6 + r() * 0.2, x: r(), y: r(), len: 0.5 + r() * 0.5, gold: i % 2 === 0, size: 0.7 + r() * 0.7,
    }));
    return {
      duration: 4.6,
      draw(f, age, k) {
        const { hand, unit, w, horizon, boxes } = f.layout;
        const left = hand.x * 0.6;
        const right = f.layout.tall ? w * 1.1 : boxes.tree.x + boxes.tree.w * 0.45;
        const c = f.back;
        // the first sparks leap out of the hand to call the stars
        stream(c, f, { x: f.layout.sky.x, y: horizon * 0.12 }, age, k, 0);
        for (const s of stars) {
          const t = (age - s.delay) / 1.15;
          if (t <= 0 || t >= 1) continue;
          const span = unit * 0.7 * s.len;
          const go = f.reduced ? 0.5 : easeInOut(t);
          const x = lerp(left, right, s.x) - go * span + span * 0.4;
          const y = s.y * horizon * 0.5 + go * span * 0.42;
          const alpha = k * hump(t, 0.2, 0.4);
          const tail = span * 0.42 * (f.reduced ? 0.4 : Math.sin(t * Math.PI));
          const rgb = s.gold ? '255,214,110' : '215,232,255';
          const g = c.createLinearGradient(x, y, x + tail, y - tail * 0.42);
          g.addColorStop(0, `rgba(${rgb},${alpha})`);
          g.addColorStop(1, `rgba(${rgb},0)`);
          c.strokeStyle = g;
          c.lineCap = 'round';
          c.lineWidth = unit * 0.006 * s.size;
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x + tail, y - tail * 0.42);
          c.stroke();
          sparkle(c, x, y, unit * 0.034 * s.size, rgb, alpha, t);
        }
      },
    };
  },
};

const christmasEnchantment: EffectDef = {
  id: 'christmas-enchantment',
  create: () => ({
    duration: 5,
    draw(f, age, k) {
      const b = f.layout.boxes.tree;
      stream(f.back, f, { x: b.x + b.w * 0.4, y: b.y + b.h * 0.7 }, age, k, 0.2);
      if (age > 0.6) bulbWave(f, age - 0.6, k);
    },
  }),
};

const iceSculpture: EffectDef = {
  id: 'ice-sculpture',
  create(_density, seed) {
    const r = rng(seed);
    const n = 19;
    const parts = Array.from({ length: n }, (_, i) => ({ q: i / (n - 1), len: 0.85 + r() * 0.4, tw: r() * TAU }));
    return {
      duration: 5,
      draw(f, age, k) {
        const { x, y, r: R } = f.layout.arch;
        const c = f.back;
        stream(c, f, { x, y: y - R }, age, k);
        glow(c, x, y - R * 0.7, R * 1.9, ICE, 0.35 * k * easeOut((age - 0.4) / 1.2));
        for (const side of [-1, 1]) {
          const rise = age < 0.4 ? 0 : easeBack((age - 0.4) / 0.6);
          shard(c, x + side * R * 0.95, y, R * 0.6 * rise, R * 0.22, side * 0.12, k * 0.95);
          shard(c, x + side * R * 0.78, y + R * 0.04, R * 0.42 * rise, R * 0.18, side * -0.06, k * 0.95);
        }
        for (const p of [...parts].sort((a, b) => Math.abs(b.q - 0.5) - Math.abs(a.q - 0.5))) {
          // builds from both feet up to the crown
          const order = 1 - Math.abs(p.q - 0.5) * 2;
          const grow = easeBack((age - 0.45 - order * 0.85) / 0.55);
          if (age < 0.45 + order * 0.85) continue;
          const a = (p.q - 0.5) * Math.PI;
          const px = x + Math.sin(a) * R * 0.82;
          const py = y - Math.cos(a) * R * 1.15;
          const crown = 0.3 + 0.24 * order;
          shard(c, px, py + R * 0.1, R * crown * p.len * grow, R * 0.2, a * 0.8, k * 0.95);
          // short inner facets thicken the band
          shard(c, px, py, R * 0.24 * grow, R * 0.2, a + Math.PI, k * 0.85);
          const tw = Math.max(0, Math.sin(age * 2.6 + p.tw));
          sparkle(c, px, py, R * 0.12 * tw, ICE, k * tw * clamp01(grow));
        }
      },
    };
  },
};

const frozenButterflies: EffectDef = {
  id: 'frozen-butterflies',
  create(density, seed) {
    const r = rng(seed);
    const n = Math.max(6, Math.round(12 * density));
    const flock = Array.from({ length: n }, (_, i) => ({
      nx: (i + 0.5) / n, high: i % 3, delay: i * 0.09, phase: r() * TAU, size: 0.75 + r() * 0.5, rate: 7 + r() * 3,
    }));
    return {
      duration: 5,
      draw(f, age, k) {
        const { hand, unit, w, h, horizon, boxes } = f.layout;
        // resting lanes: snow in the foreground, and open air beside the hand
        const air = horizon - unit * 0.2;
        const { sky } = f.layout;
        for (const b of flock) {
          const t = age - b.delay;
          if (t <= 0) continue;
          const lane = b.high === 0
            ? { x: b.nx * w, y: h - unit * 0.055 }
            : f.layout.tall
              ? { x: lerp(sky.x - sky.r * 1.2, sky.x + sky.r * 1.2, b.nx), y: sky.y + sky.r * (b.high === 1 ? 0.95 : 0.1) }
              : { x: lerp(hand.x + unit * 0.05, boxes.tree.x + boxes.tree.w * 0.3, b.nx), y: b.high === 1 ? air : air - unit * 0.17 };
          const go = easeInOut(t / 1.7);
          const drift = f.reduced ? 0.25 : 1;
          const x = lerp(hand.x, lane.x, go) + Math.sin(t * 1.3 + b.phase) * unit * 0.05 * drift * go;
          const y = lerp(hand.y, lane.y, go) + Math.sin(t * 2.1 + b.phase * 2) * unit * 0.03 * drift;
          const flap = 0.3 + 0.7 * Math.abs(Math.sin(t * (f.reduced ? 2 : b.rate) + b.phase));
          butterfly(f.front, x, y, unit * 0.034 * b.size, flap, Math.sin(t * 1.3 + b.phase) * 0.35, k * clamp01(t / 0.3));
          sparkle(f.front, x - Math.cos(t) * unit * 0.03, y + unit * 0.035, unit * 0.011, ICE, k * 0.7 * Math.abs(Math.sin(t * 3 + b.phase)));
        }
      },
    };
  },
};

const frozenHeart: EffectDef = {
  id: 'frozen-heart',
  create(density, seed) {
    const r = rng(seed);
    const n = Math.round(150 * Math.max(0.6, density));
    const motes = Array.from({ length: n }, (_, i) => {
      const p = heartPoint((i / n) * TAU);
      const inner = i % 3 === 0 ? 0.35 + r() * 0.6 : 0.96 + r() * 0.08;
      return { x: p.x * inner, y: p.y * inner, delay: (i / n) * 0.8 + r() * 0.15, size: 0.5 + r() * 0.9, v: i, tw: r() * TAU, rim: i % 3 !== 0 };
    });
    return {
      duration: 5,
      draw(f, age, k) {
        const { hand, unit, sky } = f.layout;
        const beat = 1 + (f.reduced ? 0 : 0.035 * Math.sin(age * 3.6));
        const fall = Math.max(0, age - 4.1);
        glow(f.back, sky.x, sky.y, sky.r * 1.7, '150,190,255', 0.4 * k * easeInOut((age - 0.8) / 1));
        for (const m of motes) {
          const t = clamp01((age - m.delay) / 1);
          if (t === 0) continue;
          const e = easeInOut(t);
          const x = lerp(hand.x, sky.x + m.x * sky.r * beat, e) + Math.sin(t * Math.PI + m.tw) * unit * 0.05 * (1 - e);
          const y = lerp(hand.y, sky.y + m.y * sky.r * beat, e) + fall * fall * unit * 0.3 * m.size;
          const tw = 0.65 + 0.35 * Math.sin(age * 3 + m.tw);
          const size = unit * 0.017 * m.size;
          if (m.v % 5 === 0) flake(f.back, x, y, size * 1.5, m.v, k * tw, m.tw + age * 0.5);
          else sparkle(f.back, x, y, size * (m.rim ? 1.15 : 0.7), ICE, k * tw * (m.rim ? 1 : 0.6));
        }
      },
    };
  },
};

const frozenFireworks: EffectDef = {
  id: 'frozen-fireworks',
  create(density, seed) {
    const r = rng(seed);
    const rays = Math.round(26 * Math.max(0.6, density));
    const COLORS = [ICE, '255,190,235', '190,170,255', '170,255,225', '255,226,150'];
    const shots = Array.from({ length: 7 }, (_, i) => ({
      delay: 0.05 + i * 0.44, x: ((i * 3) % 7) / 6 + (r() - 0.5) * 0.12, y: r(), size: 0.75 + r() * 0.45, rgb: COLORS[i % 5], turn: r(), v: i,
    }));
    return {
      duration: 5,
      draw(f, age, k) {
        const { hand, unit, sky, tall } = f.layout;
        const c = f.back;
        for (const s of shots) {
          const x = sky.x + (s.x * 2 - 1) * sky.r * (tall ? 1.25 : 1.9);
          const y = sky.y + (s.y * 1.5 - 0.7) * sky.r;
          const fly = (age - s.delay) / 0.5;
          if (fly <= 0) continue;
          if (fly < 1) {
            for (let j = 0; j < 6; j++) {
              const e = easeOut(fly - j * 0.05);
              if (e > 0) sparkle(c, lerp(hand.x, x, e), lerp(hand.y, y, e), unit * 0.02 * (1 - j / 7), s.rgb, k * 0.9);
            }
            continue;
          }
          const t = (age - s.delay - 0.5) / 1.5;
          if (t >= 1) continue;
          glow(c, x, y, sky.r * (0.35 + 0.6 * easeOut(t * 2)) * s.size, s.rgb, k * 0.4 * (1 - easeOut(t * 1.6)));
          for (let j = 0; j < rays; j++) {
            const a = ((j + s.turn) / rays) * TAU * 2;
            const reach = sky.r * s.size * (j < rays / 2 ? 1 : 0.55) * (tall ? 1 : 1.3) * (f.reduced ? 0.6 : 1);
            const d = reach * easeOut(t * 1.3);
            const px = x + Math.cos(a) * d;
            const py = y + Math.sin(a) * d + t * t * unit * 0.05;
            const alpha = k * hump(t, 0.04, 0.55);
            if (j % 4 === 0) flake(c, px, py, unit * 0.027, j, alpha, a + t);
            else sparkle(c, px, py, unit * 0.024 * (1.1 - t * 0.5), j % 2 ? s.rgb : '255,255,255', alpha, a);
          }
        }
      },
    };
  },
};

const iceBird: EffectDef = {
  id: 'ice-bird',
  create(density, seed) {
    const r = rng(seed);
    const dust = Array.from({ length: Math.round(46 * density) }, () => ({ lag: r() * 1.5, x: r() - 0.5, y: r() - 0.5, size: 0.4 + r() }));
    return {
      duration: 5,
      draw(f, age, k) {
        const { hand, sky, unit, w, tall } = f.layout;
        const c = f.back;
        const size = unit * (tall ? 0.15 : 0.12);
        const at = (t: number) => {
          const q = clamp01(t / 4.6);
          const free = easeInOut(q * 3);
          return {
            x: lerp(hand.x, w + size * 2.5, Math.pow(q, 1.15)),
            y: lerp(hand.y, sky.y + Math.sin(q * TAU * 1.15 + 0.4) * sky.r * (f.reduced ? 0.2 : 0.62), free),
          };
        };
        for (const d of dust) {
          const t = age - 0.35 - d.lag;
          if (t <= 0) continue;
          const p = at(t);
          sparkle(c, p.x + d.x * size, p.y + d.y * size * 0.7 + d.lag * d.lag * unit * 0.03, unit * 0.017 * d.size, ICE, k * (1 - d.lag / 1.5) * 0.9);
        }
        const t = Math.max(0, age - 0.2);
        const p = at(t);
        const next = at(t + 0.08);
        const grow = easeBack(age / 0.9);
        const flap = Math.cos(t * (f.reduced ? 2.2 : 6.2));
        glow(c, p.x, p.y, size * 1.9, ICE, 0.45 * k);
        c.save();
        c.translate(p.x, p.y);
        c.rotate(Math.atan2(next.y - p.y, next.x - p.x) * 0.7);
        c.scale(grow, grow);
        const wing = (dx: number, lift: number, alpha: number) => {
          c.save();
          c.translate(dx, -size * 0.05);
          c.scale(1, lift);
          for (let i = 6; i >= 0; i--)
            shard(c, -i * size * 0.07, 0, size * (1.35 - i * 0.13), size * 0.24, -0.12 - i * 0.2, k * alpha);
          c.restore();
        };
        wing(size * 0.14, 0.2 + flap * 0.75, 0.55);
        for (const a of [-0.24, 0.24, 0]) shard(c, -size * 0.3, 0, size * (a ? 0.85 : 1.05), size * 0.18, -Math.PI / 2 + a, k * 0.9);
        shard(c, -size * 0.45, 0, size * 1.15, size * 0.34, Math.PI / 2, k);
        shard(c, size * 0.42, -size * 0.02, size * 0.42, size * 0.2, 1.15, k);
        wing(0, 0.25 + flap * 0.85, 0.95);
        c.restore();
      },
    };
  },
};

const giantSnowflake: EffectDef = {
  id: 'giant-snowflake',
  create(_density, seed) {
    const r = rng(seed);
    const BRANCHES = [[0.36, 0.36], [0.6, 0.27], [0.8, 0.15]];
    const glints = Array.from({ length: 18 }, (_, i) => ({ arm: i % 6, d: 0.35 + r() * 0.7, phase: r() * TAU }));
    return {
      duration: 5,
      draw(f, age, k) {
        const { sky, unit } = f.layout;
        const c = f.back;
        const R = sky.r * 1.12;
        stream(c, f, sky, age, k);
        const spin = (f.reduced ? 0.03 : 0.22) * age;
        glow(c, sky.x, sky.y, R * 1.6, ICE, 0.5 * k * easeOut((age - 0.4) / 1.2));
        c.save();
        c.translate(sky.x, sky.y);
        c.rotate(spin);
        for (let arm = 0; arm < 6; arm++) {
          c.save();
          c.rotate((arm * TAU) / 6);
          for (const [d, len] of BRANCHES) {
            const g = easeBack((age - 0.7 - d * 1.1) / 0.5);
            if (age > 0.7 + d * 1.1) for (const side of [-1, 1]) shard(c, 0, -R * d, R * len * g, R * 0.09, side * 0.98, k * 0.95);
          }
          if (age > 0.4) shard(c, 0, 0, R * easeOut((age - 0.4) / 1.3), R * 0.12, 0, k * 0.95);
          c.restore();
          if (age > 0.5) shard(c, 0, 0, R * 0.3 * easeBack((age - 0.5) / 0.5), R * 0.14, ((arm + 0.5) * TAU) / 6, k * 0.95);
        }
        c.restore();
        for (const g of glints) {
          const a = spin + (g.arm * TAU) / 6 - Math.PI / 2;
          const tw = Math.max(0, Math.sin(age * 2.8 + g.phase)) * easeOut((age - 1.4) / 0.8);
          sparkle(c, sky.x + Math.cos(a) * R * g.d, sky.y + Math.sin(a) * R * g.d, unit * 0.026 * tw, ICE, k * tw);
        }
      },
    };
  },
};

const iceBubbles: EffectDef = {
  id: 'ice-bubbles',
  create(density, seed) {
    const r = rng(seed);
    const n = Math.max(9, Math.round(17 * density));
    const all = Array.from({ length: n }, (_, i) => ({
      delay: i * 0.12, x: ((i * 7) % n) / (n - 1), y: r(), size: 0.7 + r() * 0.75, phase: r() * TAU, life: 2.4 + r() * 1.1, v: i,
    }));
    return {
      duration: 5,
      draw(f, age, k) {
        const { hand, sky, unit, tall } = f.layout;
        const c = f.back;
        for (const b of all) {
          const t = age - b.delay;
          if (t <= 0) continue;
          const live = Math.min(t, b.life);
          const go = easeOut(live / 2.2);
          const sway = f.reduced ? 0.2 : 1;
          const x = lerp(hand.x, sky.x + (b.x * 2 - 1) * sky.r * (tall ? 1.4 : 2), go) + Math.sin(live * 1.6 + b.phase) * unit * 0.02 * sway;
          const y = lerp(hand.y, sky.y + (b.y * 2 - 0.75) * sky.r * 0.9, go) - live * unit * 0.018 + Math.sin(live * 2.3 + b.phase) * unit * 0.01 * sway;
          const size = unit * 0.042 * b.size * easeBack(t / 0.5);
          if (t < b.life) {
            flake(c, x, y, size * 0.55, b.v, k * 0.9, live * 0.7 + b.phase);
            bubble(c, x, y, size, k);
          } else {
            const pop = (t - b.life) / 0.6;
            for (let j = 0; j < 8 && pop < 1; j++) {
              const a = (j / 8) * TAU + b.phase;
              const d = size * (0.8 + easeOut(pop) * 1.2);
              sparkle(c, x + Math.cos(a) * d, y + Math.sin(a) * d, unit * 0.017, j % 2 ? ICE : '255,205,240', k * (1 - pop), a);
            }
          }
        }
      },
    };
  },
};

export const MAGE_SPELLS: readonly EffectDef[] = [
  snowflakeStorm, iceCrystals, auroraMagic, shootingStars,
  christmasEnchantment, iceSculpture, frozenButterflies, frozenHeart,
  frozenFireworks, iceBird, giantSnowflake, iceBubbles,
];
