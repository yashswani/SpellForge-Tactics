const { ALL_CARDS, isChestOnlyCard, getChestEligibleUnownedCards } = require('./cards');
const { AVATAR_SLOTS, getShopItems } = require('./avatar');

const ITEM_PRICES = {
  common: 200,
  rare: 500,
  epic: 1200
};

const MAX_ITEM_OFFERS = 8;
const MAX_CARD_OFFERS = 4;
const CARD_BASE_PRICE = 200;
const CARD_TIER_STEP_PRICE = 50;
const DAILY_DEAL_DISCOUNT = 0.2;

function getItemPrice(rarity) {
  if (typeof rarity !== 'string') return null;
  const price = ITEM_PRICES[rarity.toLowerCase()];
  return Number.isInteger(price) ? price : null;
}

function getCardTier(cardOrTrophies) {
  const trophies = typeof cardOrTrophies === 'object' && cardOrTrophies !== null
    ? Number(cardOrTrophies.unlockTrophies)
    : Number(cardOrTrophies);
  if (!Number.isFinite(trophies) || trophies <= 0) return 0;
  return Math.floor(trophies / 100);
}

function getCardPrice(cardOrTrophies) {
  return CARD_BASE_PRICE + CARD_TIER_STEP_PRICE * getCardTier(cardOrTrophies);
}

function getDiscountedPrice(basePrice) {
  return Math.max(1, Math.round(Number(basePrice) * (1 - DAILY_DEAL_DISCOUNT)));
}

function getUtcDayString(now = new Date()) {
  const date = now instanceof Date ? now : new Date(now);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getSecondsUntilUtcReset(now = new Date()) {
  const date = now instanceof Date ? now : new Date(now);
  const nextMidnight = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate() + 1,
    0,
    0,
    0,
    0
  );
  return Math.max(0, Math.ceil((nextMidnight - date.getTime()) / 1000));
}

function shuffleWithRng(list, rng = Math.random) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const r = Math.max(0, Math.min(0.9999999999, Number(rng())));
    const j = Math.floor(r * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pickDailyItems(itemPool, maxCount, rng = Math.random) {
  const picked = [];
  const pickedIds = new Set();

  const slots = shuffleWithRng(AVATAR_SLOTS, rng);
  for (const slot of slots) {
    if (picked.length >= maxCount) break;
    const slotItems = itemPool.filter((item) => item.slot === slot);
    if (slotItems.length > 0) {
      const shuffled = shuffleWithRng(slotItems, rng);
      picked.push(shuffled[0]);
      pickedIds.add(shuffled[0].id);
    }
  }

  if (picked.length < maxCount) {
    const rest = shuffleWithRng(
      itemPool.filter((item) => !pickedIds.has(item.id)),
      rng
    );
    for (const item of rest) {
      if (picked.length >= maxCount) break;
      picked.push(item);
      pickedIds.add(item.id);
    }
  }

  return picked;
}

function generateDailyOffers({
  bestTrophies = 0,
  ownedItemIds = [],
  unlockedCardIds = [],
  allShopItems = getShopItems(),
  rng = Math.random
} = {}) {
  const ownedItemSet = ownedItemIds instanceof Set
    ? ownedItemIds
    : new Set(Array.from(ownedItemIds || [], String));

  const itemPool = (Array.isArray(allShopItems) ? allShopItems : []).filter((item) =>
    item &&
    (item.source === 'chest' || item.source === 'shop') &&
    getItemPrice(item.rarity) !== null &&
    !ownedItemSet.has(item.id)
  );

  const items = pickDailyItems(itemPool, MAX_ITEM_OFFERS, rng).map((item) => {
    const basePrice = getItemPrice(item.rarity);
    return {
      type: 'item',
      id: item.id,
      slot: item.slot,
      name: item.name,
      rarity: item.rarity,
      source: item.source,
      color: item.color,
      basePrice,
      price: getDiscountedPrice(basePrice)
    };
  });

  const cardPool = getChestEligibleUnownedCards(bestTrophies, unlockedCardIds);
  const cards = shuffleWithRng(cardPool, rng)
    .slice(0, Math.min(MAX_CARD_OFFERS, cardPool.length))
    .map((card) => {
      const basePrice = getCardPrice(card);
      return {
        type: 'card',
        id: card.id,
        name: card.name,
        element: card.element,
        manaCost: card.manaCost,
        effectType: card.effectType,
        value: card.value,
        unlockTrophies: card.unlockTrophies,
        basePrice,
        price: getDiscountedPrice(basePrice)
      };
    });

  return { items, cards };
}

function findOffer(offers, type, rawId) {
  if (!offers || typeof offers !== 'object') return null;

  if (type === 'item') {
    if (typeof rawId !== 'string' || rawId.length === 0) return null;
    const list = Array.isArray(offers.items) ? offers.items : [];
    return list.find((entry) => entry && entry.id === rawId) || null;
  }

  if (type === 'card') {
    const id = typeof rawId === 'number'
      ? rawId
      : (typeof rawId === 'string' && /^\d+$/.test(rawId.trim()) ? Number(rawId.trim()) : NaN);
    if (!Number.isSafeInteger(id) || id <= 0) return null;
    const list = Array.isArray(offers.cards) ? offers.cards : [];
    return list.find((entry) => entry && Number(entry.id) === id) || null;
  }

  return null;
}

function getCatalogItem(itemId) {
  if (typeof itemId !== 'string') return null;
  return getShopItems().find((item) => item.id === itemId) || null;
}

function getCatalogChestCard(cardId) {
  const id = typeof cardId === 'number'
    ? cardId
    : (typeof cardId === 'string' && /^\d+$/.test(cardId.trim()) ? Number(cardId.trim()) : NaN);
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  const card = ALL_CARDS.find((entry) => entry.id === id);
  if (!card || !isChestOnlyCard(card)) return null;
  return card;
}

function getCatalogPrice({ type, id, dailyOffers = null }) {
  if (type === 'item') {
    const entry = getCatalogItem(id);
    if (!entry) return null;
    const basePrice = getItemPrice(entry.rarity);
    if (basePrice === null) return null;
    const isDeal = Boolean(findOffer(dailyOffers, 'item', entry.id));
    return {
      entry,
      basePrice,
      price: isDeal ? getDiscountedPrice(basePrice) : basePrice,
      isDeal
    };
  }

  if (type === 'card') {
    const entry = getCatalogChestCard(id);
    if (!entry) return null;
    const basePrice = getCardPrice(entry);
    const isDeal = Boolean(findOffer(dailyOffers, 'card', entry.id));
    return {
      entry,
      basePrice,
      price: isDeal ? getDiscountedPrice(basePrice) : basePrice,
      isDeal
    };
  }

  return null;
}

function getFullCatalogEntries({
  bestTrophies = 0,
  ownedItemIds = [],
  unlockedCardIds = [],
  dailyOffers = { items: [], cards: [] }
} = {}) {
  const safeBest = Math.max(0, Number(bestTrophies) || 0);
  const ownedItemSet = ownedItemIds instanceof Set
    ? ownedItemIds
    : new Set(Array.from(ownedItemIds || [], String));
  const unlockedCardSet = unlockedCardIds instanceof Set
    ? unlockedCardIds
    : new Set(Array.from(unlockedCardIds || [], Number));

  const items = getShopItems().map((item) => {
    const basePrice = getItemPrice(item.rarity);
    const isDeal = Boolean(findOffer(dailyOffers, 'item', item.id));
    return {
      type: 'item',
      id: item.id,
      slot: item.slot,
      name: item.name,
      rarity: item.rarity,
      source: item.source,
      color: item.color,
      basePrice,
      price: isDeal ? getDiscountedPrice(basePrice) : basePrice,
      isDeal,
      owned: ownedItemSet.has(item.id),
      locked: false,
      sigilsNeeded: 0
    };
  });

  const cards = ALL_CARDS.filter(isChestOnlyCard).map((card) => {
    const basePrice = getCardPrice(card);
    const isDeal = Boolean(findOffer(dailyOffers, 'card', card.id));
    const locked = card.unlockTrophies > safeBest;
    return {
      type: 'card',
      id: card.id,
      name: card.name,
      element: card.element,
      manaCost: card.manaCost,
      effectType: card.effectType,
      value: card.value,
      unlockTrophies: card.unlockTrophies,
      rarity: card.unlockTrophies >= 900 ? 'epic' : (card.unlockTrophies >= 500 ? 'rare' : 'common'),
      basePrice,
      price: isDeal ? getDiscountedPrice(basePrice) : basePrice,
      isDeal,
      owned: unlockedCardSet.has(card.id),
      locked,
      sigilsNeeded: locked ? card.unlockTrophies - safeBest : 0
    };
  });

  return { items, cards };
}

module.exports = {
  ITEM_PRICES,
  MAX_ITEM_OFFERS,
  MAX_CARD_OFFERS,
  CARD_BASE_PRICE,
  CARD_TIER_STEP_PRICE,
  DAILY_DEAL_DISCOUNT,
  getItemPrice,
  getCardTier,
  getCardPrice,
  getDiscountedPrice,
  getUtcDayString,
  getSecondsUntilUtcReset,
  generateDailyOffers,
  findOffer,
  getCatalogItem,
  getCatalogChestCard,
  getCatalogPrice,
  getFullCatalogEntries
};
