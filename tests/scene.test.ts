import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { hitsSprite, pickSprite } from '../src/scene/hitTest';
import { at, computeLayout, NO_INSETS, type Insets } from '../src/scene/layout';
import { BULBS, HAND, MOUTH, ORNAMENTS, SPRITES, spriteUrl, STAR, type SpriteKey } from '../src/scene/sprites';

const KEYS = Object.keys(SPRITES) as SpriteKey[];
const NOTCH_TALL: Insets = { top: 47, right: 0, bottom: 34, left: 0 };
const NOTCH_WIDE: Insets = { top: 0, right: 47, bottom: 21, left: 47 };
const VIEWS: [number, number, Insets][] = [
  [360, 640, NO_INSETS], [390, 844, NOTCH_TALL], [844, 390, NOTCH_WIDE], [768, 1024, NO_INSETS],
  [1024, 768, NO_INSETS], [1440, 900, NO_INSETS], [2560, 1080, NO_INSETS], [900, 900, NO_INSETS], [667, 375, NO_INSETS],
  // phones held sideways with the browser bars showing
  [844, 340, NOTCH_WIDE], [740, 300, NO_INSETS], [667, 331, NO_INSETS], [568, 232, NO_INSETS],
  [320, 568, NO_INSETS], [390, 664, NO_INSETS], [430, 932, NOTCH_TALL], [600, 960, NO_INSETS], [820, 1180, NO_INSETS],
  [1100, 1000, NO_INSETS], [1180, 820, NO_INSETS], [1280, 720, NO_INSETS], [1920, 1080, NO_INSETS], [3440, 1440, NO_INSETS],
];

describe('assets', () => {
  it.each(KEYS)('%s exists and resolves under the site base', (key) => {
    expect(existsSync(`public/${SPRITES[key].file}`)).toBe(true);
    expect(spriteUrl(key, '/winter-magic/')).toBe(`/winter-magic/${SPRITES[key].file}`);
  });

  it('keeps anchors on their sprites', () => {
    for (const p of [HAND, STAR, ...Object.values(MOUTH), ...BULBS, ...ORNAMENTS]) {
      expect(p[0]).toBeGreaterThan(0);
      expect(p[0]).toBeLessThan(1);
      expect(p[1]).toBeGreaterThan(0);
      expect(p[1]).toBeLessThan(1);
    }
    const tree = { x: 0, y: 0, w: 1, h: 1 };
    expect(hitsSprite('tree', tree, STAR[0], STAR[1])).toBe(true);
    expect(BULBS.length).toBeGreaterThan(15);
  });
});

describe.each(VIEWS)('layout %ix%i', (w, h, safe) => {
  const l = computeLayout(w, h, safe);

  it('keeps every character and the star fully on screen, inside the safe sides', () => {
    for (const key of KEYS) {
      const b = l.boxes[key];
      expect(b.x, key).toBeGreaterThanOrEqual(safe.left - 0.5);
      expect(b.x + b.w, key).toBeLessThanOrEqual(w - safe.right + 0.5);
      expect(b.y, key).toBeGreaterThanOrEqual(safe.top);
      expect(b.y + b.h, key).toBeLessThanOrEqual(h);
    }
  });

  it('makes the tree about one and a half mages tall', () => {
    expect(l.boxes.tree.h / l.boxes.mage.h).toBeCloseTo(1.5, 1);
  });

  it('routes taps on each face, the hand and the star to the right object', () => {
    const face: Record<SpriteKey, readonly [number, number]> = {
      mage: [0.47, 0.27], princess: MOUTH.princess, tabby: MOUTH.tabby, tree: STAR,
    };
    for (const key of KEYS) {
      const p = at(l.boxes[key], face[key]);
      expect(pickSprite(l, p.x, p.y), key).toBe(key);
    }
    expect(pickSprite(l, l.hand.x, l.hand.y)).toBe('mage');
    expect(pickSprite(l, l.sky.x, l.sky.y)).toBeNull();
  });

  it('puts the mage left of the tree with clear space to cast', () => {
    const { mage, tree } = l.boxes;
    const palm = mage.x + mage.w;
    const clear = (x: number, y: number) => {
      for (const key of KEYS) expect(hitsSprite(key, l.boxes[key], x, y), key).toBe(false);
    };
    for (let d = 0.01; d < (l.tall ? 0.15 : 0.25); d += 0.01) clear(palm + d * l.unit, l.hand.y);
    // and all the way from her fingertips to the middle of the sky
    for (let t = 0; t <= 1; t += 0.05)
      clear(palm + 4 + (l.sky.x - palm - 4) * t, l.hand.y - 0.02 * l.unit + (l.sky.y - l.hand.y) * t);
    expect(palm).toBeLessThan(tree.x + tree.w / 2);
  });

  it('crowds nobody: each one is at most barely covered by those in front', () => {
    const covered = (back: SpriteKey, front: SpriteKey[]) => {
      const b = l.boxes[back];
      let all = 0;
      let hidden = 0;
      for (let i = 0.5; i < 60; i++) {
        for (let j = 0.5; j < 60; j++) {
          const x = b.x + (i / 60) * b.w;
          const y = b.y + (j / 60) * b.h;
          if (!hitsSprite(back, b, x, y)) continue;
          all++;
          if (front.some((k) => hitsSprite(k, l.boxes[k], x, y))) hidden++;
        }
      }
      return hidden / all;
    };
    expect(covered('tree', ['mage', 'princess', 'tabby'])).toBeLessThan(0.06);
    expect(covered('mage', ['princess', 'tabby'])).toBeLessThan(0.02);
    expect(covered('princess', ['tabby'])).toBe(0);
  });

  it('leaves no big hole: the group fills the width, and neighbors stay close', () => {
    const { mage, tabby, tree, princess } = l.boxes;
    const span = princess.x + princess.w - mage.x;
    expect(span / (w - safe.left - safe.right)).toBeGreaterThan(0.85);
    if (l.tall) {
      expect((Math.min(mage.y, tree.y) - safe.top) / h).toBeLessThan(0.34);
      expect((h - tabby.y - tabby.h) / h).toBeLessThan(0.14);
    } else {
      const gaps = [tabby.x - mage.x - mage.w, tree.x - tabby.x - tabby.w, princess.x - tree.x - tree.w];
      expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(1);
      expect(Math.max(...gaps) / l.unit).toBeLessThan(0.17);
    }
  });

  it('leaves at least 35% of the picture open', () => {
    let open = 0;
    let all = 0;
    for (let x = 2; x < w; x += 5) {
      for (let y = 2; y < h; y += 5) {
        all++;
        if (!KEYS.some((k) => hitsSprite(k, l.boxes[k], x, y))) open++;
      }
    }
    expect(open / all).toBeGreaterThan(0.35);
  });
});
