export type Target = 'mage' | 'princess' | 'tabby' | 'tree' | 'aurora' | 'open';

export interface GestureHandlers {
  hitTest(x: number, y: number): Target;
  tap(target: Target, x: number, y: number): void;
  trail(id: number, x0: number, y0: number, x1: number, y1: number): void;
  petStart(id: number, x: number, y: number): void;
  petMove(id: number, x: number, y: number): void;
  petEnd(id: number): void;
}

interface Track {
  target: Target;
  startX: number;
  startY: number;
  x: number;
  y: number;
  moved: boolean;
}

/** Movement beyond this many CSS pixels is a drag rather than a tap. */
export const TAP_SLOP = 12;

/**
 * Tracks each pointer independently. A gesture belongs to whatever it started on:
 * open sky or snow draws ice trails, Tabby can be stroked, and a wobbly press that
 * is released on the same character still counts as a tap for small hands.
 */
export class GestureTracker {
  private tracks = new Map<number, Track>();

  constructor(private readonly on: GestureHandlers) {}

  down(id: number, x: number, y: number): void {
    this.cancel(id);
    this.tracks.set(id, { target: this.on.hitTest(x, y), startX: x, startY: y, x, y, moved: false });
  }

  move(id: number, x: number, y: number): void {
    const t = this.tracks.get(id);
    if (!t) return;
    const draws = t.target === 'open' || t.target === 'aurora';
    if (!t.moved && Math.hypot(x - t.startX, y - t.startY) > TAP_SLOP) {
      t.moved = true;
      if (t.target === 'tabby') this.on.petStart(id, x, y);
    }
    if (t.moved) {
      if (draws) this.on.trail(id, t.x, t.y, x, y);
      else if (t.target === 'tabby') this.on.petMove(id, x, y);
      t.x = x;
      t.y = y;
    }
  }

  up(id: number, x: number, y: number): void {
    const t = this.tracks.get(id);
    if (!t) return;
    this.tracks.delete(id);
    if (!t.moved) this.on.tap(t.target, t.startX, t.startY);
    else if (t.target === 'tabby') this.on.petEnd(id);
    else if (t.target !== 'open' && t.target !== 'aurora' && this.on.hitTest(x, y) === t.target)
      this.on.tap(t.target, x, y);
  }

  cancel(id: number): void {
    const t = this.tracks.get(id);
    if (!t) return;
    this.tracks.delete(id);
    if (t.moved && t.target === 'tabby') this.on.petEnd(id);
  }

  cancelAll(): void {
    for (const id of [...this.tracks.keys()]) this.cancel(id);
  }
}
