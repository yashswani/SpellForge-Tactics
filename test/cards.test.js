const test = require('node:test');
const assert = require('node:assert/strict');
const {
  DEFAULT_DECK,
  ALL_CARDS,
  isChestOnlyCard,
  isCardOwned,
  getOwnedCards,
  getChestEligibleUnownedCards,
  getUnlockedCards
} = require('../game/cards');

test('ALL_CARDS has 80 unique cards, 20 per element, and preserves starter ids 1-8', () => {
  assert.equal(ALL_CARDS.length, 80);
  assert.equal(DEFAULT_DECK.length, 8);
  assert.deepEqual(DEFAULT_DECK.map(c => c.id), [1, 2, 3, 4, 5, 6, 7, 8]);

  const ids = new Set();
  const names = new Set();
  const byElement = { FIRE: 0, WATER: 0, EARTH: 0, AIR: 0 };

  for (const card of ALL_CARDS) {
    assert.equal(ids.has(card.id), false, `Duplicate id ${card.id}`);
    assert.equal(names.has(card.name), false, `Duplicate name ${card.name}`);
    ids.add(card.id);
    names.add(card.name);
    byElement[card.element] += 1;
    assert.equal(card.manaCost >= 1 && card.manaCost <= 10, true);
    assert.equal(typeof card.unlockTrophies, 'number');
    if (card.effectType === 'MANA') {
      assert.equal(card.value > card.manaCost, true, `${card.name} MANA value must exceed cost`);
    }
  }

  assert.deepEqual(byElement, { FIRE: 20, WATER: 20, EARTH: 20, AIR: 20 });
});

test('unlock tiers unlock 8 at 0 and 6 at each 100 trophies up to 1200', () => {
  assert.equal(getUnlockedCards(0).length, 8);
  assert.equal(getUnlockedCards(99).length, 8);

  for (let tier = 1; tier <= 12; tier++) {
    const trophies = tier * 100;
    const expected = 8 + tier * 6;
    assert.equal(getUnlockedCards(trophies).length, expected, `Expected ${expected} at ${trophies}`);
  }
  assert.equal(getUnlockedCards(5000).length, 80);
});

test('ownership grants first 3 cards per tier automatically and reserves last 3 for chests', () => {
  assert.equal(getOwnedCards(0).length, 8);
  assert.equal(getOwnedCards(100).length, 11);
  assert.equal(isCardOwned(ALL_CARDS.find(c => c.id === 9), 100), true);
  assert.equal(isCardOwned(ALL_CARDS.find(c => c.id === 11), 100), true);
  assert.equal(isCardOwned(ALL_CARDS.find(c => c.id === 12), 100), false);
  assert.equal(isChestOnlyCard(ALL_CARDS.find(c => c.id === 12)), true);
  assert.equal(getChestEligibleUnownedCards(100).map(c => c.id).join(','), '12,13,14');
  assert.equal(isCardOwned(ALL_CARDS.find(c => c.id === 12), 100, [12]), true);
  assert.equal(getChestEligibleUnownedCards(100, [12]).map(c => c.id).join(','), '13,14');
  assert.equal(getOwnedCards(1200).length, 44);
  assert.equal(getChestEligibleUnownedCards(1200).length, 36);
});
