const test = require('node:test');
const assert = require('node:assert/strict');
const {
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
} = require('../game/avatar');

test('avatar catalog has 5 starter + 3 chest + 6 shop items per slot with unique ids', () => {
  assert.deepEqual(AVATAR_SLOTS, ['robe', 'hat', 'staff', 'aura']);
  const globalIds = new Set();
  for (const slot of AVATAR_SLOTS) {
    const items = AVATAR_CATALOG[slot];
    const starters = items.filter((i) => i.source === 'starter');
    const chest = items.filter((i) => i.source === 'chest');
    const shop = items.filter((i) => i.source === 'shop');
    assert.equal(starters.length, 5);
    assert.equal(chest.length, 3);
    assert.equal(shop.length, 6);
    assert.deepEqual(chest.map((i) => i.rarity).sort(), ['common', 'epic', 'rare']);
    assert.deepEqual(shop.map((i) => i.rarity).sort(), ['common', 'common', 'epic', 'epic', 'rare', 'rare']);
    for (const item of items) {
      assert.equal(globalIds.has(item.id), false, `Duplicate item id ${item.id}`);
      globalIds.add(item.id);
    }
    assert.ok(starters.some((i) => i.id === DEFAULT_AVATAR[slot]));
  }
  assert.equal(getChestItems().length, 12);
  assert.ok(getChestItems().every((i) => i.source === 'chest'));
  assert.equal(getShopOnlyItems().length, 24);
  assert.equal(getShopItems().length, 36);
});

test('validateAvatar and isItemOwned enforce ownership for chest and shop items', () => {
  assert.deepEqual(validateAvatar(DEFAULT_AVATAR), { ok: true, avatar: DEFAULT_AVATAR });
  assert.equal(validateAvatar({ ...DEFAULT_AVATAR, robe: 'robe_astral' }, []).ok, false);
  assert.equal(validateAvatar({ ...DEFAULT_AVATAR, robe: 'robe_astral' }, ['robe_astral']).ok, true);
  const shopDenied = validateAvatar({ ...DEFAULT_AVATAR, robe: 'robe_nebula' }, []);
  assert.equal(shopDenied.ok, false);
  assert.match(shopDenied.error, /shop/i);
  assert.equal(validateAvatar({ ...DEFAULT_AVATAR, robe: 'robe_nebula' }, ['robe_nebula']).ok, true);
  assert.equal(isItemOwned('hat', 'classic', []), true);
  assert.equal(isItemOwned('hat', 'hat_phoenix', []), false);
  assert.equal(isItemOwned('hat', 'hat_phoenix', ['hat_phoenix']), true);
  assert.equal(isItemOwned('hat', 'hat_seraph', []), false);
  assert.equal(isItemOwned('hat', 'hat_seraph', ['hat_seraph']), true);
});

test('resolveAvatar keeps valid chest items and falls back for unknown or wrong-slot ids', () => {
  assert.deepEqual(
    resolveAvatar({ robe: 'robe_astral', hat: 'hat_phoenix', staff: 'staff_frost', aura: 'aura_prism' }),
    { robe: 'robe_astral', hat: 'hat_phoenix', staff: 'staff_frost', aura: 'aura_prism' }
  );
  assert.deepEqual(
    resolveAvatar({ robe: 'hat_phoenix', hat: 'unknown', staff: 'flame', aura: 123 }),
    { robe: 'cobalt', hat: 'classic', staff: 'flame', aura: 'arcane' }
  );
});

test('deriveBotAvatar is deterministic and uses valid starter items', () => {
  const a1 = deriveBotAvatar(42);
  const a2 = deriveBotAvatar(42);
  assert.deepEqual(a1, a2);
  assert.equal(validateAvatar(a1, []).ok, true);
});
