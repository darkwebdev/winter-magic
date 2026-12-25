import { clamp01, easeBack, easeOut, TAU, type Ctx } from '../effects/draw';
import type { Box } from './layout';
import { BRANCH, ORNAMENTS } from './sprites';

/** Colors a new ball can have. `from` is the painted ball it copies; `hue` recolors that copy. */
export const BALL_KINDS = [
  { id: 'red', from: 4, hue: null, rgb: '255,95,105' },
  { id: 'gold', from: 7, hue: null, rgb: '255,214,110' },
  { id: 'blue', from: 13, hue: null, rgb: '105,185,255' },
  { id: 'pink', from: 4, hue: 318, rgb: '255,130,220' },
  { id: 'purple', from: 4, hue: 272, rgb: '195,140,255' },
  { id: 'green', from: 4, hue: 150, rgb: '110,245,170' },
] as const;
/** What the artist painted at each spot, as indexes into BALL_KINDS. */
export const PAINTED = [0, 2, 1, 0, 0, 1, 2, 1, 0, 0, 1, 1, 0, 2];

const SWELL = 0.1;
/** Seconds after the tap when the new ball starts to grow, and how long it takes. */
export const REGROW_AT = 0.75;
const REGROW = 0.8;

interface Slot { kind: number; next: number; age: number | null; fresh: boolean }

/** Scale of the ball hanging at a spot `age` seconds after its tap, and whether it is already the new one. */
export function ballAt(age: number, reduced = false): { scale: number; fresh: boolean } {
  if (age < SWELL) return { scale: reduced ? 1 : 1 + (age / SWELL) * 0.18, fresh: false };
  const t = (age - REGROW_AT) / REGROW;
  return { scale: t <= 0 ? 0 : Math.max(0, reduced ? easeOut(t) : easeBack(t)), fresh: true };
}

/** The tree's balls: which color hangs where, and the canvas over the tree that shows every change. */
export class Balls {
  private readonly slots: Slot[] = PAINTED.map((kind) => ({ kind, next: kind, age: null, fresh: false }));
  private readonly art = new Map<number, HTMLCanvasElement>();
  private patch: HTMLCanvasElement | null = null;
  private dirty = false;

  constructor(private readonly tree: CanvasImageSource & { naturalWidth: number; naturalHeight: number }) {}

  /** The ball under a finger, with some room for small fingers; null between balls or where one is still growing. */
  hit(b: Box, x: number, y: number): number | null {
    let best: number | null = null;
    let nearest = Infinity;
    ORNAMENTS.forEach(([nx, ny, nr], i) => {
      const edge = Math.hypot(x - b.x - nx * b.w, y - b.y - ny * b.h) - Math.max(nr * b.w * 1.15, 17);
      if (edge < 0 && edge < nearest && this.slots[i].age === null) {
        nearest = edge;
        best = i;
      }
    });
    return best;
  }

  /** Bursts a ball and returns the color it had. `pick` is 0..1 and chooses the next color. */
  pop(i: number, pick: number): number {
    const s = this.slots[i];
    const others = BALL_KINDS.map((_, k) => k).filter((k) => k !== s.kind);
    s.next = others[Math.min(others.length - 1, Math.floor(pick * others.length))];
    s.age = 0;
    s.fresh = true;
    return s.kind;
  }

  /** A ball is bursting or growing, or the canvas waits for a repaint. */
  get changing(): boolean {
    return this.dirty || this.slots.some((s) => s.age !== null);
  }

  kindAt(i: number): number {
    return this.slots[i].kind;
  }

  resized(): void {
    this.dirty = true;
  }

  /** Repaints only while something changes. */
  update(c: Ctx, dt: number, reduced: boolean): void {
    for (const s of this.slots) {
      if (s.age === null) continue;
      s.age += dt;
      this.dirty = true;
      if (s.age >= REGROW_AT + REGROW) {
        s.kind = s.next;
        s.age = null;
      }
    }
    if (!this.dirty) return;
    this.dirty = false;
    const W = c.canvas.width;
    const H = c.canvas.height;
    c.clearRect(0, 0, W, H);
    this.slots.forEach((s, i) => {
      if (!s.fresh) return;
      const [nx, ny, nr] = ORNAMENTS[i];
      const r = nr * W;
      const { scale, fresh } = s.age === null ? { scale: 1, fresh: false } : ballAt(s.age, reduced);
      this.cover(c, nx * W, ny * H, r, i);
      // hangs from its cap, so it grows downward
      this.ball(c, fresh ? s.next : s.kind, nx * W, ny * H - r + r * scale, r * scale);
    });
  }

  /** The ball now at spot `i`, drawn anywhere at any size; nothing while the spot is empty. */
  draw(c: Ctx, i: number, x: number, y: number, r: number): void {
    if (this.slots[i].age === null) this.ball(c, this.slots[i].kind, x, y, r);
  }

  private ball(c: Ctx, kind: number, x: number, y: number, r: number): void {
    if (r < 0.5) return;
    const R = r * 1.03;
    c.drawImage(this.artOf(kind), x - R, y - R, R * 2, R * 2);
  }

  private artOf(kind: number): HTMLCanvasElement {
    let img = this.art.get(kind);
    if (!img) {
      const { from, hue } = BALL_KINDS[kind];
      img = this.cut(ORNAMENTS[from], 1.03, (c, s) => {
        if (hue === null) return;
        c.globalCompositeOperation = 'hue';
        c.fillStyle = `hsl(${hue} 90% 50%)`;
        c.fillRect(-s, -s, s * 2, s * 2);
      });
      this.art.set(kind, img);
    }
    return img;
  }

  /** Branches in shadow where a ball used to hang, with a soft edge that melts into the tree. */
  private cover(c: Ctx, x: number, y: number, r: number, i: number): void {
    this.patch ??= this.cut(BRANCH, 1, (p, s) => {
      p.fillStyle = 'rgba(6,34,20,0.3)';
      p.fillRect(-s, -s, s * 2, s * 2);
    }, 0.88);
    const R = r * 1.12;
    c.save();
    c.translate(x, y);
    c.rotate(((i * 5) % 7 - 3) * 0.16);
    c.drawImage(this.patch, -R, -R, R * 2, R * 2);
    c.restore();
  }

  /** A round piece of the tree art; `solid` is where its edge starts to fade. */
  private cut([nx, ny, nr]: readonly number[], grow: number, tint: (c: Ctx, half: number) => void, solid = 0.97): HTMLCanvasElement {
    const { naturalWidth: w, naturalHeight: h } = this.tree;
    const half = nr * w * grow;
    const size = Math.ceil(half * 2);
    const img = document.createElement('canvas');
    img.width = img.height = size;
    const c = img.getContext('2d')!;
    c.translate(size / 2, size / 2);
    c.drawImage(this.tree, nx * w - half, ny * h - half, half * 2, half * 2, -size / 2, -size / 2, size, size);
    tint(c, size / 2);
    c.globalCompositeOperation = 'destination-in';
    const g = c.createRadialGradient(0, 0, 0, 0, 0, size / 2);
    g.addColorStop(clamp01(solid), '#000');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, size / 2, 0, TAU);
    c.fill();
    return img;
  }
}
