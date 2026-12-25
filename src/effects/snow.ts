import type { SceneLayout } from '../scene/layout';
import { flake, glow, type Ctx } from './draw';
import { rng } from './rng';

interface Flake { x: number; y: number; z: number; phase: number }

/** Quiet falling snow; near flakes pass in front of the characters but stay small and faint. */
export class Snow {
  private readonly flakes: Flake[];

  constructor(count: number) {
    const r = rng(77);
    this.flakes = Array.from({ length: count }, () => ({ x: r(), y: r(), z: r(), phase: r() * 7 }));
  }

  draw(back: Ctx, front: Ctx, l: SceneLayout, time: number, reduced: boolean): void {
    const pace = reduced ? 0.35 : 1;
    this.flakes.forEach((p, i) => {
      const speed = (0.028 + p.z * 0.035) * pace;
      const y = ((p.y + (time * speed * l.unit) / l.h) % 1) * (l.h + 20) - 10;
      const x = (((p.x + Math.sin(time * 0.35 * pace + p.phase) * 0.012 + time * 0.0022 * pace) % 1 + 1) % 1) * l.w;
      const near = i % 4 === 0;
      const size = l.unit * (0.003 + p.z * 0.0045);
      if (near && i % 12 === 0) flake(front, x, y, size * 1.9, i, 0.55, time * 0.3 + p.phase);
      else glow(near ? front : back, x, y, size * 1.5, '240,247,255', near ? 0.6 : 0.8);
    });
  }
}
