import { expect, it, vi } from 'vitest';
import { AudioManager, type AudioDeps } from '../src/audio/audioManager';

function setup(play: () => Promise<void>) {
  const music = { play: vi.fn(play), pause: vi.fn(), loop: false, volume: 1 };
  const node = { connect: vi.fn((n: unknown) => n) };
  const starts = vi.fn();
  let loud = false;
  const ctx = {
    state: 'running', destination: {}, resume: async () => {}, suspend: async () => {}, close: async () => {},
    createAnalyser: () => ({ ...node, fftSize: 0, frequencyBinCount: 128, getByteFrequencyData: (a: Uint8Array) => a.fill((loud = !loud) ? 220 : 120) }),
    createMediaElementSource: () => node, createGain: () => ({ ...node, gain: { value: 1 } }),
    createBufferSource: () => ({ ...node, start: starts, stop: vi.fn() }), decodeAudioData: async () => ({}),
  };
  const deps = {
    createMusic: vi.fn(() => music), createContext: vi.fn(() => ctx), load: vi.fn(async () => new ArrayBuffer(1)),
  };
  return { music, deps, starts, typed: deps as unknown as AudioDeps };
}
const settle = () => new Promise((r) => setTimeout(r));

it('is inert and requests nothing without files', () => {
  const s = setup(async () => {});
  const a = new AudioManager([], '/b/', s.typed);
  a.unlock(); a.play('meow'); a.setPurring(true); a.setPurring(false); a.setHidden(true); a.setHidden(false); a.dispose();
  expect(s.deps.createContext).not.toHaveBeenCalled();
  expect(s.deps.createMusic).not.toHaveBeenCalled();
  expect(a.level()).toBeNull();
});

it('starts the looping song on the first tap and never restarts it', async () => {
  const s = setup(async () => {});
  const a = new AudioManager(['song.mp3', 'sfx/meow.mp3'], '/b/', s.typed);
  a.unlock(); a.unlock(); await settle(); a.unlock(); a.play('meow'); await settle();
  expect(s.deps.createMusic).toHaveBeenCalledExactlyOnceWith('/b/song.mp3');
  expect(s.music.play).toHaveBeenCalledTimes(1);
  expect(s.music.loop).toBe(true);
  expect(s.starts).toHaveBeenCalledTimes(1);
  const beats = Array.from({ length: 60 }, () => a.level()!);
  expect(Math.max(...beats)).toBeGreaterThan(0.2);
  expect(Math.max(...beats)).toBeLessThanOrEqual(1);
});

it('retries a blocked start on the next tap', async () => {
  let blocked = true;
  const s = setup(async () => { if (blocked) throw new Error('NotAllowedError'); });
  const a = new AudioManager(['song.mp3'], '/b/', s.typed);
  a.unlock(); await settle();
  expect(a.level()).toBeNull();
  blocked = false;
  a.unlock(); await settle();
  expect(a.level()).not.toBeNull();
});

it('stays quiet when an effect fails to load', async () => {
  const s = setup(async () => {});
  s.deps.load.mockRejectedValue(new Error('404'));
  const a = new AudioManager(['sfx/meow.mp3'], '/b/', s.typed);
  a.unlock(); a.play('meow'); await settle();
  expect(s.starts).not.toHaveBeenCalled();
});
