const AVATAR_SLOTS = ['robe', 'hat', 'staff', 'aura'];

const AVATAR_CATALOG = {
  robe: [
    { id: 'cobalt', name: 'Cobalt Cloak', source: 'starter', color: '#2563eb' },
    { id: 'crimson', name: 'Crimson Mantle', source: 'starter', color: '#dc2626' },
    { id: 'emerald', name: 'Emerald Vestment', source: 'starter', color: '#16a34a' },
    { id: 'violet', name: 'Violet Shroud', source: 'starter', color: '#7c3aed' },
    { id: 'obsidian', name: 'Obsidian Coat', source: 'starter', color: '#334155' }
  ],
  hat: [
    { id: 'classic', name: 'Arcane Point', source: 'starter', color: '#1e40af' },
    { id: 'crown', name: 'Starlight Crown', source: 'starter', color: '#facc15' },
    { id: 'hood', name: 'Shadow Hood', source: 'starter', color: '#312e81' },
    { id: 'witch', name: 'Brimmed Hat', source: 'starter', color: '#6b21a8' },
    { id: 'horned', name: 'Horned Helm', source: 'starter', color: '#991b1b' }
  ],
  staff: [
    { id: 'diamond', name: 'Frost Diamond', source: 'starter', color: '#38bdf8' },
    { id: 'flame', name: 'Ember Torch', source: 'starter', color: '#ff5722' },
    { id: 'crescent', name: 'Moon Crescent', source: 'starter', color: '#e9d5ff' },
    { id: 'orb', name: 'Emerald Sphere', source: 'starter', color: '#4ade80' },
    { id: 'trident', name: 'Storm Trident', source: 'starter', color: '#facc15' }
  ],
  aura: [
    { id: 'arcane', name: 'Azure Ring', source: 'starter', color: '#38bdf8' },
    { id: 'ember', name: 'Ember Sparks', source: 'starter', color: '#ff5722' },
    { id: 'verdant', name: 'Leaf Sigil', source: 'starter', color: '#4ade80' },
    { id: 'amethyst', name: 'Void Halo', source: 'starter', color: '#c084fc' },
    { id: 'solar', name: 'Golden Flare', source: 'starter', color: '#facc15' }
  ]
};

const DEFAULT_AVATAR = {
  robe: 'cobalt',
  hat: 'classic',
  staff: 'diamond',
  aura: 'arcane'
};

const VALID_IDS = {};
for (const slot of AVATAR_SLOTS) {
  VALID_IDS[slot] = new Set(AVATAR_CATALOG[slot].map((item) => item.id));
}

function validateAvatar(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Avatar choices must be an object.' };
  }
  const avatar = {};
  for (const slot of AVATAR_SLOTS) {
    const val = raw[slot];
    if (typeof val !== 'string' || !VALID_IDS[slot].has(val)) {
      return { ok: false, error: `Invalid ${slot} option.` };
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
    result[slot] = typeof val === 'string' && VALID_IDS[slot].has(val)
      ? val
      : DEFAULT_AVATAR[slot];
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
    const items = AVATAR_CATALOG[slot];
    avatar[slot] = items[h % items.length].id;
    h = (Math.imul(h ^ (h >>> 13), 1597334677) >>> 0);
  }
  return avatar;
}

module.exports = {
  AVATAR_SLOTS,
  AVATAR_CATALOG,
  DEFAULT_AVATAR,
  validateAvatar,
  resolveAvatar,
  deriveBotAvatar
};
