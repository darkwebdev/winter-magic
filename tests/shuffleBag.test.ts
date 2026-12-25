import { expect, it } from 'vitest';
import { MAGE_SPELLS } from '../src/effects/mageSpells';
import { rng } from '../src/effects/rng';
import { TREE_EFFECTS } from '../src/effects/treeEffects';
import { PRINCESS_REACTIONS } from '../src/effects/reactions';
import { ShuffleBag } from '../src/interactions/shuffleBag';

it.each<[string, number, readonly { id: string }[]]>([
  ['mage', 12, MAGE_SPELLS], ['tree', 8, TREE_EFFECTS], ['princess', 10, PRINCESS_REACTIONS],
])('%s bag deals all %i effects before repeating, for many cycles', (_n, count, defs) => {
  expect(new Set(defs.map((d) => d.id)).size).toBe(count);
  for (let seed = 0; seed < 50; seed++) {
    const bag = new ShuffleBag(defs, rng(seed));
    let last: unknown;
    for (let cycle = 0; cycle < 20; cycle++) {
      const dealt = Array.from({ length: count }, () => bag.next());
      expect(new Set(dealt).size).toBe(count);
      expect(dealt[0]).not.toBe(last);
      last = dealt[count - 1];
    }
  }
});

it('handles a single item and rejects none', () => {
  const bag = new ShuffleBag(['a']);
  expect([bag.next(), bag.next()]).toEqual(['a', 'a']);
  expect(() => new ShuffleBag([])).toThrow();
});
