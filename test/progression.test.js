const test = require('node:test');
const assert = require('node:assert/strict');
const {
  WIN_TROPHIES,
  LOSS_TROPHIES,
  WIN_GOLD,
  WIN_CARD_COPIES,
  MAX_CARD_LEVEL,
  calculateTrophies,
  isUpgradableCard,
  getScaledValue,
  getUpgradeCost,
  applyCardLevel,
  pickWinCardCopies
} = require('../game/progression');
const { ALL_CARDS } = require('../game/cards');

test('exports expected progression constants', () => {
  assert.equal(WIN_TROPHIES, 30);
  assert.equal(LOSS_TROPHIES, 20);
  assert.equal(WIN_GOLD, 50);
});

test('normal result awards +30 and deducts -20', () => {
  const result = calculateTrophies(100, 100);
  assert.deepEqual(result, { winnerChange: 30, loserChange: -20 });
});

test('loser at 0 trophies loses 0 (not negative or -0)', () => {
  const result = calculateTrophies(50, 0);
  assert.deepEqual(result, { winnerChange: 30, loserChange: 0 });
  assert.equal(Object.is(result.loserChange, 0), true);
});

test('loser with fewer than 20 trophies only drops to 0', () => {
  assert.deepEqual(calculateTrophies(100, 12), { winnerChange: 30, loserChange: -12 });
  assert.deepEqual(calculateTrophies(100, 1), { winnerChange: 30, loserChange: -1 });
  assert.deepEqual(calculateTrophies(100, 19), { winnerChange: 30, loserChange: -19 });
  assert.deepEqual(calculateTrophies(100, 20), { winnerChange: 30, loserChange: -20 });
});

test('card level scaling adds 8% of base per level for upgradable effects only', () => {
  assert.equal(WIN_CARD_COPIES, 4);
  assert.equal(MAX_CARD_LEVEL, 5);
  assert.equal(getScaledValue(18, 1, 'DAMAGE'), 18);
  assert.equal(getScaledValue(18, 2, 'DAMAGE'), 19);
  assert.equal(getScaledValue(18, 3, 'DAMAGE'), 21);
  assert.equal(getScaledValue(18, 4, 'DAMAGE'), 22);
  assert.equal(getScaledValue(18, 5, 'DAMAGE'), 24);
  assert.equal(getScaledValue(42, 5, 'DAMAGE'), 55);
  assert.equal(getScaledValue(25, 2, 'HEAL'), 27);
  assert.equal(getScaledValue(20, 3, 'SHIELD'), 23);
  assert.equal(getScaledValue(14, 2, 'PIERCE'), 15);
  assert.equal(getScaledValue(12, 2, 'DRAIN'), 13);
  assert.equal(getScaledValue(10, 4, 'BURN'), 12);
  assert.equal(getScaledValue(2, 5, 'DRAW'), 2);
  assert.equal(getScaledValue(4, 5, 'MANA'), 4);
  assert.equal(isUpgradableCard({ effectType: 'DRAW' }), false);
  assert.equal(isUpgradableCard({ effectType: 'MANA' }), false);
});

test('applyCardLevel returns a new card without mutating catalog', () => {
  const fireball = ALL_CARDS.find((c) => c.id === 1);
  const leveled = applyCardLevel(fireball, 5);
  assert.equal(fireball.value, 18);
  assert.equal(fireball.level, undefined);
  assert.equal(leveled.value, 24);
  assert.equal(leveled.baseValue, 18);
  assert.equal(leveled.level, 5);

  const drawCard = ALL_CARDS.find((c) => c.effectType === 'DRAW');
  const drawLeveled = applyCardLevel(drawCard, 5);
  assert.equal(drawLeveled.level, 1);
  assert.equal(drawLeveled.value, drawCard.value);
});

test('upgrade costs match level 2/3/4/5 table', () => {
  assert.deepEqual(getUpgradeCost(1), { copies: 2, gold: 50 });
  assert.deepEqual(getUpgradeCost(2), { copies: 4, gold: 150 });
  assert.deepEqual(getUpgradeCost(3), { copies: 10, gold: 400 });
  assert.deepEqual(getUpgradeCost(4), { copies: 20, gold: 1000 });
  assert.equal(getUpgradeCost(5), null);
});

test('pickWinCardCopies splits 4 copies across 2 distinct upgradable unlocked cards', () => {
  const picks = pickWinCardCopies(ALL_CARDS, () => 0.3);
  assert.equal(picks.length, 2);
  assert.notEqual(picks[0].cardId, picks[1].cardId);
  assert.equal(picks[0].copies + picks[1].copies, 4);
  assert.equal(picks[0].copies, 2);
  assert.equal(picks[1].copies, 2);
  for (const p of picks) {
    const card = ALL_CARDS.find((c) => c.id === p.cardId);
    assert.equal(isUpgradableCard(card), true);
  }
});
