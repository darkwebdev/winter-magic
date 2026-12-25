import type { Balls } from '../scene/balls';
import type { SceneLayout } from '../scene/layout';
import type { Aurora } from './aurora';
import type { Ctx } from './draw';

/** What an effect may see and touch while it draws one frame. */
export interface Frame {
  /** Between the tree and the characters, so big magic never covers a face. */
  back: Ctx;
  /** In front of everybody; keep it small and light. */
  front: Ctx;
  layout: SceneLayout;
  aurora: Aurora;
  tree: HTMLImageElement;
  balls: Balls;
  /** How far the star has turned, in radians. */
  starAngle: number;
  time: number;
  reduced: boolean;
  /** 0..1 loudness of the song, or null when no song is playing. */
  music: number | null;
  /** Raise the northern lights for this frame. */
  boostAurora(amount: number): void;
}

export interface Effect {
  id: string;
  /** Seconds. */
  duration: number;
  start?(aurora: Aurora): void;
  /** `k` is the overall 0..1 visibility, including any hand-over to a newer effect. */
  draw(f: Frame, age: number, k: number): void;
}

export interface EffectDef {
  id: string;
  /** `density` scales particle counts down on phones and for reduced motion. */
  create(density: number, seed: number): Omit<Effect, 'id'>;
}

export const makeEffect = (def: EffectDef, density: number, seed: number): Effect => ({
  id: def.id,
  ...def.create(density, seed),
});
