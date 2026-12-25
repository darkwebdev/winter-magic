import type { SceneLayout } from './layout';

/** A resting place along Tabby's strip of snow, 0 (left end) to 1 (right end). */
export type Perch = number;

/** The next perch: a third to two thirds of his own width away, on a random side with room. */
export function nextPerch(l: SceneLayout, random: () => number = Math.random): Perch {
  const { x, w } = l.boxes.tabby;
  const [min, max] = l.tabbyRange;
  const step = w * (0.33 + random() * 0.33);
  const side = random() < 0.5 ? -1 : 1;
  const fits = (to: number) => to >= min && to <= max;
  let to = x + side * step;
  if (!fits(to)) to = x - side * step;
  if (!fits(to)) to = x - min > max - x ? min : max;
  return (to - min) / (max - min);
}

/** The same scene with Tabby, and the magic that appears around him, at a perch. */
export function placeTabby(l: SceneLayout, perch: Perch | null): SceneLayout {
  if (perch === null) return l;
  const [min, max] = l.tabbyRange;
  const tabby = { ...l.boxes.tabby, x: min + (max - min) * perch };
  const moved = { ...l, boxes: { ...l.boxes, tabby } };
  if (!l.tall) return moved;
  // on tall screens the gift takes whichever side of him has more room
  const right = tabby.x + tabby.w;
  const giftX = l.boxes.princess.x - right > tabby.x ? (right + l.boxes.princess.x) / 2 : tabby.x / 2;
  return {
    ...moved,
    gift: { ...l.gift, x: giftX },
    arch: { ...l.arch, x: Math.max(l.arch.r * 1.1, tabby.x + tabby.w / 2) },
  };
}
