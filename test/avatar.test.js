const test = require('node:test');
const assert = require('node:assert/strict');
const {
  AVATAR_SLOTS,
  AVATAR_CATALOG,
  DEFAULT_AVATAR,
  validateAvatar,
  resolveAvatar,
  deriveBotAvatar
} = require('../game/avatar');

test('avatar catalog has 4 slots with at least 5 unique starter items each', () => {
  assert.deepEqual(AVATAR_SLOTS, ['robe', 'hat', 'staff', 'aura']);
  for (const slot of AVATAR_SLOTS) {
    const items = AVATAR_CATALOG[slot];
    assert.ok(items.length >= 5, `${slot} must have >= 5 options`);
    const ids = new Set();
    for (const item of items) {
      assert.equal(typeof item.id, 'string');
      assert.equal(item.source, 'starter');
      assert.equal(ids.has(item.id), false);
      ids.add(item.id);
    }
    assert.ok(ids.has(DEFAULT_AVATAR[slot]));
  }
});

test('validateAvatar and resolveAvatar handle valid and invalid choices', () => {
  assert.deepEqual(validateAvatar(DEFAULT_AVATAR), { ok: true, avatar: DEFAULT_AVATAR });
  assert.equal(validateAvatar({ robe: 'bogus', hat: 'classic', staff: 'diamond', aura: 'arcane' }).ok, false);
  assert.equal(validateAvatar(null).ok, false);
  assert.deepEqual(resolveAvatar(null), DEFAULT_AVATAR);
  assert.deepEqual(
    resolveAvatar({ robe: 'crimson', hat: 'bad', staff: 'flame', aura: 123 }),
    { robe: 'crimson', hat: 'classic', staff: 'flame', aura: 'arcane' }
  );
});

test('deriveBotAvatar is deterministic and produces valid avatar objects', () => {
  const a1 = deriveBotAvatar(42);
  const a2 = deriveBotAvatar(42);
  assert.deepEqual(a1, a2);
  assert.equal(validateAvatar(a1).ok, true);
  assert.equal(Object.keys(a1).length, 4);
});
