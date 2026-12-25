import type { Box, SceneLayout } from './layout';
import { HAND, SPRITES, STAR, type SpriteKey } from './sprites';

/** Front to back. */
export const Z_ORDER: readonly SpriteKey[] = ['tabby', 'princess', 'mage', 'tree'];

export function hitsSprite(key: SpriteKey, box: Box, x: number, y: number): boolean {
  const { mask } = SPRITES[key];
  const row = Math.floor(((y - box.y) / box.h) * mask.length);
  const col = Math.floor(((x - box.x) / box.w) * mask[0].length);
  return mask[row]?.[col] === '1';
}

/** Is this tap on the tree meant for its star? A little generous, for small fingers. */
export function hitsStar(tree: Box, x: number, y: number): boolean {
  return Math.hypot(x - tree.x - STAR[0] * tree.w, y - tree.y - STAR[1] * tree.h) < Math.max(tree.w * 0.115, 24);
}

/**
 * Exact silhouettes first, so an overlapping bounding box never steals a tap,
 * then a small forgiving ring for near misses.
 */
export function pickSprite(layout: SceneLayout, x: number, y: number): SpriteKey | null {
  const { mage } = layout.boxes;
  for (const key of Z_ORDER) {
    if (hitsSprite(key, layout.boxes[key], x, y)) return key;
    // the gaps between her spread fingers belong to the mage, not the tree behind them
    if (key === 'mage' && Math.hypot(x - mage.x - HAND[0] * mage.w, y - mage.y - HAND[1] * mage.h) < mage.w * 0.08) return key;
  }
  for (const reach of [8, 16]) {
    for (const key of Z_ORDER) {
      for (let a = 0; a < 8; a++) {
        const px = x + Math.cos((a * Math.PI) / 4) * reach;
        const py = y + Math.sin((a * Math.PI) / 4) * reach;
        if (hitsSprite(key, layout.boxes[key], px, py)) return key;
      }
    }
  }
  return null;
}
