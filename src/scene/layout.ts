import { HAND, SPRITES, STAR, type Point, type SpriteKey } from './sprites';

export interface Box { x: number; y: number; w: number; h: number }
export interface Insets { top: number; right: number; bottom: number; left: number }
export interface XY { x: number; y: number }

export interface SceneLayout {
  w: number;
  h: number;
  tall: boolean;
  /** Reference size every effect scales from. */
  unit: number;
  horizon: number;
  boxes: Record<SpriteKey, Box>;
  hand: XY;
  star: XY;
  /** Centre and radius of the largest open patch of sky. */
  sky: XY & { r: number };
  /** How far left and right Tabby's left edge may go when he hops. */
  tabbyRange: [number, number];
  /** Clear snow for the temporary gift. */
  gift: XY;
  /** Where the temporary ice arch stands. */
  arch: XY & { r: number };
}

export const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const at = (b: Box, [nx, ny]: Point | readonly number[]): XY => ({ x: b.x + nx * b.w, y: b.y + ny * b.h });

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const aspect = (key: SpriteKey) => SPRITES[key].width / SPRITES[key].height;

/** Box from a height, a bottom edge, and a left edge. */
function place(key: SpriteKey, height: number, left: number, bottom: number): Box {
  const w = (height * SPRITES[key].width) / SPRITES[key].height;
  return { x: left, y: bottom - height, w, h: height };
}

export function computeLayout(w: number, h: number, safe: Insets = NO_INSETS): SceneLayout {
  return w / h >= 1.15 ? wide(w, h, safe) : tall(w, h, safe);
}

/** Side by side: whatever width the four do not need becomes even gaps between them. */
function wide(w: number, h: number, safe: Insets): SceneLayout {
  const innerW = w - safe.left - safe.right;
  const unit = Math.min(h - safe.top - safe.bottom * 0.5, innerW / 1.58);
  const c = Math.min(innerW / unit, 2.5);
  // the wider the picture, the bigger everyone grows
  const k = clamp((c - 1.6) / 0.55, 0, 1);
  const size = {
    tree: lerp(0.8, 0.92, k), mage: lerp(0.54, 0.62, k), tabby: lerp(0.33, 0.42, k), princess: lerp(0.42, 0.55, k),
  };
  const width = (key: SpriteKey) => size[key] * aspect(key);
  const free = c - width('mage') - width('tabby') - width('tree') - width('princess');
  const edge = clamp(free * 0.14, 0.015, 0.12);
  const gap = (free - 2 * edge) / 3;
  const x0 = safe.left + (innerW - c * unit) / 2;
  const base = h - safe.bottom * 0.5;
  // squarer screens have height to spare, so the tree steps back and up, away from the others
  const back = Math.min(0.14, (base - safe.top) / unit - 1);
  const mageL = edge;
  const tabbyL = mageL + width('mage') + gap;
  const treeL = tabbyL + width('tabby') + gap;
  const princessL = treeL + width('tree') + gap;

  const put = (key: SpriteKey, left: number, up: number) => place(key, size[key] * unit, x0 + left * unit, base - up * unit);
  const boxes = {
    tree: put('tree', treeL, lerp(0.13, 0.05, k) + back),
    mage: put('mage', mageL, lerp(0.065, 0.045, k) + back * 0.6),
    tabby: put('tabby', tabbyL, 0.03),
    princess: put('princess', princessL, lerp(0.05, 0.035, k)),
  };
  const hand = at(boxes.mage, HAND);
  const star = at(boxes.tree, STAR);
  return {
    w, h, tall: false, unit, boxes, hand, star,
    horizon: base - (0.3 + back * 0.6) * unit,
    tabbyRange: [boxes.mage.x + boxes.mage.w + Math.min(0.01, gap) * unit, boxes.princess.x - boxes.tabby.w * 0.88],
    gift: { x: boxes.tree.x + 0.2 * boxes.tree.w, y: Math.min(boxes.tree.y + boxes.tree.h * 1.03, base - 0.04 * unit) },
    sky: { x: hand.x + (star.x - hand.x) * 0.46, y: base - (lerp(0.76, 0.79, k) + back) * unit, r: 0.17 * unit },
    arch: { x: boxes.tabby.x + boxes.tabby.w / 2, y: base - 0.17 * unit, r: 0.25 * unit },
  };
}

/** Too narrow for a row: a zigzag from the mage down to the tree, Tabby and the princess. */
function tall(w: number, h: number, safe: Insets): SceneLayout {
  const innerW = w - safe.left - safe.right;
  const innerH = h - safe.top - safe.bottom * 0.4;
  // e: 0 on a phone, where they stack; 1 on a nearly square screen, where they stand almost in a row
  const unitAt = (e: number) => Math.min(innerW, (innerH * 0.76) / lerp(1.36, 1.14, e));
  let e = 0;
  for (let step = 0.5; step > 0.001; step /= 2) if ((innerW / unitAt(e + step) - 1) / 0.55 > e + step) e += step;
  const unit = unitAt(e);
  const c = Math.min(innerW / unit, 1.75);
  const x0 = safe.left + (innerW - c * unit) / 2;
  const spare = Math.max(0, innerH * 0.76 - lerp(1.36, 1.14, e) * unit);
  const ground = h - safe.bottom * 0.4 - innerH * 0.045 - spare * 0.3;

  const treeUp = lerp(0.44, 0.3, e);
  const mageUp = treeUp + lerp(0.33, 0.04, e);
  const put = (key: SpriteKey, height: number, left: number, up: number) => place(key, height * unit, x0 + left * unit, ground - up * unit);
  const boxes = {
    tree: put('tree', 0.84, c - 0.005 - lerp(0, 0.2, e) - 0.84 * aspect('tree'), treeUp),
    mage: put('mage', 0.57, 0.01 + 0.04 * e, mageUp),
    tabby: put('tabby', 0.42, lerp(0.12, 0.5, e), -0.02),
    princess: put('princess', 0.52, c - 0.015 - 0.52 * aspect('princess'), 0),
  };
  const star = at(boxes.tree, STAR);
  const skyTop = safe.top;
  const skyH = Math.min(boxes.mage.y, boxes.tree.y) - skyTop;
  return {
    w, h, tall: true, unit, boxes, star,
    hand: at(boxes.mage, HAND),
    horizon: ground - (mageUp + 0.11) * unit,
    tabbyRange: [x0 + 0.02 * unit, boxes.princess.x - boxes.tabby.w * 1.02],
    gift: { x: (boxes.tabby.x + boxes.tabby.w + boxes.princess.x) / 2, y: boxes.princess.y + boxes.princess.h },
    sky: { x: x0 + c * unit * 0.5, y: skyTop + skyH * 0.5, r: Math.min(unit * 0.3, skyH * 0.4) },
    arch: { x: boxes.tabby.x + boxes.tabby.w * 0.5, y: boxes.tabby.y + boxes.tabby.h * 0.9, r: 0.24 * unit },
  };
}
