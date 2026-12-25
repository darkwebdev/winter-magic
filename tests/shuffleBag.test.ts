import { expect, it } from 'vitest';
import { MAGE_SPELLS } from '../src/effects/mageSpells';
import { rng } from '../src/effects/rng';
import { TREE_EFFECTS } from '../src/effects/treeEffects';
import { ShuffleBag } from '../src/interactions/shuffleBag';

it.each([['mage', MAGE_SPELLS], ['tree', TREE_EFFECTS]])('%s bag deals all eight before repeating, for many cycles', (_n, defs) => {
  expect(new Set(defs.map((d) => d.id)).size).toBe(8);
  for (let seed = 0; seed < 50; seed++) {
    const bag = new ShuffleBag(defs, rng(seed));
    let last: unknown;
    for (let cycle = 0; cycle < 20; cycle++) {
      const dealt = Array.from({ length: 8 }, () => bag.next());
      expect(new Set(dealt).size).toBe(8);
      expect(dealt[0]).not.toBe(last);
      last = dealt[7];
    }
  }
});

it('handles a single item and rejects none', () => {
  const bag = new ShuffleBag(['a']);
  expect([bag.next(), bag.next()]).toEqual(['a', 'a']);
  expect(() => new ShuffleBag([])).toThrow();
});
