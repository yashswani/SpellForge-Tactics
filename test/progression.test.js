const test = require('node:test');
const assert = require('node:assert/strict');
const {
  WIN_TROPHIES,
  LOSS_TROPHIES,
  WIN_GOLD,
  calculateTrophies
} = require('../game/progression');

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
