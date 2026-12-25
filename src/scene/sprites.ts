import data from './sprites.json';

export type SpriteKey = 'mage' | 'princess' | 'tabby' | 'tree';
export type Point = [number, number];

export interface SpriteMeta {
  file: string;
  width: number;
  height: number;
  /** Coarse silhouette, rows of 0/1, generated from the alpha channel. */
  mask: string[];
}

export const SPRITES: Record<SpriteKey, SpriteMeta> = data;
/** Anchors are normalized to the trimmed sprite. */
export const HAND = data.mage.hand as Point;
export const STAR = data.tree.star as Point;
/** The star's five points, clockwise from the top. */
export const STAR_TIPS: Point[] = [[0.499, 0.005], [0.598, 0.053], [0.568, 0.13], [0.434, 0.132], [0.402, 0.054]];
export const BULBS = data.tree.bulbs as Point[];
/** x, y, radius as a fraction of sprite width */
export const ORNAMENTS = data.tree.ornaments as [number, number, number][];
/** A round piece of plain branches, in the same units, used to cover a missing ball. */
export const BRANCH = data.tree.branch as [number, number, number];
export const MOUTH = { tabby: data.tabby.mouth as Point, princess: data.princess.mouth as Point };

export const spriteUrl = (key: SpriteKey, base = import.meta.env.BASE_URL) => base + SPRITES[key].file;
