const { isUpgradableCard } = require('./progression');

const CHEST_SLOTS = 4;

const CHEST_TYPES = {
  WOODEN: {
    type: 'WOODEN',
    name: 'Wooden Chest',
    weight: 0.6,
    unlockSeconds: 15 * 60,
    goldMin: 25,
    goldMax: 45,
    totalCopies: 3,
    cardStacks: 2,
    newCardChance: 0.25,
    itemChance: 0.15,
    itemRarities: ['common']
  },
  SILVER: {
    type: 'SILVER',
    name: 'Silver Chest',
    weight: 0.25,
    unlockSeconds: 60 * 60,
    goldMin: 60,
    goldMax: 100,
    totalCopies: 6,
    cardStacks: 2,
    newCardChance: 0.5,
    itemChance: 0.3,
    itemRarities: ['common', 'rare']
  },
  GOLDEN: {
    type: 'GOLDEN',
    name: 'Golden Chest',
    weight: 0.12,
    unlockSeconds: 3 * 60 * 60,
    goldMin: 150,
    goldMax: 240,
    totalCopies: 12,
    cardStacks: 3,
    newCardChance: 1,
    itemChance: 0.6,
    itemRarities: ['rare', 'epic']
  },
  MAGIC: {
    type: 'MAGIC',
    name: 'Magic Chest',
    weight: 0.03,
    unlockSeconds: 8 * 60 * 60,
    goldMin: 350,
    goldMax: 520,
    totalCopies: 24,
    cardStacks: 4,
    newCardChance: 1,
    itemChance: 1,
    itemRarities: ['epic']
  }
};

const CHEST_ORDER = ['WOODEN', 'SILVER', 'GOLDEN', 'MAGIC'];

function rollChestType(rng = Math.random) {
  const r = Math.max(0, Math.min(0.9999999999, Number(rng())));
  let acc = 0;
  for (const key of CHEST_ORDER) {
    acc += CHEST_TYPES[key].weight;
    if (r < acc) {
      return key;
    }
  }
  return 'MAGIC';
}

function findFreeSlot(occupiedSlots = []) {
  const used = new Set(occupiedSlots.map((s) => Number(s)));
  for (let slot = 0; slot < CHEST_SLOTS; slot++) {
    if (!used.has(slot)) return slot;
  }
  return null;
}

function getChestRemainingSeconds(unlockAt, now = Date.now()) {
  if (!unlockAt) return null;
  const targetMs = unlockAt instanceof Date ? unlockAt.getTime() : Date.parse(unlockAt);
  if (Number.isNaN(targetMs)) return null;
  return Math.max(0, Math.ceil((targetMs - now) / 1000));
}

function isChestReady(chestRow, now = Date.now()) {
  if (!chestRow || !chestRow.unlock_at) return false;
  const targetMs = chestRow.unlock_at instanceof Date
    ? chestRow.unlock_at.getTime()
    : Date.parse(chestRow.unlock_at);
  if (Number.isNaN(targetMs)) return false;
  return targetMs <= now;
}

function getUnlockAt(chestType, now = Date.now()) {
  const meta = CHEST_TYPES[chestType];
  if (!meta) return null;
  return new Date(now + meta.unlockSeconds * 1000);
}

function rollChestItem(chestType, allChestItems = [], ownedItemIds = [], rng = Math.random) {
  const meta = CHEST_TYPES[chestType] || CHEST_TYPES.WOODEN;
  if (!Array.isArray(allChestItems) || allChestItems.length === 0) return null;

  const ownedSet = ownedItemIds instanceof Set
    ? ownedItemIds
    : new Set(Array.from(ownedItemIds || [], String));
  const allowedRarities = new Set(meta.itemRarities || []);

  const pool = allChestItems.filter((item) =>
    item &&
    item.source === 'chest' &&
    allowedRarities.has(item.rarity) &&
    !ownedSet.has(item.id)
  );
  if (pool.length === 0) return null;
  if (rng() >= meta.itemChance) return null;

  const idx = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
  const picked = pool[idx];
  return {
    itemId: picked.id,
    slot: picked.slot,
    name: picked.name,
    rarity: picked.rarity,
    color: picked.color
  };
}

function rollChestRewards(
  chestType,
  ownedCards,
  rng = Math.random,
  eligibleUnownedCards = [],
  allChestItems = [],
  ownedItemIds = []
) {
  const meta = CHEST_TYPES[chestType] || CHEST_TYPES.WOODEN;
  const goldSpan = meta.goldMax - meta.goldMin + 1;
  const gold = meta.goldMin + Math.floor(rng() * goldSpan);

  let newCard = null;
  if (Array.isArray(eligibleUnownedCards) && eligibleUnownedCards.length > 0 && rng() < meta.newCardChance) {
    const idx = Math.min(eligibleUnownedCards.length - 1, Math.floor(rng() * eligibleUnownedCards.length));
    const picked = eligibleUnownedCards[idx];
    newCard = {
      cardId: picked.id,
      name: picked.name,
      element: picked.element,
      manaCost: picked.manaCost,
      effectType: picked.effectType,
      value: picked.value
    };
  }

  const newItem = rollChestItem(chestType, allChestItems, ownedItemIds, rng);

  const pool = (Array.isArray(ownedCards) ? ownedCards : []).filter(isUpgradableCard);
  if (pool.length === 0) {
    return { gold, cardCopies: [], newCard, newItem };
  }

  const shuffled = pool.slice();
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const stackCount = Math.min(meta.cardStacks, shuffled.length);
  const base = Math.floor(meta.totalCopies / stackCount);
  const rem = meta.totalCopies % stackCount;

  const cardCopies = [];
  for (let i = 0; i < stackCount; i++) {
    cardCopies.push({
      cardId: shuffled[i].id,
      name: shuffled[i].name,
      copies: base + (i < rem ? 1 : 0)
    });
  }

  return { gold, cardCopies, newCard, newItem };
}

module.exports = {
  CHEST_SLOTS,
  CHEST_TYPES,
  CHEST_ORDER,
  rollChestType,
  findFreeSlot,
  getChestRemainingSeconds,
  isChestReady,
  getUnlockAt,
  rollChestItem,
  rollChestRewards
};
