const AVATAR_SLOTS = ['robe', 'hat', 'staff', 'aura'];

const AVATAR_CATALOG = {
  robe: [
    { id: 'cobalt', name: 'Cobalt Cloak', source: 'starter', color: '#2563eb' },
    { id: 'crimson', name: 'Crimson Mantle', source: 'starter', color: '#dc2626' },
    { id: 'emerald', name: 'Emerald Vestment', source: 'starter', color: '#16a34a' },
    { id: 'violet', name: 'Violet Shroud', source: 'starter', color: '#7c3aed' },
    { id: 'obsidian', name: 'Obsidian Coat', source: 'starter', color: '#334155' },
    { id: 'robe_ash', name: 'Ashweaver', source: 'chest', rarity: 'common', color: '#78716c' },
    { id: 'robe_tide', name: 'Tidecaller', source: 'chest', rarity: 'rare', color: '#0891b2' },
    { id: 'robe_astral', name: 'Astral Mantle', source: 'chest', rarity: 'epic', color: '#f59e0b' }
  ],
  hat: [
    { id: 'classic', name: 'Arcane Point', source: 'starter', color: '#1e40af' },
    { id: 'crown', name: 'Starlight Crown', source: 'starter', color: '#facc15' },
    { id: 'hood', name: 'Shadow Hood', source: 'starter', color: '#312e81' },
    { id: 'witch', name: 'Brimmed Hat', source: 'starter', color: '#6b21a8' },
    { id: 'horned', name: 'Horned Helm', source: 'starter', color: '#991b1b' },
    { id: 'hat_beanie', name: 'Wanderer Cap', source: 'chest', rarity: 'common', color: '#92400e' },
    { id: 'hat_halo', name: 'Rune Diadem', source: 'chest', rarity: 'rare', color: '#38bdf8' },
    { id: 'hat_phoenix', name: 'Phoenix Crest', source: 'chest', rarity: 'epic', color: '#ff5722' }
  ],
  staff: [
    { id: 'diamond', name: 'Frost Diamond', source: 'starter', color: '#38bdf8' },
    { id: 'flame', name: 'Ember Torch', source: 'starter', color: '#ff5722' },
    { id: 'crescent', name: 'Moon Crescent', source: 'starter', color: '#e9d5ff' },
    { id: 'orb', name: 'Emerald Sphere', source: 'starter', color: '#4ade80' },
    { id: 'trident', name: 'Storm Trident', source: 'starter', color: '#facc15' },
    { id: 'staff_oak', name: 'Oak Crook', source: 'chest', rarity: 'common', color: '#a16207' },
    { id: 'staff_frost', name: 'Glacier Spire', source: 'chest', rarity: 'rare', color: '#67e8f9' },
    { id: 'staff_eclipse', name: 'Eclipse Scepter', source: 'chest', rarity: 'epic', color: '#f43f5e' }
  ],
  aura: [
    { id: 'arcane', name: 'Azure Ring', source: 'starter', color: '#38bdf8' },
    { id: 'ember', name: 'Ember Sparks', source: 'starter', color: '#ff5722' },
    { id: 'verdant', name: 'Leaf Sigil', source: 'starter', color: '#4ade80' },
    { id: 'amethyst', name: 'Void Halo', source: 'starter', color: '#c084fc' },
    { id: 'solar', name: 'Golden Flare', source: 'starter', color: '#facc15' },
    { id: 'aura_mist', name: 'Silver Mist', source: 'chest', rarity: 'common', color: '#cbd5e1' },
    { id: 'aura_storm', name: 'Storm Rings', source: 'chest', rarity: 'rare', color: '#38bdf8' },
    { id: 'aura_prism', name: 'Astral Halo', source: 'chest', rarity: 'epic', color: '#f472b6' }
  ]
};

const DEFAULT_AVATAR = {
  robe: 'cobalt',
  hat: 'classic',
  staff: 'diamond',
  aura: 'arcane'
};

const ITEMS_BY_SLOT = {};
for (const slot of AVATAR_SLOTS) {
  ITEMS_BY_SLOT[slot] = new Map(AVATAR_CATALOG[slot].map((item) => [item.id, item]));
}

function normalizeOwnedIds(ownedItemIds) {
  if (!ownedItemIds) return new Set();
  if (ownedItemIds instanceof Set) return ownedItemIds;
  return new Set(Array.from(ownedItemIds, String));
}

function getChestItems() {
  const list = [];
  for (const slot of AVATAR_SLOTS) {
    for (const item of AVATAR_CATALOG[slot]) {
      if (item.source === 'chest') {
        list.push({ ...item, slot });
      }
    }
  }
  return list;
}

function isItemOwned(slot, itemId, ownedItemIds = null) {
  const map = ITEMS_BY_SLOT[slot];
  if (!map || typeof itemId !== 'string') return false;
  const item = map.get(itemId);
  if (!item) return false;
  if (item.source === 'starter') return true;
  return normalizeOwnedIds(ownedItemIds).has(itemId);
}

function validateAvatar(raw, ownedItemIds = null) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Avatar choices must be an object.' };
  }
  const ownedSet = normalizeOwnedIds(ownedItemIds);
  const avatar = {};
  for (const slot of AVATAR_SLOTS) {
    const val = raw[slot];
    const map = ITEMS_BY_SLOT[slot];
    if (typeof val !== 'string' || !map.has(val)) {
      return { ok: false, error: `Invalid ${slot} option.` };
    }
    if (!isItemOwned(slot, val, ownedSet)) {
      const item = map.get(val);
      return { ok: false, error: `${item.name} is found in chests.` };
    }
    avatar[slot] = val;
  }
  return { ok: true, avatar };
}

function resolveAvatar(raw) {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const result = {};
  for (const slot of AVATAR_SLOTS) {
    const val = source[slot];
    const map = ITEMS_BY_SLOT[slot];
    result[slot] = typeof val === 'string' && map.has(val) ? val : DEFAULT_AVATAR[slot];
  }
  return result;
}

function hashSeed(input) {
  const str = String(input ?? '0');
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

function deriveBotAvatar(seedId) {
  let h = hashSeed(seedId);
  const avatar = {};
  for (const slot of AVATAR_SLOTS) {
    const items = AVATAR_CATALOG[slot].filter((item) => item.source === 'starter');
    avatar[slot] = items[h % items.length].id;
    h = (Math.imul(h ^ (h >>> 13), 1597334677) >>> 0);
  }
  return avatar;
}

module.exports = {
  AVATAR_SLOTS,
  AVATAR_CATALOG,
  DEFAULT_AVATAR,
  getChestItems,
  isItemOwned,
  validateAvatar,
  resolveAvatar,
  deriveBotAvatar
};
