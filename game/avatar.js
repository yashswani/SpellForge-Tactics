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
    { id: 'robe_astral', name: 'Astral Mantle', source: 'chest', rarity: 'epic', color: '#f59e0b' },
    { id: 'robe_sage', name: 'Sage Tunic', source: 'shop', rarity: 'common', color: '#4d7c0f' },
    { id: 'robe_slate', name: 'Slate Cloak', source: 'shop', rarity: 'common', color: '#64748b' },
    { id: 'robe_amber', name: 'Amber Raiment', source: 'shop', rarity: 'rare', color: '#d97706' },
    { id: 'robe_coral', name: 'Coral Vestment', source: 'shop', rarity: 'rare', color: '#f43f5e' },
    { id: 'robe_nebula', name: 'Nebula Garb', source: 'shop', rarity: 'epic', color: '#a21caf' },
    { id: 'robe_frostking', name: 'Glacier Regalia', source: 'shop', rarity: 'epic', color: '#0284c7' }
  ],
  hat: [
    { id: 'classic', name: 'Arcane Point', source: 'starter', color: '#1e40af' },
    { id: 'crown', name: 'Starlight Crown', source: 'starter', color: '#facc15' },
    { id: 'hood', name: 'Shadow Hood', source: 'starter', color: '#312e81' },
    { id: 'witch', name: 'Brimmed Hat', source: 'starter', color: '#6b21a8' },
    { id: 'horned', name: 'Horned Helm', source: 'starter', color: '#991b1b' },
    { id: 'hat_beanie', name: 'Wanderer Cap', source: 'chest', rarity: 'common', color: '#92400e' },
    { id: 'hat_halo', name: 'Rune Diadem', source: 'chest', rarity: 'rare', color: '#38bdf8' },
    { id: 'hat_phoenix', name: 'Phoenix Crest', source: 'chest', rarity: 'epic', color: '#ff5722' },
    { id: 'hat_beret', name: 'Scholar Beret', source: 'shop', rarity: 'common', color: '#475569' },
    { id: 'hat_bandana', name: 'Ember Wrap', source: 'shop', rarity: 'common', color: '#dc2626' },
    { id: 'hat_mitre', name: 'Gilded Mitre', source: 'shop', rarity: 'rare', color: '#eab308' },
    { id: 'hat_plume', name: 'Skyline Cap', source: 'shop', rarity: 'rare', color: '#0ea5e9' },
    { id: 'hat_eclipse', name: 'Void Crown', source: 'shop', rarity: 'epic', color: '#9333ea' },
    { id: 'hat_seraph', name: 'Solar Wings', source: 'shop', rarity: 'epic', color: '#fde047' }
  ],
  staff: [
    { id: 'diamond', name: 'Frost Diamond', source: 'starter', color: '#38bdf8' },
    { id: 'flame', name: 'Ember Torch', source: 'starter', color: '#ff5722' },
    { id: 'crescent', name: 'Moon Crescent', source: 'starter', color: '#e9d5ff' },
    { id: 'orb', name: 'Emerald Sphere', source: 'starter', color: '#4ade80' },
    { id: 'trident', name: 'Storm Trident', source: 'starter', color: '#facc15' },
    { id: 'staff_oak', name: 'Oak Crook', source: 'chest', rarity: 'common', color: '#a16207' },
    { id: 'staff_frost', name: 'Glacier Spire', source: 'chest', rarity: 'rare', color: '#67e8f9' },
    { id: 'staff_eclipse', name: 'Eclipse Scepter', source: 'chest', rarity: 'epic', color: '#f43f5e' },
    { id: 'staff_brass', name: 'Brass Rod', source: 'shop', rarity: 'common', color: '#ca8a04' },
    { id: 'staff_bamboo', name: 'Jade Cane', source: 'shop', rarity: 'common', color: '#65a30d' },
    { id: 'staff_amethyst', name: 'Violet Spire', source: 'shop', rarity: 'rare', color: '#a855f7' },
    { id: 'staff_coral', name: 'Tide Fork', source: 'shop', rarity: 'rare', color: '#fb7185' },
    { id: 'staff_starfall', name: 'Starfall Wand', source: 'shop', rarity: 'epic', color: '#facc15' },
    { id: 'staff_hydra', name: 'Drake Staff', source: 'shop', rarity: 'epic', color: '#14b8a6' }
  ],
  aura: [
    { id: 'arcane', name: 'Azure Ring', source: 'starter', color: '#38bdf8' },
    { id: 'ember', name: 'Ember Sparks', source: 'starter', color: '#ff5722' },
    { id: 'verdant', name: 'Leaf Sigil', source: 'starter', color: '#4ade80' },
    { id: 'amethyst', name: 'Void Halo', source: 'starter', color: '#c084fc' },
    { id: 'solar', name: 'Golden Flare', source: 'starter', color: '#facc15' },
    { id: 'aura_mist', name: 'Silver Mist', source: 'chest', rarity: 'common', color: '#cbd5e1' },
    { id: 'aura_storm', name: 'Storm Rings', source: 'chest', rarity: 'rare', color: '#38bdf8' },
    { id: 'aura_prism', name: 'Astral Halo', source: 'chest', rarity: 'epic', color: '#f472b6' },
    { id: 'aura_pebble', name: 'Dust Swirl', source: 'shop', rarity: 'common', color: '#a8a29e' },
    { id: 'aura_spark', name: 'Gold Motes', source: 'shop', rarity: 'common', color: '#fbbf24' },
    { id: 'aura_frost', name: 'Frost Ring', source: 'shop', rarity: 'rare', color: '#67e8f9' },
    { id: 'aura_crimson', name: 'Rune Flame', source: 'shop', rarity: 'rare', color: '#ef4444' },
    { id: 'aura_galaxy', name: 'Star Orbit', source: 'shop', rarity: 'epic', color: '#c084fc' },
    { id: 'aura_aurora', name: 'Aurora Veil', source: 'shop', rarity: 'epic', color: '#2dd4bf' }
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

function getShopItems() {
  const list = [];
  for (const slot of AVATAR_SLOTS) {
    for (const item of AVATAR_CATALOG[slot]) {
      if (item.source === 'chest' || item.source === 'shop') {
        list.push({ ...item, slot });
      }
    }
  }
  return list;
}

function getShopOnlyItems() {
  const list = [];
  for (const slot of AVATAR_SLOTS) {
    for (const item of AVATAR_CATALOG[slot]) {
      if (item.source === 'shop') {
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
      return {
        ok: false,
        error: item.source === 'shop' ? `${item.name} is sold in the shop.` : `${item.name} is found in chests.`
      };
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
  getShopItems,
  getShopOnlyItems,
  isItemOwned,
  validateAvatar,
  resolveAvatar,
  deriveBotAvatar
};
