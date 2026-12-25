export type Ctx = CanvasRenderingContext2D;
export const TAU = Math.PI * 2;
export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeOut = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);
export const easeInOut = (t: number) => { const c = clamp01(t); return c * c * (3 - 2 * c); };
export const easeBack = (t: number) => { const c = clamp01(t) - 1; return 1 + 2.4 * c * c * c + 1.4 * c * c; };
/** Rises over `a`, holds, falls over the last `b` of a 0..1 life. */
export const hump = (t: number, a = 0.2, b = 0.35) => (t <= 0 || t >= 1 ? 0 : Math.min(1, t / a, (1 - t) / b));

const cache = new Map<string, HTMLCanvasElement>();

/** Every repeated shape is rasterized once and then stamped, which keeps phones smooth. */
function stamp(key: string, size: number, paint: (c: Ctx, s: number) => void): HTMLCanvasElement {
  let c = cache.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.translate(size / 2, size / 2);
    paint(ctx, size / 2);
    cache.set(key, c);
  }
  return c;
}

function put(ctx: Ctx, img: HTMLCanvasElement, x: number, y: number, r: number, alpha: number, rot = 0, sx = 1): void {
  if (alpha <= 0.004 || r <= 0.05) return;
  ctx.globalAlpha = Math.min(1, alpha);
  if (rot === 0 && sx === 1) {
    ctx.drawImage(img, x - r, y - r, r * 2, r * 2);
  } else {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(sx, 1);
    ctx.drawImage(img, -r, -r, r * 2, r * 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

/** Soft light. `rgb` is "r,g,b". */
export function glow(ctx: Ctx, x: number, y: number, r: number, rgb: string, alpha: number): void {
  const img = stamp(`glow${rgb}`, 64, (c, s) => {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, s);
    g.addColorStop(0, `rgba(${rgb},1)`);
    g.addColorStop(0.25, `rgba(${rgb},0.55)`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g;
    c.fillRect(-s, -s, s * 2, s * 2);
  });
  ctx.globalCompositeOperation = 'lighter';
  put(ctx, img, x, y, r, alpha);
  ctx.globalCompositeOperation = 'source-over';
}

export function sparkle(ctx: Ctx, x: number, y: number, r: number, rgb: string, alpha: number, rot = 0): void {
  const img = stamp(`spark${rgb}`, 96, (c, s) => {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, s * 0.6);
    g.addColorStop(0, `rgba(${rgb},0.8)`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g;
    c.fillRect(-s, -s, s * 2, s * 2);
    const core = c.createRadialGradient(0, 0, 0, 0, 0, s);
    core.addColorStop(0, '#fff');
    core.addColorStop(0.18, '#fff');
    core.addColorStop(0.5, `rgb(${rgb})`);
    c.fillStyle = core;
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8;
      const d = i % 2 ? s * 0.1 : s * 0.95;
      c.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    }
    c.fill();
  });
  put(ctx, img, x, y, r, alpha, rot);
}

/** Three intricate six-armed snowflakes. */
export function flake(ctx: Ctx, x: number, y: number, r: number, variant: number, alpha: number, rot = 0): void {
  const v = variant % 3;
  const img = stamp(`flake${v}`, 160, (c, s) => {
    c.strokeStyle = '#f4faff';
    c.lineCap = 'round';
    c.shadowColor = '#7fc4ff';
    c.shadowBlur = 9;
    c.lineWidth = s * 0.055;
    const branches = [[0.38, 0.24], [0.6, 0.2], [0.2, 0.14]].slice(0, v === 1 ? 2 : 3);
    for (let i = 0; i < 6; i++) {
      c.save();
      c.rotate((i * TAU) / 6);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(0, -s * 0.84);
      for (const [d, len] of branches) {
        for (const side of [-1, 1]) {
          c.moveTo(0, -s * d);
          c.lineTo(side * s * len, -s * (d + len * (v === 2 ? 0.45 : 0.85)));
        }
      }
      if (v === 1) {
        c.moveTo(-s * 0.09, -s * 0.2);
        c.lineTo(s * 0.09, -s * 0.2);
      }
      if (v === 2) {
        c.moveTo(s * 0.05, -s * 0.84);
        c.arc(0, -s * 0.84, s * 0.05, 0, TAU);
      }
      c.stroke();
      c.restore();
    }
  });
  put(ctx, img, x, y, r, alpha, rot);
}

export function star(ctx: Ctx, x: number, y: number, r: number, fill: string, alpha: number, rot = 0): void {
  const img = stamp(`star${fill}`, 96, (c, s) => {
    c.shadowColor = fill;
    c.shadowBlur = 10;
    c.fillStyle = fill;
    c.strokeStyle = 'rgba(255,255,255,0.85)';
    c.lineWidth = s * 0.06;
    c.lineJoin = 'round';
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * TAU) / 10;
      const d = i % 2 ? s * 0.38 : s * 0.8;
      c.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    }
    c.closePath();
    c.fill();
    c.stroke();
  });
  put(ctx, img, x, y, r, alpha, rot);
}

/** Unit heart outline, roughly -1..1, y down. */
export function heartPoint(a: number): { x: number; y: number } {
  return {
    x: Math.pow(Math.sin(a), 3),
    y: -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16,
  };
}

export function heart(ctx: Ctx, x: number, y: number, r: number, fill: string, alpha: number, rot = 0): void {
  const img = stamp(`heart${fill}`, 96, (c, s) => {
    c.shadowColor = fill;
    c.shadowBlur = 8;
    c.fillStyle = fill;
    c.beginPath();
    for (let i = 0; i <= 40; i++) {
      const p = heartPoint((i / 40) * TAU);
      c.lineTo(p.x * s * 0.78, p.y * s * 0.78);
    }
    c.fill();
    c.shadowBlur = 0;
    c.fillStyle = 'rgba(255,255,255,0.6)';
    c.beginPath();
    c.ellipse(-s * 0.36, -s * 0.36, s * 0.15, s * 0.1, -0.7, 0, TAU);
    c.fill();
  });
  put(ctx, img, x, y, r, alpha, rot);
}

/** One faceted ice shard growing from (x, y) along `angle` (0 is straight up). */
export function shard(ctx: Ctx, x: number, y: number, len: number, width: number, angle: number, alpha: number): void {
  if (len < 1 || alpha <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = clamp01(alpha);
  const w = width / 2;
  const neck = -len * 0.78;
  const face = (pts: number[], top: string, bottom: string) => {
    const g = ctx.createLinearGradient(0, -len, 0, 0);
    g.addColorStop(0, top);
    g.addColorStop(1, bottom);
    ctx.fillStyle = g;
    ctx.beginPath();
    for (let i = 0; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.closePath();
    ctx.fill();
  };
  face([-w * 0.75, 0, -w, neck, 0, -len, w * 0.15, neck * 0.95, w * 0.1, 0], 'rgba(245,252,255,0.96)', 'rgba(150,205,255,0.72)');
  face([w * 0.1, 0, w * 0.15, neck * 0.95, 0, -len, w, neck, w * 0.75, 0], 'rgba(170,220,255,0.95)', 'rgba(84,150,238,0.7)');
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = Math.max(0.8, width * 0.05);
  ctx.beginPath();
  ctx.moveTo(-w, neck);
  ctx.lineTo(0, -len);
  ctx.lineTo(w, neck);
  ctx.moveTo(0, -len);
  ctx.lineTo(w * 0.15, neck * 0.95);
  ctx.lineTo(w * 0.1, 0);
  ctx.stroke();
  ctx.restore();
}

export function butterfly(ctx: Ctx, x: number, y: number, r: number, flap: number, tilt: number, alpha: number): void {
  const wing = stamp('wing', 128, (c, s) => {
    const g = c.createLinearGradient(-s, 0, s, 0);
    g.addColorStop(0, 'rgba(130,190,255,0.75)');
    g.addColorStop(1, 'rgba(240,250,255,0.95)');
    c.fillStyle = g;
    c.strokeStyle = 'rgba(255,255,255,0.95)';
    c.lineWidth = s * 0.05;
    c.shadowColor = '#8fd0ff';
    c.shadowBlur = 8;
    for (const [tx, ty, cx, cy] of [[0.75, -0.72, 0.85, 0.05], [0.5, 0.75, 0.75, 0.15]]) {
      c.beginPath();
      c.moveTo(-s * 0.85, 0);
      c.bezierCurveTo(-s * 0.4, ty * s * 1.1, tx * s * 0.6, ty * s * 1.25, tx * s, ty * s * 0.75);
      c.quadraticCurveTo(cx * s, cy * s, -s * 0.85, 0);
      c.fill();
      c.stroke();
    }
    c.lineWidth = s * 0.03;
    c.beginPath();
    for (const [vx, vy] of [[0.5, -0.55], [0.55, -0.2], [0.35, 0.45]]) {
      c.moveTo(-s * 0.8, 0);
      c.lineTo(vx * s, vy * s);
    }
    c.stroke();
  });
  ctx.save();
  ctx.globalAlpha = clamp01(alpha);
  ctx.translate(x, y);
  ctx.rotate(tilt);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side * flap, 1);
    ctx.drawImage(wing, -r * 0.15, -r, r * 2, r * 2);
    ctx.restore();
  }
  ctx.fillStyle = '#eaf6ff';
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.08, r * 0.42, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export function bubble(ctx: Ctx, x: number, y: number, r: number, alpha: number): void {
  const img = stamp('bubble', 192, (c, s) => {
    const R = s * 0.92;
    const g = c.createRadialGradient(0, 0, R * 0.55, 0, 0, R);
    g.addColorStop(0, 'rgba(190,225,255,0.06)');
    g.addColorStop(0.8, 'rgba(190,225,255,0.28)');
    g.addColorStop(1, 'rgba(240,250,255,0.85)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, R, 0, TAU);
    c.fill();
    c.lineCap = 'round';
    c.lineWidth = s * 0.09;
    c.strokeStyle = 'rgba(255,255,255,0.9)';
    c.beginPath();
    c.arc(0, 0, R * 0.74, Math.PI * 1.1, Math.PI * 1.4);
    c.stroke();
    c.strokeStyle = 'rgba(255,190,240,0.55)';
    c.beginPath();
    c.arc(0, 0, R * 0.78, 0.2, 0.9);
    c.stroke();
  });
  put(ctx, img, x, y, r, alpha);
}

export function blossom(ctx: Ctx, x: number, y: number, r: number, fill: string, alpha: number, rot = 0): void {
  const img = stamp(`blossom${fill}`, 128, (c, s) => {
    c.shadowColor = 'rgba(40,20,90,0.35)';
    c.shadowBlur = 5;
    c.strokeStyle = 'rgba(255,255,255,0.75)';
    c.lineWidth = s * 0.05;
    c.fillStyle = fill;
    for (let i = 0; i < 5; i++) {
      c.save();
      c.rotate((i * TAU) / 5);
      c.beginPath();
      c.ellipse(0, -s * 0.48, s * 0.29, s * 0.38, 0, 0, TAU);
      c.fill();
      c.stroke();
      c.restore();
    }
    c.shadowBlur = 0;
    c.fillStyle = '#ffe27a';
    c.beginPath();
    c.arc(0, 0, s * 0.22, 0, TAU);
    c.fill();
  });
  put(ctx, img, x, y, r, alpha, rot);
}

export function candyCane(ctx: Ctx, x: number, y: number, r: number, alpha: number, rot = 0): void {
  const img = stamp('cane', 160, (c, s) => {
    const path = () => {
      c.beginPath();
      c.moveTo(s * 0.22, s * 0.8);
      c.lineTo(s * 0.22, -s * 0.3);
      c.arc(-s * 0.1, -s * 0.3, s * 0.32, 0, Math.PI, true);
    };
    c.lineCap = 'round';
    c.shadowColor = 'rgba(30,10,60,0.4)';
    c.shadowBlur = 5;
    c.strokeStyle = '#fff';
    c.lineWidth = s * 0.3;
    path();
    c.stroke();
    c.shadowBlur = 0;
    c.lineCap = 'butt';
    c.strokeStyle = '#e8304a';
    c.lineWidth = s * 0.24;
    c.setLineDash([s * 0.16, s * 0.18]);
    path();
    c.stroke();
  });
  put(ctx, img, x, y, r, alpha, rot);
}

export function note(ctx: Ctx, x: number, y: number, r: number, fill: string, alpha: number, rot = 0): void {
  const img = stamp(`note${fill}`, 128, (c, s) => {
    c.shadowColor = 'rgba(30,20,90,0.5)';
    c.shadowBlur = 5;
    c.fillStyle = c.strokeStyle = fill;
    c.lineWidth = s * 0.13;
    c.lineCap = c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(-s * 0.2, s * 0.5);
    c.lineTo(-s * 0.2, -s * 0.6);
    c.lineTo(s * 0.55, -s * 0.75);
    c.lineTo(s * 0.55, s * 0.35);
    c.stroke();
    for (const [nx, ny] of [[-0.4, 0.52], [0.35, 0.37]]) {
      c.beginPath();
      c.ellipse(nx * s, ny * s, s * 0.25, s * 0.18, -0.35, 0, TAU);
      c.fill();
    }
  });
  put(ctx, img, x, y, r, alpha, rot);
}

export function snowball(ctx: Ctx, x: number, y: number, r: number, alpha: number): void {
  const img = stamp('snowball', 96, (c, s) => {
    const g = c.createRadialGradient(-s * 0.3, -s * 0.35, s * 0.1, 0, 0, s * 0.85);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.6, '#eaf3ff');
    g.addColorStop(1, '#a9c6f5');
    c.shadowColor = 'rgba(20,30,100,0.45)';
    c.shadowBlur = 6;
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, s * 0.82, 0, TAU);
    c.fill();
  });
  put(ctx, img, x, y, r, alpha);
}
