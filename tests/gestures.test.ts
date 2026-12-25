import { beforeEach, expect, it, vi } from 'vitest';
import { GestureTracker, type Target } from '../src/interactions/gestures';

const on = {
  hitTest: vi.fn((x: number): Target => (x < 100 ? 'mage' : x < 200 ? 'tabby' : 'open')),
  tap: vi.fn(), trail: vi.fn(), petStart: vi.fn(), petMove: vi.fn(), petEnd: vi.fn(),
};
let g: GestureTracker;
beforeEach(() => { vi.clearAllMocks(); g = new GestureTracker(on); });

it('taps with a slightly wobbly finger', () => {
  g.down(1, 50, 50); g.move(1, 56, 54); g.up(1, 56, 54);
  expect(on.tap).toHaveBeenCalledExactlyOnceWith('mage', 50, 50);
});

it('still taps after a smear that ends on the same character, but not elsewhere', () => {
  g.down(1, 20, 50); g.move(1, 80, 50); g.up(1, 80, 50);
  expect(on.tap).toHaveBeenCalledTimes(1);
  g.down(1, 20, 50); g.move(1, 300, 50); g.up(1, 300, 50);
  expect(on.tap).toHaveBeenCalledTimes(1);
});

it('draws a trail from open snow without tapping characters it crosses', () => {
  g.down(1, 300, 50); g.move(1, 50, 50); g.up(1, 50, 50);
  expect(on.trail).toHaveBeenCalledExactlyOnceWith(1, 300, 50, 50, 50);
  expect(on.tap).not.toHaveBeenCalled();
});

it('strokes Tabby instead of tapping, and always ends the purr', () => {
  g.down(1, 120, 50); g.move(1, 160, 50); g.up(1, 160, 50);
  g.down(2, 120, 50); g.move(2, 160, 50); g.cancel(2);
  expect(on.petStart).toHaveBeenCalledTimes(2);
  expect(on.petEnd).toHaveBeenCalledTimes(2);
  expect(on.tap).not.toHaveBeenCalled();
});

it('follows two fingers independently', () => {
  g.down(1, 150, 50); g.down(2, 50, 50);
  g.move(1, 180, 50); g.up(2, 50, 50); g.move(1, 130, 50); g.up(1, 130, 50);
  expect(on.tap).toHaveBeenCalledExactlyOnceWith('mage', 50, 50);
  expect(on.petMove).toHaveBeenCalledTimes(2);
});
