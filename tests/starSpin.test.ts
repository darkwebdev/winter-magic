import { expect, it } from 'vitest';
import { StarSpin } from '../src/scene/starSpin';

const make = () => {
  const sprite = { style: { clipPath: '' } };
  return { sprite, star: new StarSpin({} as HTMLImageElement, sprite as unknown as HTMLElement) };
};

it.each([false, true])('spins, slows down and stops upright (reduced motion: %s)', (reduced) => {
  const { star, sprite } = make();
  star.spin(reduced);
  expect(sprite.style.clipPath).toContain('evenodd');
  let t = 0;
  let turned = 0;
  let last = 0;
  while (star.turning && t < 20) {
    star.update(1 / 60, reduced);
    const step = star.angle - last;
    if (star.turning) {
      expect(step).toBeGreaterThan(0);
      expect(step).toBeLessThan(0.2);
      turned = star.angle;
    }
    last = star.angle;
    t += 1 / 60;
  }
  expect(turned / (Math.PI * 2)).toBeCloseTo(reduced ? 1 : 3, 1);
  expect(t).toBeGreaterThan(3);
  expect(t).toBeLessThan(5);
  expect(star.angle).toBe(0);
  expect(sprite.style.clipPath).toBe('');
});

it('keeps going on more taps without piling up endless turns', () => {
  const { star } = make();
  for (let i = 0; i < 30; i++) {
    star.spin(false);
    star.update(1 / 60, false);
  }
  let t = 0;
  while (star.turning && t < 20) {
    star.update(1 / 60, false);
    t += 1 / 60;
  }
  expect(t).toBeLessThan(6);
});
