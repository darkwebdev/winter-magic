import { flake, glow, sparkle, type Ctx } from './draw';

interface Mote { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; kind: number }

export const TRAIL_CAP = 260;

/** Short-lived ice dust left by a finger on open snow or sky. */
export class IceTrail {
  private motes: Mote[] = [];
  private seq = 0;

  get size(): number {
    return this.motes.length;
  }

  add(x0: number, y0: number, x1: number, y1: number, unit: number): void {
    const steps = Math.min(24, Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / (unit * 0.014))));
    for (let i = 1; i <= steps; i++) {
      const n = this.seq++;
      const wobble = Math.sin(n * 12.9);
      this.motes.push({
        x: x0 + ((x1 - x0) * i) / steps + wobble * unit * 0.007,
        y: y0 + ((y1 - y0) * i) / steps + Math.cos(n * 7.3) * unit * 0.007,
        vx: wobble * unit * 0.02, vy: unit * (0.015 + 0.02 * Math.abs(wobble)),
        age: 0, life: 0.8 + Math.abs(wobble) * 0.7, size: 0.7 + Math.abs(Math.cos(n * 3.1)) * 0.6, kind: n % 7,
      });
    }
    if (this.motes.length > TRAIL_CAP) this.motes.splice(0, this.motes.length - TRAIL_CAP);
  }

  update(dt: number): void {
    for (const m of this.motes) {
      m.age += dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
    }
    this.motes = this.motes.filter((m) => m.age < m.life);
  }

  draw(c: Ctx, unit: number): void {
    for (const m of this.motes) {
      const a = 1 - m.age / m.life;
      const s = unit * 0.016 * m.size;
      if (m.kind === 0) flake(c, m.x, m.y, s * 1.5, m.kind, a, m.age);
      else if (m.kind < 3) sparkle(c, m.x, m.y, s, '150,215,255', a);
      else glow(c, m.x, m.y, s * 1.3, '130,200,255', a * 0.8);
    }
  }
}
