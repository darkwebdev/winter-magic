import { describe, expect, it } from 'vitest';
import { Aurora, PALETTES, SHAPES } from '../src/effects/aurora';
import { computeLayout } from '../src/scene/layout';

const run = (a: Aurora, seconds: number, reduced = false) => {
  for (let t = 0; t < seconds; t += 1 / 60) a.update(1 / 60, 0, reduced);
};
const XS = Array.from({ length: 41 }, (_, i) => i / 40);

describe.each([[390, 844], [844, 390], [1440, 900]])('aurora at %ix%i', (w, h) => {
  const l = computeLayout(w, h);
  const line = (a: Aurora) => XS.map((x) => a.bands(l, x)[0]?.[1] ?? 0);

  it('takes a clearly different shape on every tap, and always stays in the sky and tappable', () => {
    const a = new Aurora();
    run(a, 0.1);
    let before = line(a);
    const seen = new Set<number>();
    for (let i = 0; i < SHAPES.length; i++) {
      a.touch(0.5);
      seen.add(a.shape);
      for (let k = 0; k < 8; k++) {
        run(a, 0.5);
        for (const x of XS) for (const [, low] of a.bands(l, x)) expect(low).toBeLessThan(1);
      }
      const after = line(a);
      expect(Math.max(...after.map((y, k) => Math.abs(y - before[k])))).toBeGreaterThan(0.08);
      const showing = XS.filter((x) => a.bands(l, x).some(([, low]) => low > 0.1));
      expect(showing.length).toBeGreaterThan(XS.length * 0.6);
      const [top, low] = a.bands(l, 0.5)[0];
      expect(a.hit(l, w * 0.5, ((Math.max(0, top) + low) / 2) * l.horizon)).toBe(true);
      before = after;
    }
    expect(seen.size).toBe(SHAPES.length);
  });

  it('survives frantic tapping without flying apart', () => {
    const a = new Aurora();
    for (let i = 0; i < 60; i++) { a.touch((i % 10) / 10); run(a, 0.08); }
    for (const x of XS) for (const [top, low] of a.bands(l, x)) {
      expect(low).toBeLessThan(1);
      expect(low).toBeGreaterThan(-0.6);
      expect(top).toBeGreaterThan(-2);
    }
  });
});

it('changes color with each touch, and moves gently with reduced motion', () => {
  const l = computeLayout(1440, 900);
  const a = new Aurora();
  a.update(1 / 60, 0, true);
  a.touch(0.5);
  expect(a.palette).toBe(1 % PALETTES.length);
  let last = a.bands(l, 0.5)[0][1];
  for (let i = 0; i < 300; i++) {
    a.update(1 / 60, 0, true);
    const y = a.bands(l, 0.5)[0][1];
    expect(Math.abs(y - last)).toBeLessThan(0.006);
    last = y;
  }
});
