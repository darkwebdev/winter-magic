import { describe, expect, it } from 'vitest';
import { Comet, QUIET } from '../src/effects/comet';
import { rng } from '../src/effects/rng';

const run = (c: Comet, seconds: number, s: { w: number; h: number; unit: number }, each?: () => void) => {
  for (let i = 0; i < seconds * 60; i++) {
    c.update(1 / 60, s);
    each?.();
  }
};

describe.each([[390, 844, 390], [844, 340, 340], [1440, 900, 900], [2560, 1080, 1080]])('comet at %ix%i', (w, h, unit) => {
  const s = { w, h, unit };

  it('visits only when it is quiet, crosses the picture, leaves by itself and returns', () => {
    for (let seed = 1; seed < 12; seed++) {
      const c = new Comet(rng(seed));
      run(c, QUIET - 0.1, s);
      expect(c.state).toBe('away');
      run(c, 3, s);
      expect(c.state).toBe('flying');
      let inside = 0;
      let all = 0;
      let left = false;
      let back = false;
      run(c, 90, s, () => {
        if (c.state === 'flying') {
          all++;
          if (c.x > 0 && c.x < w && c.y > 0 && c.y < h) inside++;
          if (left) back = true;
        } else left = true;
        expect(c.tailSize).toBeLessThanOrEqual(220);
      });
      expect(inside / all).toBeGreaterThan(0.75);
      expect(left && back).toBe(true);
    }
  });

  it('darts away from a tap within a second and leaves a tail that fades', () => {
    for (let seed = 1; seed < 12; seed++) {
      const c = new Comet(rng(seed));
      run(c, QUIET + 5, s);
      const from = { x: c.x + 20, y: c.y + 10 };
      const d0 = Math.hypot(c.x - from.x, c.y - from.y);
      c.startle(from);
      expect(c.state).toBe('fleeing');
      run(c, 0.2, s);
      expect(Math.hypot(c.x - from.x, c.y - from.y)).toBeGreaterThan(d0);
      run(c, w > 2 * h ? 1.1 : 0.9, s);
      expect(c.state).toBe('away');
      expect(c.tailSize).toBeGreaterThan(0);
      run(c, 2.6, s);
      expect(c.tailSize).toBe(0);
    }
  });
});

it('takes a different route every time, and waits while someone plays', () => {
  const s = { w: 1440, h: 900, unit: 900 };
  const ends = [1, 2, 3].map((seed) => {
    const c = new Comet(rng(seed));
    run(c, QUIET + 6, s);
    return `${Math.round(c.x)},${Math.round(c.y)}`;
  });
  expect(new Set(ends).size).toBe(3);
  const busy = new Comet(rng(1));
  for (let i = 0; i < 10; i++) {
    run(busy, QUIET - 1, s);
    busy.startle();
  }
  expect(busy.state).toBe('away');
});
