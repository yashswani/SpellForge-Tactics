const test = require('node:test');
const assert = require('node:assert/strict');
const {
  getTrophyWindow,
  canMatchHumans,
  findHumanPair,
  isEligibleForBotFallback,
  pickClosestBot,
  getBotTurnDelayMs
} = require('../game/matchmaking');

test('trophy window starts at 100 and widens by 100 every 3 seconds', () => {
  assert.equal(getTrophyWindow(0), 100);
  assert.equal(getTrophyWindow(2999), 100);
  assert.equal(getTrophyWindow(3000), 200);
  assert.equal(getTrophyWindow(6000), 300);
  assert.equal(getTrophyWindow(9000), 400);
});

test('humans match only within widened trophy window and never with themselves', () => {
  const now = 20000;
  const a = { userId: 1, socketId: 's1', trophies: 100, joinedAt: now };
  const b = { userId: 2, socketId: 's2', trophies: 250, joinedAt: now };
  assert.equal(canMatchHumans(a, b, now), false);
  assert.equal(canMatchHumans({ ...a, joinedAt: now - 3000 }, b, now), true);
  assert.equal(canMatchHumans(a, { ...a, socketId: 's9' }, now), false);
  assert.equal(findHumanPair([a, b], now), null);
  assert.deepEqual(findHumanPair([{ ...a, joinedAt: now - 3000 }, b], now).map((p) => p.userId), [1, 2]);
});

test('bot fallback triggers after 10 seconds and picks a free bot close in trophies', () => {
  const now = 50000;
  assert.equal(isEligibleForBotFallback({ joinedAt: now - 9999 }, now), false);
  assert.equal(isEligibleForBotFallback({ joinedAt: now - 10000 }, now), true);

  const bots = [
    { id: 10, trophies: 200 },
    { id: 11, trophies: 220 },
    { id: 12, trophies: 800 }
  ];
  const chosen = pickClosestBot(210, bots, new Set([10]), () => 0);
  assert.equal(chosen.id, 11);
  assert.equal(pickClosestBot(210, bots, new Set([10, 11, 12]), () => 0), null);
});

test('bot turn delay is 900ms for practice and 900-2500ms for ranked bots', () => {
  assert.equal(getBotTurnDelayMs(false, () => 0.9), 900);
  assert.equal(getBotTurnDelayMs(true, () => 0), 900);
  assert.equal(getBotTurnDelayMs(true, () => 1), 2500);
  const mid = getBotTurnDelayMs(true, () => 0.5);
  assert.ok(mid >= 900 && mid <= 2500);
});
