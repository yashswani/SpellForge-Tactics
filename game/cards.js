const DEFAULT_DECK = [
  { id: 1, name: 'Fireball', element: 'FIRE', manaCost: 2, effectType: 'DAMAGE', value: 18, unlockTrophies: 0 },
  { id: 2, name: 'Inferno Burst', element: 'FIRE', manaCost: 5, effectType: 'DAMAGE', value: 42, unlockTrophies: 0 },
  { id: 3, name: 'Healing Rain', element: 'WATER', manaCost: 3, effectType: 'HEAL', value: 25, unlockTrophies: 0 },
  { id: 4, name: 'Tidal Wave', element: 'WATER', manaCost: 4, effectType: 'DAMAGE', value: 28, unlockTrophies: 0 },
  { id: 5, name: 'Earthen Rampart', element: 'EARTH', manaCost: 2, effectType: 'SHIELD', value: 20, unlockTrophies: 0 },
  { id: 6, name: 'Stone Barrier', element: 'EARTH', manaCost: 4, effectType: 'SHIELD', value: 45, unlockTrophies: 0 },
  { id: 7, name: 'Wind Slash', element: 'AIR', manaCost: 1, effectType: 'DAMAGE', value: 10, unlockTrophies: 0 },
  { id: 8, name: 'Cyclone Striker', element: 'AIR', manaCost: 3, effectType: 'DAMAGE', value: 24, unlockTrophies: 0 }
];

const UNLOCKABLE_CARDS = [
  // Tier 100 (ids 9-14: 2F, 2W, 1E, 1A)
  { id: 9, name: 'Ember Dart', element: 'FIRE', manaCost: 1, effectType: 'BURN', value: 4, unlockTrophies: 100 },
  { id: 10, name: 'Mist Mend', element: 'WATER', manaCost: 1, effectType: 'HEAL', value: 12, unlockTrophies: 100 },
  { id: 11, name: 'Pebble Ward', element: 'EARTH', manaCost: 1, effectType: 'SHIELD', value: 12, unlockTrophies: 100 },
  { id: 12, name: 'Zephyr Step', element: 'AIR', manaCost: 1, effectType: 'DRAW', value: 1, unlockTrophies: 100 },
  { id: 13, name: 'Cinder Spark', element: 'FIRE', manaCost: 1, effectType: 'MANA', value: 2, unlockTrophies: 100 },
  { id: 14, name: 'Brine Needle', element: 'WATER', manaCost: 2, effectType: 'PIERCE', value: 14, unlockTrophies: 100 },

  // Tier 200 (ids 15-20: 1F, 1W, 2E, 2A)
  { id: 15, name: 'Granite Shard', element: 'EARTH', manaCost: 2, effectType: 'DAMAGE', value: 17, unlockTrophies: 200 },
  { id: 16, name: 'Gale Blink', element: 'AIR', manaCost: 1, effectType: 'MANA', value: 2, unlockTrophies: 200 },
  { id: 17, name: 'Searing Brand', element: 'FIRE', manaCost: 2, effectType: 'BURN', value: 7, unlockTrophies: 200 },
  { id: 18, name: 'Riptide Sip', element: 'WATER', manaCost: 2, effectType: 'DRAIN', value: 12, unlockTrophies: 200 },
  { id: 19, name: 'Root Guard', element: 'EARTH', manaCost: 2, effectType: 'HEAL', value: 18, unlockTrophies: 200 },
  { id: 20, name: 'Razor Breeze', element: 'AIR', manaCost: 2, effectType: 'PIERCE', value: 15, unlockTrophies: 200 },

  // Tier 300 (ids 21-26: 2F, 2W, 1E, 1A)
  { id: 21, name: 'Scorch Arc', element: 'FIRE', manaCost: 3, effectType: 'DAMAGE', value: 26, unlockTrophies: 300 },
  { id: 22, name: 'Spring Tide', element: 'WATER', manaCost: 2, effectType: 'DRAW', value: 2, unlockTrophies: 300 },
  { id: 23, name: 'Ironbark Wall', element: 'EARTH', manaCost: 3, effectType: 'SHIELD', value: 32, unlockTrophies: 300 },
  { id: 24, name: 'Storm Gust', element: 'AIR', manaCost: 2, effectType: 'DAMAGE', value: 19, unlockTrophies: 300 },
  { id: 25, name: 'Ash Bite', element: 'FIRE', manaCost: 2, effectType: 'DRAIN', value: 13, unlockTrophies: 300 },
  { id: 26, name: 'Dew Drop', element: 'WATER', manaCost: 1, effectType: 'MANA', value: 2, unlockTrophies: 300 },

  // Tier 400 (ids 27-32: 1F, 1W, 2E, 2A)
  { id: 27, name: 'Bramble Lance', element: 'EARTH', manaCost: 3, effectType: 'PIERCE', value: 21, unlockTrophies: 400 },
  { id: 28, name: 'Slipstream', element: 'AIR', manaCost: 2, effectType: 'DRAW', value: 2, unlockTrophies: 400 },
  { id: 29, name: 'Blaze Surge', element: 'FIRE', manaCost: 2, effectType: 'MANA', value: 4, unlockTrophies: 400 },
  { id: 30, name: 'Coral Balm', element: 'WATER', manaCost: 3, effectType: 'SHIELD', value: 30, unlockTrophies: 400 },
  { id: 31, name: 'Loam Pulse', element: 'EARTH', manaCost: 1, effectType: 'MANA', value: 2, unlockTrophies: 400 },
  { id: 32, name: 'Cloud Veil', element: 'AIR', manaCost: 2, effectType: 'SHIELD', value: 21, unlockTrophies: 400 },

  // Tier 500 (ids 33-38: 2F, 2W, 1E, 1A)
  { id: 33, name: 'Flame Whip', element: 'FIRE', manaCost: 3, effectType: 'PIERCE', value: 22, unlockTrophies: 500 },
  { id: 34, name: 'Siren Drain', element: 'WATER', manaCost: 3, effectType: 'DRAIN', value: 18, unlockTrophies: 500 },
  { id: 35, name: 'Moss Vitality', element: 'EARTH', manaCost: 3, effectType: 'HEAL', value: 26, unlockTrophies: 500 },
  { id: 36, name: 'Tempest Cut', element: 'AIR', manaCost: 4, effectType: 'DAMAGE', value: 33, unlockTrophies: 500 },
  { id: 37, name: 'Pyre Sigil', element: 'FIRE', manaCost: 3, effectType: 'BURN', value: 10, unlockTrophies: 500 },
  { id: 38, name: 'Frost Shard', element: 'WATER', manaCost: 3, effectType: 'DAMAGE', value: 25, unlockTrophies: 500 },

  // Tier 600 (ids 39-44: 1F, 1W, 2E, 2A)
  { id: 39, name: 'Quake Slam', element: 'EARTH', manaCost: 4, effectType: 'DAMAGE', value: 34, unlockTrophies: 600 },
  { id: 40, name: 'Aero Mend', element: 'AIR', manaCost: 3, effectType: 'HEAL', value: 24, unlockTrophies: 600 },
  { id: 41, name: 'Magma Bolt', element: 'FIRE', manaCost: 4, effectType: 'DAMAGE', value: 35, unlockTrophies: 600 },
  { id: 42, name: 'Abyssal Surge', element: 'WATER', manaCost: 2, effectType: 'MANA', value: 4, unlockTrophies: 600 },
  { id: 43, name: 'Terra Draw', element: 'EARTH', manaCost: 2, effectType: 'DRAW', value: 2, unlockTrophies: 600 },
  { id: 44, name: 'Sky Shear', element: 'AIR', manaCost: 4, effectType: 'PIERCE', value: 27, unlockTrophies: 600 },

  // Tier 700 (ids 45-50: 2F, 2W, 1E, 1A)
  { id: 45, name: 'Cinder Feast', element: 'FIRE', manaCost: 4, effectType: 'DRAIN', value: 23, unlockTrophies: 700 },
  { id: 46, name: 'Maelstrom', element: 'WATER', manaCost: 5, effectType: 'DAMAGE', value: 40, unlockTrophies: 700 },
  { id: 47, name: 'Sandstone Grip', element: 'EARTH', manaCost: 4, effectType: 'DRAIN', value: 22, unlockTrophies: 700 },
  { id: 48, name: 'Vortex Siphon', element: 'AIR', manaCost: 3, effectType: 'DRAIN', value: 19, unlockTrophies: 700 },
  { id: 49, name: 'Ember Focus', element: 'FIRE', manaCost: 3, effectType: 'DRAW', value: 3, unlockTrophies: 700 },
  { id: 50, name: 'Glacier Wall', element: 'WATER', manaCost: 5, effectType: 'SHIELD', value: 52, unlockTrophies: 700 },

  // Tier 800 (ids 51-56: 1F, 1W, 2E, 2A)
  { id: 51, name: 'Obsidian Spike', element: 'EARTH', manaCost: 5, effectType: 'PIERCE', value: 34, unlockTrophies: 800 },
  { id: 52, name: 'Jetstream', element: 'AIR', manaCost: 3, effectType: 'MANA', value: 5, unlockTrophies: 800 },
  { id: 53, name: 'Brimstone Wave', element: 'FIRE', manaCost: 4, effectType: 'BURN', value: 13, unlockTrophies: 800 },
  { id: 54, name: 'Rime Spear', element: 'WATER', manaCost: 5, effectType: 'PIERCE', value: 33, unlockTrophies: 800 },
  { id: 55, name: 'Crag Aegis', element: 'EARTH', manaCost: 5, effectType: 'SHIELD', value: 55, unlockTrophies: 800 },
  { id: 56, name: 'Static Gales', element: 'AIR', manaCost: 4, effectType: 'BURN', value: 12, unlockTrophies: 800 },

  // Tier 900 (ids 57-62: 2F, 2W, 1E, 1A)
  { id: 57, name: 'Solar Lance', element: 'FIRE', manaCost: 5, effectType: 'PIERCE', value: 36, unlockTrophies: 900 },
  { id: 58, name: 'Tidal Renewal', element: 'WATER', manaCost: 5, effectType: 'HEAL', value: 42, unlockTrophies: 900 },
  { id: 59, name: 'Bedrock Surge', element: 'EARTH', manaCost: 3, effectType: 'MANA', value: 5, unlockTrophies: 900 },
  { id: 60, name: 'Updraft Tome', element: 'AIR', manaCost: 3, effectType: 'DRAW', value: 3, unlockTrophies: 900 },
  { id: 61, name: 'Phoenix Coat', element: 'FIRE', manaCost: 4, effectType: 'SHIELD', value: 40, unlockTrophies: 900 },
  { id: 62, name: 'Steam Boil', element: 'WATER', manaCost: 4, effectType: 'BURN', value: 13, unlockTrophies: 900 },

  // Tier 1000 (ids 63-68: 1F, 1W, 2E, 2A)
  { id: 63, name: 'Meteor Crush', element: 'EARTH', manaCost: 6, effectType: 'DAMAGE', value: 50, unlockTrophies: 1000 },
  { id: 64, name: 'Hurricane', element: 'AIR', manaCost: 6, effectType: 'DAMAGE', value: 49, unlockTrophies: 1000 },
  { id: 65, name: 'Hellfire Nova', element: 'FIRE', manaCost: 6, effectType: 'DAMAGE', value: 52, unlockTrophies: 1000 },
  { id: 66, name: 'Kraken Grasp', element: 'WATER', manaCost: 6, effectType: 'DRAIN', value: 32, unlockTrophies: 1000 },
  { id: 67, name: 'Amber Bloom', element: 'EARTH', manaCost: 5, effectType: 'HEAL', value: 40, unlockTrophies: 1000 },
  { id: 68, name: 'Zephyr Barrier', element: 'AIR', manaCost: 5, effectType: 'SHIELD', value: 50, unlockTrophies: 1000 },

  // Tier 1100 (ids 69-74: 2F, 2W, 1E, 1A)
  { id: 69, name: 'Lava Core', element: 'FIRE', manaCost: 6, effectType: 'BURN', value: 18, unlockTrophies: 1100 },
  { id: 70, name: 'Deep Current', element: 'WATER', manaCost: 6, effectType: 'DRAW', value: 4, unlockTrophies: 1100 },
  { id: 71, name: 'Tectonic Leech', element: 'EARTH', manaCost: 6, effectType: 'DRAIN', value: 34, unlockTrophies: 1100 },
  { id: 72, name: 'Skyfire Edge', element: 'AIR', manaCost: 7, effectType: 'PIERCE', value: 46, unlockTrophies: 1100 },
  { id: 73, name: 'Ignite Surge', element: 'FIRE', manaCost: 5, effectType: 'MANA', value: 8, unlockTrophies: 1100 },
  { id: 74, name: 'Leviathan Pike', element: 'WATER', manaCost: 7, effectType: 'PIERCE', value: 48, unlockTrophies: 1100 },

  // Tier 1200 (ids 75-80: 1F, 1W, 2E, 2A)
  { id: 75, name: 'Titan Bastion', element: 'EARTH', manaCost: 8, effectType: 'SHIELD', value: 80, unlockTrophies: 1200 },
  { id: 76, name: 'Nimbus Grace', element: 'AIR', manaCost: 7, effectType: 'HEAL', value: 58, unlockTrophies: 1200 },
  { id: 77, name: 'Starfire Wrath', element: 'FIRE', manaCost: 9, effectType: 'DAMAGE', value: 76, unlockTrophies: 1200 },
  { id: 78, name: 'Oceanic Wrath', element: 'WATER', manaCost: 9, effectType: 'DAMAGE', value: 74, unlockTrophies: 1200 },
  { id: 79, name: 'Worldbreaker', element: 'EARTH', manaCost: 10, effectType: 'PIERCE', value: 65, unlockTrophies: 1200 },
  { id: 80, name: 'Astral Typhoon', element: 'AIR', manaCost: 10, effectType: 'DAMAGE', value: 82, unlockTrophies: 1200 }
];

const ALL_CARDS = [...DEFAULT_DECK, ...UNLOCKABLE_CARDS];

function normalizeUnlockedIds(unlockedCardIds) {
  if (!unlockedCardIds) return new Set();
  if (unlockedCardIds instanceof Set) return unlockedCardIds;
  return new Set(Array.from(unlockedCardIds, Number));
}

function isChestOnlyCard(card) {
  if (!card || !Number.isInteger(card.id) || card.id < 9) return false;
  return ((card.id - 9) % 6) >= 3;
}

function isCardOwned(card, bestTrophies = 0, unlockedCardIds = null) {
  if (!card) return false;
  if (card.id >= 1 && card.id <= 8) return true;
  const safeBest = Number(bestTrophies) || 0;
  const unlockedSet = normalizeUnlockedIds(unlockedCardIds);
  if (unlockedSet.has(card.id)) return true;
  if (isChestOnlyCard(card)) return false;
  return card.unlockTrophies <= safeBest;
}

function getOwnedCards(bestTrophies = 0, unlockedCardIds = null) {
  const unlockedSet = normalizeUnlockedIds(unlockedCardIds);
  return ALL_CARDS.filter(card => isCardOwned(card, bestTrophies, unlockedSet));
}

function getChestEligibleUnownedCards(bestTrophies = 0, unlockedCardIds = null) {
  const safeBest = Number(bestTrophies) || 0;
  const unlockedSet = normalizeUnlockedIds(unlockedCardIds);
  return ALL_CARDS.filter(card =>
    isChestOnlyCard(card) &&
    card.unlockTrophies <= safeBest &&
    !unlockedSet.has(card.id)
  );
}

function getUnlockedCards(trophies = 0) {
  const safeTrophies = Number(trophies) || 0;
  return ALL_CARDS.filter(card => card.unlockTrophies <= safeTrophies);
}

module.exports = {
  DEFAULT_DECK,
  ALL_CARDS,
  isChestOnlyCard,
  isCardOwned,
  getOwnedCards,
  getChestEligibleUnownedCards,
  getUnlockedCards
};
