const test = require('node:test');
const assert = require('node:assert/strict');
const {
  TURN_DURATION_MS,
  TURN_WARNING_MS,
  MAX_CONSECUTIVE_TIMEOUTS,
  getRemainingMs,
  isWarningPhase,
  isStaleTimer,
  recordTimeout,
  resetTimeout
} = require('../game/turnTimer');

test('turn timer constants and remaining time math', () => {
  assert.equal(TURN_DURATION_MS, 30000);
  assert.equal(TURN_WARNING_MS, 10000);
  assert.equal(MAX_CONSECUTIVE_TIMEOUTS, 3);

  assert.equal(getRemainingMs(10000, 4000), 6000);
  assert.equal(getRemainingMs(10000, 12000), 0);
  assert.equal(getRemainingMs(null, 4000), 0);

  assert.equal(isWarningPhase(10001), false);
  assert.equal(isWarningPhase(10000), true);
  assert.equal(isWarningPhase(1), true);
  assert.equal(isWarningPhase(0), false);
});

test('stale timer guard rejects wrong phase, turn number, or owner', () => {
  const duel = { phase: 'play', turnNumber: 5, turnOwner: 1 };
  assert.equal(isStaleTimer(duel, 5, 1), false);
  assert.equal(isStaleTimer(duel, 4, 1), true);
  assert.equal(isStaleTimer(duel, 5, 2), true);
  assert.equal(isStaleTimer({ ...duel, phase: 'toss' }, 5, 1), true);
  assert.equal(isStaleTimer(null, 5, 1), true);
});

test('three consecutive timeouts forfeit and manual reset clears streak', () => {
  const streaks = new Map();
  assert.deepEqual(recordTimeout(streaks, 'r1:1'), { count: 1, forfeited: false });
  assert.deepEqual(recordTimeout(streaks, 'r1:1'), { count: 2, forfeited: false });
  resetTimeout(streaks, 'r1:1');
  assert.deepEqual(recordTimeout(streaks, 'r1:1'), { count: 1, forfeited: false });
  assert.deepEqual(recordTimeout(streaks, 'r1:1'), { count: 2, forfeited: false });
  assert.deepEqual(recordTimeout(streaks, 'r1:1'), { count: 3, forfeited: true });
});
