const test = require('node:test');
const assert = require('node:assert/strict');
const { getWinRate, getRankTitle } = require('../game/ranking');

test('getWinRate returns 0 for no matches and rounds percentages', () => {
  assert.equal(getWinRate(0, 0), 0);
  assert.equal(getWinRate(5, 0), 100);
  assert.equal(getWinRate(0, 4), 0);
  assert.equal(getWinRate(1, 2), 33);
  assert.equal(getWinRate(2, 1), 67);
  assert.equal(getWinRate(3, 1), 75);
});

test('getRankTitle maps trophy ranges to rank titles', () => {
  assert.equal(getRankTitle(-10), 'Apprentice');
  assert.equal(getRankTitle(0), 'Apprentice');
  assert.equal(getRankTitle(199), 'Apprentice');
  assert.equal(getRankTitle(200), 'Adept');
  assert.equal(getRankTitle(399), 'Adept');
  assert.equal(getRankTitle(400), 'Spellbinder');
  assert.equal(getRankTitle(699), 'Spellbinder');
  assert.equal(getRankTitle(700), 'Battlemage');
  assert.equal(getRankTitle(999), 'Battlemage');
  assert.equal(getRankTitle(1000), 'Archmage');
  assert.equal(getRankTitle(1199), 'Archmage');
  assert.equal(getRankTitle(1200), 'Grand Arcane');
  assert.equal(getRankTitle(1500), 'Grand Arcane');
});
