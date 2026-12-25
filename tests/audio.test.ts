import { existsSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { MAGE_SPELLS } from '../src/effects/mageSpells';
import { PRINCESS_REACTIONS } from '../src/effects/reactions';
import { AudioManager, type AudioDeps } from '../src/audio/audioManager';

function setup(play: () => Promise<void>, store = { paused: false }) {
  const on: Record<string, () => void> = {};
  const music = { play: vi.fn(play), pause: vi.fn(), addEventListener: (type: string, f: () => void) => { on[type] = f; }, paused: false, loop: false, volume: 1, currentTime: 0 };
  const node = { connect: vi.fn((n: unknown) => n) };
  const starts = vi.fn();
  const fades = vi.fn();
  const sources: { playbackRate: { value: number } }[] = [];
  let loud = false;
  const ctx = {
    state: 'running', destination: {}, resume: async () => {}, suspend: async () => {}, close: async () => {},
    createAnalyser: () => ({ ...node, fftSize: 0, frequencyBinCount: 128, getByteFrequencyData: (a: Uint8Array) => a.fill((loud = !loud) ? 220 : 120) }),
    createMediaElementSource: () => node, createGain: () => ({ ...node, gain: { value: 1, setTargetAtTime: fades } }), currentTime: 0,
    createBufferSource: () => { const src = { ...node, start: starts, stop: vi.fn(), playbackRate: { value: 1 } }; sources.push(src); return src; }, decodeAudioData: async () => ({}),
  };
  const deps = {
    createMusic: vi.fn(() => music), createContext: vi.fn(() => ctx), load: vi.fn(async () => new ArrayBuffer(1)),
    recallPaused: () => store.paused, rememberPaused: (v: boolean) => { store.paused = v; },
  };
  return { music, mediaKey: () => on.play(), interrupt: () => { music.paused = true; on.pause(); }, deps, starts, fades, sources, typed: deps as unknown as AudioDeps };
}
const settle = () => new Promise((r) => setTimeout(r));

it('is inert and requests nothing without files', () => {
  const s = setup(async () => {});
  const a = new AudioManager([], '/b/', s.typed);
  a.unlock(); a.play('hop'); a.setPurring(true); a.setPurring(false); a.setHidden(true); a.setHidden(false); a.dispose();
  expect(s.deps.createContext).not.toHaveBeenCalled();
  expect(s.deps.createMusic).not.toHaveBeenCalled();
  expect(a.level()).toBeNull();
});

it('starts the looping song on the first tap and never restarts it', async () => {
  const s = setup(async () => {});
  const a = new AudioManager(['song.mp3', 'sfx/hop.mp3'], '/b/', s.typed);
  a.unlock(); a.unlock(); await settle(); a.unlock(); a.play('hop'); await settle();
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
  const a = new AudioManager(['sfx/hop.mp3'], '/b/', s.typed);
  a.unlock(); a.play('hop'); await settle();
  expect(s.starts).not.toHaveBeenCalled();
});

it('falls back to a shared sound, and never stacks two large ones', async () => {
  const s = setup(async () => {});
  const a = new AudioManager(['sfx/tree.mp3', 'sfx/star-burst.mp3'], '/b/', s.typed);
  a.unlock(); a.playLarge('rainbow', 'tree'); await settle();
  expect(s.starts).toHaveBeenCalledTimes(1);
  expect(s.fades).not.toHaveBeenCalled();
  a.playLarge('star-burst', 'tree'); await settle();
  expect(s.starts).toHaveBeenCalledTimes(2);
  expect(s.fades).toHaveBeenCalledTimes(1);
});

it('follows the song when it changes key', async () => {
  const s = setup(async () => {});
  const a = new AudioManager(['song.mp3', 'sfx/tree.mp3'], '/b/', s.typed);
  a.unlock(); await settle();
  a.play('tree'); await settle();
  s.music.currentTime = 150;
  a.play('tree'); await settle();
  expect(s.sources.map((x) => x.playbackRate.value)).toEqual([1, 2 ** (1 / 12)]);
});

it('has a real sound for every spell, tree effect and character', () => {
  const has = (n: string) => existsSync(`public/audio/sfx/${n}.mp3`);
  for (const d of MAGE_SPELLS) expect(has(d.id), d.id).toBe(true);
  for (const j of PRINCESS_REACTIONS.slice(4)) expect(has(`princess-${j.id}`), j.id).toBe(true);
  for (const n of ['tree', 'star-fireworks', 'ball-pop', 'giggle', 'hop', 'purr', 'aurora']) expect(has(n), n).toBe(true);
});

it('is silent while the page is hidden and goes on afterwards', async () => {
  const s = setup(async () => {});
  const a = new AudioManager(['song.mp3', 'sfx/hop.mp3'], '/b/', s.typed);
  a.unlock(); await settle();
  s.mediaKey();
  expect(s.music.pause).not.toHaveBeenCalled();
  a.setHidden(true); a.setHidden(true);
  expect(s.music.pause).toHaveBeenCalledTimes(1);
  s.mediaKey();
  expect(s.music.pause).toHaveBeenCalledTimes(2);
  a.play('hop'); await settle();
  expect(s.starts).not.toHaveBeenCalled();
  a.setHidden(false);
  expect(s.music.play).toHaveBeenCalledTimes(2);
  expect(s.deps.createMusic).toHaveBeenCalledTimes(1);
});

it('does not start a song that finishes loading after the page was hidden', async () => {
  const s = setup(async () => {});
  const a = new AudioManager(['song.mp3'], '/b/', s.typed);
  a.unlock(); a.setHidden(true); await settle();
  expect(s.music.pause).toHaveBeenCalledTimes(2);
  a.setHidden(false);
  expect(s.music.play).toHaveBeenCalledTimes(2);
});

it('pauses only the song with the button, and scene taps leave it paused', async () => {
  const s = setup(async () => {});
  const a = new AudioManager(['song.mp3', 'sfx/hop.mp3'], '/b/', s.typed);
  const heard: boolean[] = [];
  a.onMusic = (on) => heard.push(on);
  a.unlock();
  await settle();
  a.toggleMusic();
  expect(s.music.pause).toHaveBeenCalledTimes(1);
  a.unlock();
  a.play('hop');
  a.setHidden(true);
  a.setHidden(false);
  await settle();
  expect(s.music.play).toHaveBeenCalledTimes(1);
  expect(s.starts).toHaveBeenCalledTimes(1);
  a.toggleMusic();
  await settle();
  expect(s.music.play).toHaveBeenCalledTimes(2);
  expect(s.deps.createMusic).toHaveBeenCalledTimes(1);
  expect(heard).toEqual([true, false, true]);
});

it('starts the song from the button alone, and survives quick presses', async () => {
  const s = setup(async () => {});
  const a = new AudioManager(['song.mp3'], '/b/', s.typed);
  let on = false;
  a.onMusic = (v) => { on = v; };
  for (let i = 0; i < 3; i++) a.toggleMusic();
  await settle();
  expect(on).toBe(true);
  s.interrupt(); // a phone call
  expect(on).toBe(false);
  a.unlock();
  expect(on).toBe(true);
});

it('remembers across reloads whether the music was paused', async () => {
  const store = { paused: false };
  const visit = () => {
    const s = setup(async () => {}, store);
    return { s, a: new AudioManager(['song.mp3'], '/b/', s.typed) };
  };
  const first = visit();
  first.a.unlock();
  await settle();
  first.a.toggleMusic();

  const second = visit();
  second.a.unlock();
  expect(second.s.music.play).not.toHaveBeenCalled();
  second.a.toggleMusic();
  expect(second.s.music.play).toHaveBeenCalledTimes(1);

  const third = visit();
  third.a.unlock();
  expect(third.s.music.play).toHaveBeenCalledTimes(1);
});
