import type { Effect, Frame } from './types';

export const HANDOVER = 0.35;
const FADE_IN = 0.2;
const FADE_OUT = 0.7;

/** Owns the single large effect. A new one takes over at once while the old one fades away. */
export class EffectDirector {
  private current: { effect: Effect; age: number } | null = null;
  private leaving: { effect: Effect; age: number; from: number; left: number } | null = null;

  get activeId(): string | null {
    return this.current?.effect.id ?? null;
  }

  get leavingId(): string | null {
    return this.leaving?.effect.id ?? null;
  }

  play(effect: Effect): void {
    if (this.current) {
      const { effect: old, age } = this.current;
      this.leaving = { effect: old, age, from: this.visibility(old, age), left: HANDOVER };
    }
    this.current = { effect, age: 0 };
  }

  update(dt: number): void {
    if (this.leaving) {
      this.leaving.age += dt;
      this.leaving.left -= dt;
      if (this.leaving.left <= 0) this.leaving = null;
    }
    if (this.current) {
      this.current.age += dt;
      if (this.current.age >= this.current.effect.duration) this.current = null;
    }
  }

  draw(f: Frame): void {
    if (this.leaving) {
      const { effect, age, from, left } = this.leaving;
      effect.draw(f, age, from * (left / HANDOVER));
    }
    if (this.current) {
      const { effect, age } = this.current;
      effect.draw(f, age, this.visibility(effect, age));
    }
  }

  clear(): void {
    this.current = this.leaving = null;
  }

  private visibility(effect: Effect, age: number): number {
    return Math.max(0, Math.min(1, age / FADE_IN, (effect.duration - age) / FADE_OUT));
  }
}
