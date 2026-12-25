import { describe, expect, it } from 'vitest';
import { EffectDirector, HANDOVER } from '../src/effects/director';
import type { Effect, Frame } from '../src/effects/types';

const frame = {} as Frame;
function probe(id: string, duration = 4) {
  const seen: number[] = [];
  const effect: Effect = { id, duration, draw: (_f, _age, k) => { seen.push(k); } };
  return { effect, seen };
}

describe('EffectDirector', () => {
  it('replaces the running effect at once and fades the old one out', () => {
    const d = new EffectDirector();
    const a = probe('a');
    const b = probe('b');
    d.play(a.effect);
    d.update(1);
    d.draw(frame);
    expect(a.seen).toEqual([1]);
    d.play(b.effect);
    expect(d.activeId).toBe('b');
    d.update(HANDOVER / 2);
    d.draw(frame);
    expect(a.seen[1]).toBeCloseTo(0.5);
    d.update(HANDOVER);
    d.draw(frame);
    expect(d.leavingId).toBeNull();
    expect(a.seen).toHaveLength(2);
    expect(b.seen).toHaveLength(2);
  });

  it('never draws more than the new effect and one leaving, however fast the taps', () => {
    const d = new EffectDirector();
    const all = Array.from({ length: 12 }, (_, i) => probe(String(i)));
    for (const p of all) {
      d.play(p.effect);
      d.update(0.02);
    }
    d.draw(frame);
    expect(all.filter((p) => p.seen.length > 0).map((p) => p.effect.id)).toEqual(['10', '11']);
  });

  it('returns to idle when the effect ends', () => {
    const d = new EffectDirector();
    d.play(probe('a', 3).effect);
    d.update(3.1);
    expect(d.activeId).toBeNull();
  });
});
