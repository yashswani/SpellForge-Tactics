const test = require('node:test');
const assert = require('node:assert/strict');
const { RUNES, BEATS, isValidRune, pickRandomRune, resolveToss } = require('../game/toss');
const { createPlayer, createDuel, playCard, endTurn, getPlayerView } = require('../game/engine');

test('all 25 rune pairs resolve correctly', () => {
  for (const r1 of RUNES) {
    for (const r2 of RUNES) {
      const result = resolveToss(1, 2, r1, r2, 100, 100, () => 0.2);
      if (r1 === r2) {
        assert.equal(result.reason, 'random');
      } else if (BEATS[r1].includes(r2)) {
        assert.deepEqual(result, { winnerId: 1, reason: 'rune' });
      } else {
        assert.deepEqual(result, { winnerId: 2, reason: 'rune' });
      }
    }
  }
});

test('tie breaks by higher trophies then random rng', () => {
  assert.deepEqual(resolveToss(1, 2, 'FIRE', 'FIRE', 120, 90), { winnerId: 1, reason: 'trophies' });
  assert.deepEqual(resolveToss(1, 2, 'WATER', 'WATER', 40, 80), { winnerId: 2, reason: 'trophies' });
  assert.deepEqual(resolveToss(1, 2, 'AETHER', 'AETHER', 50, 50, () => 0.1), { winnerId: 1, reason: 'random' });
  assert.deepEqual(resolveToss(1, 2, 'AETHER', 'AETHER', 50, 50, () => 0.9), { winnerId: 2, reason: 'random' });
});

test('isValidRune and pickRandomRune behave as expected', () => {
  for (const r of RUNES) assert.equal(isValidRune(r), true);
  assert.equal(isValidRune('ICE'), false);
  assert.equal(isValidRune(null), false);
  assert.equal(pickRandomRune(() => 0), 'FIRE');
  assert.equal(pickRandomRune(() => 0.99), 'AETHER');
});

test('playCard and endTurn are rejected during toss phase and view hides opponent pick', () => {
  const p1 = createPlayer({ userId: 1, username: 'alice', socketId: 's1' });
  const p2 = createPlayer({ userId: 2, username: 'bob', socketId: 's2' });
  const duel = createDuel('room_toss', p1, p2);
  duel.toss.picks[2] = 'WATER';
  duel.toss.endsAt = Date.now() + 5000;

  assert.equal(duel.phase, 'toss');
  assert.deepEqual(playCard(duel, 1, 0), { ok: false });
  assert.deepEqual(endTurn(duel, 1), { ok: false });

  const view1 = getPlayerView(duel, 1);
  assert.equal(view1.phase, 'toss');
  assert.deepEqual(Object.keys(view1.toss).sort(), ['myPick', 'remainingMs']);
  assert.equal(view1.toss.myPick, null);
  assert.equal(view1.toss.remainingMs > 0, true);
  assert.equal(JSON.stringify(view1.toss).includes('WATER'), false);

  const view2 = getPlayerView(duel, 2);
  assert.equal(view2.toss.myPick, 'WATER');
});
