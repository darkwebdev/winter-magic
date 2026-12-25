import { describe, expect, it } from 'vitest';
import { BALL_KINDS, ballAt, Balls, PAINTED, REGROW_AT } from '../src/scene/balls';
import { computeLayout } from '../src/scene/layout';
import { hitsStar } from '../src/scene/hitTest';
import { ORNAMENTS, STAR, STAR_TIPS } from '../src/scene/sprites';

const make = () => new Balls({ naturalWidth: 968, naturalHeight: 1300 } as HTMLImageElement);

describe.each([[360, 640], [390, 844], [844, 340], [1440, 900]])('tree balls at %ix%i', (w, h) => {
  const b = computeLayout(w, h).boxes.tree;

  it('finds each ball at its own center, and leaves room between them for the tree', () => {
    const balls = make();
    ORNAMENTS.forEach(([nx, ny], i) => expect(balls.hit(b, b.x + nx * b.w, b.y + ny * b.h)).toBe(i));
    for (const [nx, ny] of [STAR, ...STAR_TIPS]) {
      expect(balls.hit(b, b.x + nx * b.w, b.y + ny * b.h)).toBeNull();
      expect(hitsStar(b, b.x + nx * b.w, b.y + ny * b.h)).toBe(true);
    }
    for (const [nx, ny] of ORNAMENTS) expect(hitsStar(b, b.x + nx * b.w, b.y + ny * b.h)).toBe(false);
    expect(balls.hit(b, b.x + 0.47 * b.w, b.y + 0.95 * b.h)).toBeNull();
  });
});

it('always grows a different color, and a bursting ball cannot burst again', () => {
  expect(PAINTED.length).toBe(ORNAMENTS.length);
  const b = computeLayout(1440, 900).boxes.tree;
  for (let i = 0; i < ORNAMENTS.length; i++) {
    for (const pick of [0, 0.35, 0.7, 0.999]) {
      const balls = make();
      expect(balls.pop(i, pick)).toBe(PAINTED[i]);
      const [nx, ny] = ORNAMENTS[i];
      expect(balls.hit(b, b.x + nx * b.w, b.y + ny * b.h)).not.toBe(i);
    }
  }
  expect(new Set(BALL_KINDS.map((k) => k.id)).size).toBe(BALL_KINDS.length);
});

it('swells, vanishes, then grows back to full size', () => {
  expect(ballAt(0)).toEqual({ scale: 1, fresh: false });
  expect(ballAt(0.09).scale).toBeGreaterThan(1.1);
  expect(ballAt(REGROW_AT - 0.1)).toEqual({ scale: 0, fresh: true });
  expect(ballAt(REGROW_AT + 0.3).scale).toBeGreaterThan(0.2);
  expect(ballAt(REGROW_AT + 0.8).scale).toBeCloseTo(1);
});
