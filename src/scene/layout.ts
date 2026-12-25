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

function wide(w: number, h: number, safe: Insets): SceneLayout {
  const innerW = w - safe.left - safe.right;
  const unit = Math.min(h - safe.top - safe.bottom * 0.5, innerW / 1.36);
  // 1 on a phone held sideways: little height but plenty of width, so everyone grows and spreads out
  const k = clamp((500 - h) / 80, 0, 1) * clamp((innerW / h - 1.6) / 0.3, 0, 1);
  const contentW = Math.min(innerW, unit * lerp(2.04, 2.35, k));
  const x0 = safe.left + (innerW - contentW) / 2;
  const base = h - safe.bottom * 0.5;
  // 0 on 4:3 screens, 1 on 16:9, a little more on long phones
  const s = clamp((contentW / unit - 1.36) / 0.42, 0, 1.6);
  const X = (roomy: number, big: number) => x0 + lerp(roomy, big, k) * unit;
  const size = {
    tree: lerp(0.8, 0.92, k), mage: lerp(0.54, 0.62, k), tabby: lerp(0.33, 0.42, k), princess: lerp(0.42, 0.55, k),
  };
  const c = contentW / unit;
  const treeX = c - 0.03 - 0.92 * aspect('tree');
  const mageRight = 0.02 + 0.62 * aspect('mage');
  // with enough height the princess stands beside the tree; squarer screens let her overlap its edge
  const mageL = 0.02 + 0.03 * s;
  const princessL = 1.06 + 0.43 * s;
  const treeL = Math.max(0.745, princessL - 0.57);
  const tabbyL = Math.max(0.53, (mageL + 0.54 * aspect('mage') + treeL - 0.33 * aspect('tabby')) / 2);

  const boxes = {
    tree: place('tree', size.tree * unit, X(treeL, treeX), base - lerp(0.13, 0.055, k) * unit),
    mage: place('mage', size.mage * unit, X(mageL, 0.02), base - lerp(0.065, 0.045, k) * unit),
    tabby: place('tabby', size.tabby * unit, X(tabbyL, (mageRight + treeX - 0.42 * aspect('tabby')) / 2), base - 0.03 * unit),
    princess: place('princess', size.princess * unit, X(princessL, c - 0.01 - 0.55 * aspect('princess')), base - lerp(0.05, 0.035, k) * unit),
  };
  const hand = at(boxes.mage, HAND);
  const star = at(boxes.tree, STAR);
  return {
    w, h, tall: false, unit, boxes, hand, star,
    horizon: base - 0.3 * unit,
    tabbyRange: [boxes.mage.x + boxes.mage.w + 0.01 * unit, boxes.princess.x - boxes.tabby.w * 0.88],
    gift: { x: boxes.tree.x + 0.2 * boxes.tree.w, y: Math.min(boxes.tree.y + boxes.tree.h * 1.03, base - 0.04 * unit) },
    sky: { x: hand.x + (star.x - hand.x) * 0.46, y: base - lerp(0.76, 0.79, k) * unit, r: 0.17 * unit },
    arch: { x: boxes.tabby.x + boxes.tabby.w / 2, y: base - 0.17 * unit, r: 0.25 * unit },
  };
}

function tall(w: number, h: number, safe: Insets): SceneLayout {
  const innerW = w - safe.left - safe.right;
  const unit = Math.min(innerW, h * 0.585);
  const contentW = Math.min(innerW, unit * 1.3);
  const x0 = safe.left + (innerW - contentW) / 2;
  // the tree stands lower than the mage, so her hand is level with its narrow tip and has open sky
  const mageH = 0.57 * unit;
  const mageBottom = h * 0.66;
  const treeH = 0.84 * unit;
  const treeW = (treeH * SPRITES.tree.width) / SPRITES.tree.height;
  const princessH = 0.52 * unit;
  const princessW = (princessH * SPRITES.princess.width) / SPRITES.princess.height;

  const boxes = {
    tree: place('tree', treeH, x0 + 0.995 * contentW - treeW, mageBottom + 0.28 * mageH),
    mage: place('mage', mageH, x0 + 0.01 * contentW, mageBottom),
    tabby: place('tabby', 0.4 * unit, x0 + 0.13 * contentW, h * 0.945 - safe.bottom * 0.4),
    princess: place('princess', princessH, x0 + 0.985 * contentW - princessW, h * 0.905 - safe.bottom * 0.4),
  };
  const star = at(boxes.tree, STAR);
  const skyTop = safe.top;
  const skyH = Math.min(boxes.mage.y, boxes.tree.y) - skyTop;
  return {
    w, h, tall: true, unit, boxes, star,
    hand: at(boxes.mage, HAND),
    horizon: h * 0.6,
    tabbyRange: [x0 + 0.02 * contentW, boxes.princess.x - boxes.tabby.w * 1.02],
    gift: { x: (boxes.tabby.x + boxes.tabby.w + boxes.princess.x) / 2, y: boxes.princess.y + boxes.princess.h },
    sky: { x: x0 + contentW * 0.5, y: skyTop + skyH * 0.5, r: Math.min(unit * 0.3, skyH * 0.4) },
    arch: { x: boxes.tabby.x + boxes.tabby.w * 0.5, y: boxes.tabby.y + boxes.tabby.h * 0.9, r: 0.24 * unit },
  };
}
