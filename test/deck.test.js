const test = require('node:test');
const assert = require('node:assert/strict');
const { DEFAULT_DECK, ALL_CARDS } = require('../game/cards');
const {
  DECK_SIZE,
  DAMAGING_EFFECTS,
  validateDeckIds,
  resolveDeck,
  pickBotDeck,
  getAverageLevel,
  getAverageMana
} = require('../game/deck');

function makeRng(seed = 42) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test('validateDeckIds accepts 8 unique unlocked cards', () => {
  const starterIds = DEFAULT_DECK.map((c) => c.id);
  const res = validateDeckIds(starterIds, 0);
  assert.equal(res.ok, true);
  assert.equal(res.cards.length, DECK_SIZE);
  assert.deepEqual(res.cards.map((c) => c.id), starterIds);
});

test('validateDeckIds rejects wrong length, duplicates, unknown IDs, and locked cards', () => {
  assert.equal(validateDeckIds([1, 2, 3], 1200).ok, false);
  assert.equal(validateDeckIds([1, 1, 2, 3, 4, 5, 6, 7], 1200).ok, false);
  assert.equal(validateDeckIds([1, 2, 3, 4, 5, 6, 7, 999], 1200).ok, false);
  assert.equal(validateDeckIds([1, 2, 3, 4, 5, 6, 7, 9], 0).ok, false);
  assert.equal(validateDeckIds([1, 2, 3, 4, 5, 6, 7, 9], 100).ok, true);
  assert.equal(validateDeckIds([1, 2, 3, 4, 5, 6, 7, 12], 100).ok, false);
  assert.equal(validateDeckIds([1, 2, 3, 4, 5, 6, 7, 12], 100, [12]).ok, true);
  assert.equal(validateDeckIds(['1', 2, 3, 4, 5, 6, 7, 8], 1200).ok, false);
  assert.equal(validateDeckIds(null, 1200).ok, false);
});

test('resolveDeck falls back to DEFAULT_DECK when missing or invalid', () => {
  assert.deepEqual(resolveDeck(null, 0).map((c) => c.id), DEFAULT_DECK.map((c) => c.id));
  assert.deepEqual(resolveDeck([1, 2, 3], 500).map((c) => c.id), DEFAULT_DECK.map((c) => c.id));
  assert.deepEqual(resolveDeck([1, 2, 3, 4, 5, 6, 7, 80], 500).map((c) => c.id), DEFAULT_DECK.map((c) => c.id));

  const valid = resolveDeck([1, 2, 3, 4, 5, 6, 7, 9], 100);
  assert.deepEqual(valid.map((c) => c.id), [1, 2, 3, 4, 5, 6, 7, 9]);
});

test('pickBotDeck picks 8 unique unlocked cards with at least 4 damaging cards', () => {
  const tiers = [0, 100, 300, 600, 1200];
  const rng = makeRng(1337);
  for (const bestTrophies of tiers) {
    for (let trial = 0; trial < 20; trial++) {
      const deck = pickBotDeck(bestTrophies, rng);
      assert.equal(deck.length, DECK_SIZE);
      const ids = new Set(deck.map((c) => c.id));
      assert.equal(ids.size, DECK_SIZE);
      for (const card of deck) {
        assert.ok(card.unlockTrophies <= bestTrophies);
      }
      const damagingCount = deck.filter((c) => DAMAGING_EFFECTS.has(c.effectType)).length;
      assert.ok(damagingCount >= 4, `Expected >= 4 damaging cards at ${bestTrophies}, got ${damagingCount}`);
    }
  }
});

test('getAverageMana computes rounded mean mana cost', () => {
  assert.equal(getAverageMana([]), 0);
  assert.equal(getAverageMana(DEFAULT_DECK), 3);
  assert.equal(getAverageMana([ALL_CARDS[0], ALL_CARDS[1]]), 3.5);
});

test('resolveDeck and pickBotDeck apply card levels without mutating catalog', () => {
  const leveled = resolveDeck(DEFAULT_DECK.map((c) => c.id), 0, { 1: 5, 3: 3 });
  assert.equal(leveled.find((c) => c.id === 1).value, 24);
  assert.equal(leveled.find((c) => c.id === 3).value, 29);
  assert.equal(ALL_CARDS.find((c) => c.id === 1).value, 18);

  const avgLvl = getAverageLevel(leveled);
  assert.equal(avgLvl, 2);

  const botDeck = pickBotDeck(200, makeRng(7), avgLvl);
  for (const card of botDeck) {
    if (card.effectType === 'DRAW' || card.effectType === 'MANA') {
      assert.equal(card.level, 1);
    } else {
      assert.equal(card.level, avgLvl);
    }
  }
});
