import { TAU, type Ctx } from '../effects/draw';
import type { SceneLayout } from './layout';
import { SPRITES, STAR } from './sprites';

/** The painted star's outline, clockwise, in pixels of the runtime tree art. */
const OUTLINE = [
  [479, 3], [483, 1.5], [487, 3], [514, 60], [580, 63], [583, 67], [581, 72], [534, 113], [552, 167], [551, 172], [546, 173.5],
  [484, 141.5], [422, 175], [416, 172], [417, 167], [434.5, 114], [386, 73], [385, 68], [389, 65], [454, 60],
].map(([x, y]) => [x / SPRITES.tree.width, y / SPRITES.tree.height]);

const pct = (v: number) => `${+(v * 100).toFixed(3)}%`;
/** Hides the painted star, so the turning copy is the only one. */
const HOLE = `polygon(evenodd, ${[[-0.5, -0.5], [1.5, -0.5], [1.5, 1.5], [-0.5, 1.5], [-0.5, -0.5], ...OUTLINE, OUTLINE[0]]
  .map(([x, y]) => `${pct(x)} ${pct(y)}`).join(', ')})`;

const TOP_SPEED = 6.6; // radians per second, about one turn a second
const PICK_UP = 9;
const SLOW_DOWN = 4.5;

/** Turns the star on top of the tree: quickly up to speed, then gently back to upright. */
export class StarSpin {
  /** Radians clockwise from upright. */
  angle = 0;
  private speed = 0;
  private goal = 0;
  private art: HTMLCanvasElement | null = null;

  constructor(private readonly tree: HTMLImageElement, private readonly sprite: HTMLElement) {}

  get turning(): boolean {
    return this.goal > 0;
  }

  /** Another tap while it turns keeps it going instead of starting over. */
  spin(reduced: boolean): void {
    this.goal = (Math.ceil(this.angle / TAU) + (reduced ? 1 : 3)) * TAU;
    this.sprite.style.clipPath = HOLE;
  }

  update(dt: number, reduced: boolean): void {
    if (!this.turning) return;
    const left = this.goal - this.angle;
    const top = reduced ? 2 : TOP_SPEED;
    this.speed = Math.max(0.12, Math.min(top, this.speed + PICK_UP * dt, Math.sqrt(2 * SLOW_DOWN * left)));
    this.angle += this.speed * dt;
    if (this.angle >= this.goal - 0.004) {
      this.angle = this.speed = this.goal = 0;
      this.sprite.style.clipPath = '';
    }
  }

  draw(c: Ctx, l: SceneLayout): void {
    if (!this.turning) return;
    const { tree } = l.boxes;
    c.save();
    c.translate(l.star.x, l.star.y);
    c.rotate(this.angle);
    c.drawImage(this.cut(), -STAR[0] * tree.w, -STAR[1] * tree.h, tree.w, tree.h * 0.14);
    c.restore();
  }

  /** The star alone, on a strip as wide as the tree. */
  private cut(): HTMLCanvasElement {
    if (this.art) return this.art;
    const { naturalWidth: w, naturalHeight: h } = this.tree;
    const art = document.createElement('canvas');
    art.width = w;
    art.height = Math.round(h * 0.14);
    const c = art.getContext('2d')!;
    c.beginPath();
    for (const [x, y] of OUTLINE) c.lineTo(x * w, y * h);
    c.clip();
    c.drawImage(this.tree, 0, 0);
    return (this.art = art);
  }
}
