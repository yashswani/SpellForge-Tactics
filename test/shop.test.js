const test = require('node:test');
const assert = require('node:assert/strict');
const { getChestItems } = require('../game/avatar');
const { isChestOnlyCard, ALL_CARDS } = require('../game/cards');
const {
  ITEM_PRICES,
  getItemPrice,
  getCardPrice,
  getUtcDayString,
  getSecondsUntilUtcReset,
  generateDailyOffers,
  findOffer
} = require('../game/shop');

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test('shop prices match rarity and card tier formulas', () => {
  assert.equal(getItemPrice('common'), ITEM_PRICES.common);
  assert.equal(getItemPrice('common'), 200);
  assert.equal(getItemPrice('rare'), 500);
  assert.equal(getItemPrice('epic'), 1200);
  assert.equal(getItemPrice('legendary'), null);

  assert.equal(getCardPrice({ unlockTrophies: 100 }), 250);
  assert.equal(getCardPrice({ unlockTrophies: 300 }), 350);
  assert.equal(getCardPrice({ unlockTrophies: 1200 }), 800);
});

test('generateDailyOffers selects up to 4 unowned items and 3 unowned reached chest cards', () => {
  const rng = makeRng(12345);
  const ownedItems = ['robe_ash', 'hat_halo'];
  const unlockedCards = [12, 13];
  const offers = generateDailyOffers({
    bestTrophies: 200,
    ownedItemIds: ownedItems,
    unlockedCardIds: unlockedCards,
    allChestItems: getChestItems(),
    rng
  });

  assert.equal(offers.items.length, 4);
  assert.equal(offers.cards.length, 3);

  const itemIds = new Set();
  for (const item of offers.items) {
    assert.equal(item.type, 'item');
    assert.equal(ownedItems.includes(item.id), false);
    assert.equal(itemIds.has(item.id), false);
    itemIds.add(item.id);
    assert.equal(item.price, getItemPrice(item.rarity));
  }

  const cardIds = new Set();
  for (const card of offers.cards) {
    const raw = ALL_CARDS.find((c) => c.id === card.id);
    assert.equal(card.type, 'card');
    assert.equal(isChestOnlyCard(raw), true);
    assert.ok(raw.unlockTrophies <= 200);
    assert.equal(unlockedCards.includes(card.id), false);
    assert.equal(cardIds.has(card.id), false);
    cardIds.add(card.id);
    assert.equal(card.price, getCardPrice(raw));
  }
});

test('generateDailyOffers returns empty lists when all eligible items and cards are owned or unreached', () => {
  const allChestItemIds = getChestItems().map((i) => i.id);
  const noOffers = generateDailyOffers({
    bestTrophies: 0,
    ownedItemIds: allChestItemIds,
    unlockedCardIds: [],
    allChestItems: getChestItems(),
    rng: makeRng(7)
  });

  assert.deepEqual(noOffers.items, []);
  assert.deepEqual(noOffers.cards, []);

  const tier100ChestIds = ALL_CARDS.filter((c) => isChestOnlyCard(c) && c.unlockTrophies === 100).map((c) => c.id);
  const partialOffers = generateDailyOffers({
    bestTrophies: 100,
    ownedItemIds: allChestItemIds.slice(0, -2),
    unlockedCardIds: tier100ChestIds,
    allChestItems: getChestItems(),
    rng: makeRng(99)
  });

  assert.equal(partialOffers.items.length, 2);
  assert.deepEqual(partialOffers.cards, []);
});

test('generateDailyOffers is deterministic with injected rng and findOffer validates ids', () => {
  const a = generateDailyOffers({ bestTrophies: 500, rng: makeRng(42) });
  const b = generateDailyOffers({ bestTrophies: 500, rng: makeRng(42) });
  assert.deepEqual(a, b);

  const firstItem = a.items[0];
  const firstCard = a.cards[0];
  assert.equal(findOffer(a, 'item', firstItem.id).id, firstItem.id);
  assert.equal(findOffer(a, 'card', String(firstCard.id)).id, firstCard.id);
  assert.equal(findOffer(a, 'card', 'not-a-number'), null);
  assert.equal(findOffer(a, 'item', 'missing_item'), null);
  assert.equal(findOffer(a, 'other', firstItem.id), null);
});

test('UTC day string and reset countdown compute cleanly', () => {
  const dt = new Date('2026-12-30T23:55:30.000Z');
  assert.equal(getUtcDayString(dt), '2026-12-30');
  assert.equal(getSecondsUntilUtcReset(dt), 270);
});
