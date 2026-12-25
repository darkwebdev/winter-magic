import { expect, it } from 'vitest';
import { rng } from '../src/effects/rng';
import { computeLayout } from '../src/scene/layout';
import { nextPerch, placeTabby } from '../src/scene/tabby';

it.each([[360, 640], [390, 844], [768, 1024], [900, 900], [844, 390], [1024, 768], [1440, 900], [2560, 1080]])(
  'hops both ways at %ix%i and always lands in clear snow',
  (w, h) => {
    const home = computeLayout(w, h);
    const { mage, princess } = home.boxes;
    const random = rng(3);
    let l = home;
    let left = 0;
    let right = 0;
    for (let i = 0; i < 400; i++) {
      const perch = nextPerch(l, random);
      const next = placeTabby(home, perch);
      const { x, w: tw } = next.boxes.tabby;
      const moved = x - l.boxes.tabby.x;
      expect(Math.abs(moved)).toBeGreaterThan(tw * 0.2);
      expect(Math.abs(moved)).toBeLessThan(tw * 0.7);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x + tw).toBeLessThanOrEqual(princess.x + princess.w * 0.12);
      if (!home.tall) expect(x).toBeGreaterThanOrEqual(mage.x + mage.w - tw * 0.05);
      if (moved < 0) left++;
      else right++;
      l = next;
    }
    expect(Math.min(left, right)).toBeGreaterThan(100);
  },
);
