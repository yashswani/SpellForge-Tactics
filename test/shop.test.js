const test = require('node:test');
const assert = require('node:assert/strict');
const { getShopItems } = require('../game/avatar');
const { isChestOnlyCard, ALL_CARDS } = require('../game/cards');
const { getArenaRoad } = require('../game/arenas');
const {
  ITEM_PRICES,
  getItemPrice,
  getCardPrice,
  getDiscountedPrice,
  getUtcDayString,
  getSecondsUntilUtcReset,
  generateDailyOffers,
  findOffer,
  getCatalogPrice,
  getFullCatalogEntries
} = require('../game/shop');

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test('shop prices match rarity, card tier, and 20% daily deal discount formulas', () => {
  assert.equal(getItemPrice('common'), ITEM_PRICES.common);
  assert.equal(getItemPrice('common'), 200);
  assert.equal(getItemPrice('rare'), 500);
  assert.equal(getItemPrice('epic'), 1200);
  assert.equal(getItemPrice('legendary'), null);

  assert.equal(getDiscountedPrice(200), 160);
  assert.equal(getDiscountedPrice(500), 400);
  assert.equal(getDiscountedPrice(1200), 960);

  assert.equal(getCardPrice({ unlockTrophies: 100 }), 250);
  assert.equal(getCardPrice({ unlockTrophies: 300 }), 350);
  assert.equal(getCardPrice({ unlockTrophies: 1200 }), 800);
});

test('generateDailyOffers selects up to 8 unowned items (one per slot) and 4 reached chest cards', () => {
  const rng = makeRng(12345);
  const ownedItems = ['robe_ash', 'hat_halo', 'robe_sage'];
  const unlockedCards = [12, 13];
  const offers = generateDailyOffers({
    bestTrophies: 300,
    ownedItemIds: ownedItems,
    unlockedCardIds: unlockedCards,
    allShopItems: getShopItems(),
    rng
  });

  assert.equal(offers.items.length, 8);
  assert.equal(offers.cards.length, 4);

  const slotsSeen = new Set(offers.items.map((i) => i.slot));
  assert.deepEqual([...slotsSeen].sort(), ['aura', 'hat', 'robe', 'staff']);

  for (const item of offers.items) {
    assert.equal(item.basePrice, getItemPrice(item.rarity));
    assert.equal(item.price, getDiscountedPrice(item.basePrice));
    assert.equal(ownedItems.includes(item.id), false);
  }

  for (const card of offers.cards) {
    const raw = ALL_CARDS.find((c) => c.id === card.id);
    assert.equal(isChestOnlyCard(raw), true);
    assert.ok(raw.unlockTrophies <= 300);
    assert.equal(unlockedCards.includes(card.id), false);
    assert.equal(card.basePrice, getCardPrice(raw));
    assert.equal(card.price, getDiscountedPrice(card.basePrice));
  }
});

test('full catalog includes every chest/shop item and chest-only card with locks and deal pricing', () => {
  const dailyOffers = generateDailyOffers({ bestTrophies: 200, rng: makeRng(5) });
  const { items, cards } = getFullCatalogEntries({
    bestTrophies: 200,
    ownedItemIds: ['robe_ash'],
    unlockedCardIds: [12],
    dailyOffers
  });

  assert.equal(items.length, 36);
  assert.equal(cards.length, ALL_CARDS.filter(isChestOnlyCard).length);
  assert.equal(items.find((i) => i.id === 'robe_ash').owned, true);
  assert.equal(cards.find((c) => c.id === 12).owned, true);
  assert.equal(cards.find((c) => c.unlockTrophies === 300).locked, true);
  assert.equal(cards.find((c) => c.unlockTrophies === 300).sigilsNeeded, 100);

  const dealItem = dailyOffers.items[0];
  const dealPrice = getCatalogPrice({ type: 'item', id: dealItem.id, dailyOffers });
  assert.equal(dealPrice.isDeal, true);
  assert.equal(dealPrice.price, getDiscountedPrice(getItemPrice(dealItem.rarity)));

  const fullItem = items.find((i) => !i.isDeal);
  const fullPrice = getCatalogPrice({ type: 'item', id: fullItem.id, dailyOffers });
  assert.equal(fullPrice.isDeal, false);
  assert.equal(fullPrice.price, fullPrice.basePrice);
  assert.equal(findOffer(dailyOffers, 'item', dealItem.id).id, dealItem.id);
});

test('generateDailyOffers returns empty lists when all items owned and no cards reached/unowned', () => {
  const allItemIds = getShopItems().map((i) => i.id);
  const noOffers = generateDailyOffers({
    bestTrophies: 0,
    ownedItemIds: allItemIds,
    unlockedCardIds: [],
    allShopItems: getShopItems(),
    rng: makeRng(7)
  });

  assert.deepEqual(noOffers.items, []);
  assert.deepEqual(noOffers.cards, []);

  const tier100ChestIds = ALL_CARDS.filter((c) => isChestOnlyCard(c) && c.unlockTrophies === 100).map((c) => c.id);
  const partialOffers = generateDailyOffers({
    bestTrophies: 100,
    ownedItemIds: allItemIds.slice(0, -2),
    unlockedCardIds: tier100ChestIds,
    allShopItems: getShopItems(),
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

test('UTC day string, reset countdown, and getArenaRoad compute accurately', () => {
  const dt = new Date('2026-12-30T23:55:30.000Z');
  assert.equal(getUtcDayString(dt), '2026-12-30');
  assert.equal(getSecondsUntilUtcReset(dt), 270);

  const road = getArenaRoad(550, ALL_CARDS);
  assert.equal(road.length, 5);
  assert.deepEqual(road.map((a) => a.status), ['reached', 'reached', 'current', 'locked', 'locked']);
  assert.equal(road[2].remainingToNext, 250);
  assert.equal(road.reduce((sum, a) => sum + a.cards.length, 0), ALL_CARDS.length);
});
