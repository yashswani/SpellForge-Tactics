const test = require('node:test');
const assert = require('node:assert/strict');
const { ALL_CARDS } = require('../game/cards');
const { isUpgradableCard } = require('../game/progression');
const { ARENAS, getArenaForTrophies, getArenaProgress, getMatchArena } = require('../game/arenas');
const { getChestItems } = require('../game/avatar');
const {
  CHEST_TYPES,
  rollChestType,
  findFreeSlot,
  getChestRemainingSeconds,
  isChestReady,
  getUnlockAt,
  rollChestItem,
  rollChestRewards
} = require('../game/chests');

test('arena boundaries map trophies to the 5 arenas and compute progress', () => {
  assert.equal(ARENAS.length, 5);
  assert.equal(getArenaForTrophies(0).name, 'Ember Hollow');
  assert.equal(getArenaForTrophies(199).name, 'Ember Hollow');
  assert.equal(getArenaForTrophies(200).name, 'Tidal Citadel');
  assert.equal(getArenaForTrophies(499).name, 'Tidal Citadel');
  assert.equal(getArenaForTrophies(500).name, 'Emerald Ruins');
  assert.equal(getArenaForTrophies(799).name, 'Emerald Ruins');
  assert.equal(getArenaForTrophies(800).name, 'Crimson Forge');
  assert.equal(getArenaForTrophies(1099).name, 'Crimson Forge');
  assert.equal(getArenaForTrophies(1100).name, 'Astral Sanctum');
  assert.equal(getArenaForTrophies(1500).name, 'Astral Sanctum');

  const p1 = getArenaProgress(100);
  assert.equal(p1.current.name, 'Ember Hollow');
  assert.equal(p1.next.name, 'Tidal Citadel');
  assert.equal(p1.pct, 50);

  const maxP = getArenaProgress(1200);
  assert.equal(maxP.next, null);
  assert.equal(maxP.pct, 100);

  assert.equal(getMatchArena(150, 820).name, 'Crimson Forge');
  assert.equal(getMatchArena(820, 150).name, 'Crimson Forge');
});

test('chest drop odds follow 60 / 25 / 12 / 3 with injected rng', () => {
  assert.equal(rollChestType(() => 0), 'WOODEN');
  assert.equal(rollChestType(() => 0.599), 'WOODEN');
  assert.equal(rollChestType(() => 0.6), 'SILVER');
  assert.equal(rollChestType(() => 0.849), 'SILVER');
  assert.equal(rollChestType(() => 0.85), 'GOLDEN');
  assert.equal(rollChestType(() => 0.969), 'GOLDEN');
  assert.equal(rollChestType(() => 0.97), 'MAGIC');
  assert.equal(rollChestType(() => 0.999), 'MAGIC');
});

test('chest slots, unlock durations, and readiness timing behave accurately', () => {
  assert.equal(CHEST_TYPES.WOODEN.unlockSeconds, 900);
  assert.equal(CHEST_TYPES.SILVER.unlockSeconds, 3600);
  assert.equal(CHEST_TYPES.GOLDEN.unlockSeconds, 10800);
  assert.equal(CHEST_TYPES.MAGIC.unlockSeconds, 28800);

  assert.equal(findFreeSlot([]), 0);
  assert.equal(findFreeSlot([0, 2]), 1);
  assert.equal(findFreeSlot([0, 1, 2, 3]), null);

  const now = 1000000;
  const unlockAt = getUnlockAt('WOODEN', now);
  assert.equal(unlockAt.getTime(), now + 900 * 1000);
  assert.equal(getChestRemainingSeconds(unlockAt, now), 900);
  assert.equal(isChestReady({ unlock_at: unlockAt }, now + 899999), false);
  assert.equal(isChestReady({ unlock_at: unlockAt }, now + 900000), true);
  assert.equal(isChestReady({ unlock_at: null }, now + 900000), false);
});

test('chest rewards scale by rarity and only grant upgradable card copies', () => {
  const wooden = rollChestRewards('WOODEN', ALL_CARDS, () => 0.1);
  const magic = rollChestRewards('MAGIC', ALL_CARDS, () => 0.1);
  assert.ok(magic.gold > wooden.gold);
  const wCopies = wooden.cardCopies.reduce((s, c) => s + c.copies, 0);
  const mCopies = magic.cardCopies.reduce((s, c) => s + c.copies, 0);
  assert.equal(wCopies, 3);
  assert.equal(mCopies, 24);
  for (const entry of [...wooden.cardCopies, ...magic.cardCopies]) {
    const card = ALL_CARDS.find((c) => c.id === entry.cardId);
    assert.equal(isUpgradableCard(card), true);
  }

  const eligible = ALL_CARDS.filter((c) => c.id === 12 || c.id === 13);
  assert.equal(CHEST_TYPES.WOODEN.newCardChance, 0.25);
  assert.equal(CHEST_TYPES.SILVER.newCardChance, 0.5);
  assert.equal(CHEST_TYPES.GOLDEN.newCardChance, 1);
  assert.equal(CHEST_TYPES.MAGIC.newCardChance, 1);

  const woodDrop = rollChestRewards('WOODEN', ALL_CARDS, () => 0.1, eligible);
  assert.ok(woodDrop.newCard && (woodDrop.newCard.cardId === 12 || woodDrop.newCard.cardId === 13));
  const woodMiss = rollChestRewards('WOODEN', ALL_CARDS, () => 0.3, eligible);
  assert.equal(woodMiss.newCard, null);
  const goldDrop = rollChestRewards('GOLDEN', ALL_CARDS, () => 0.99, eligible);
  assert.ok(goldDrop.newCard !== null);
  const emptyPool = rollChestRewards('MAGIC', ALL_CARDS, () => 0.0, []);
  assert.equal(emptyPool.newCard, null);
});

test('chest avatar item drops obey chance, rarity, and no-duplicate rules', () => {
  const items = getChestItems();
  assert.equal(CHEST_TYPES.WOODEN.itemChance, 0.15);
  assert.equal(CHEST_TYPES.SILVER.itemChance, 0.3);
  assert.equal(CHEST_TYPES.GOLDEN.itemChance, 0.6);
  assert.equal(CHEST_TYPES.MAGIC.itemChance, 1);

  assert.equal(rollChestItem('WOODEN', items, [], () => 0.16), null);
  const wHit = rollChestItem('WOODEN', items, [], () => 0.1);
  assert.ok(wHit && wHit.rarity === 'common');

  const sHit = rollChestItem('SILVER', items, [], () => 0.2);
  assert.ok(sHit && (sHit.rarity === 'common' || sHit.rarity === 'rare'));

  const gHit = rollChestItem('GOLDEN', items, [], () => 0.5);
  assert.ok(gHit && (gHit.rarity === 'rare' || gHit.rarity === 'epic'));

  const mHit = rollChestItem('MAGIC', items, [], () => 0.99);
  assert.ok(mHit && mHit.rarity === 'epic');

  const allEpics = items.filter((i) => i.rarity === 'epic').map((i) => i.id);
  assert.equal(rollChestItem('MAGIC', items, allEpics, () => 0), null);
  assert.equal(rollChestItem('MAGIC', items, items.map((i) => i.id), () => 0), null);
});
