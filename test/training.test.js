const test = require('node:test');
const assert = require('node:assert/strict');
const { playCard, endTurn, getPlayerView } = require('../game/engine');
const {
  TRAINING_COMPLETION_GOLD,
  DUMMY_USER_ID,
  DUMMY_NAME,
  MIN_PLAYER_HP_FLOOR,
  createTrainingDuel,
  chooseTrainingDummyCard,
  computeTrainingCompletion
} = require('../game/training');

function simulateLessonWin(lessonNumber) {
  const duel = createTrainingDuel(`train_${lessonNumber}`, { userId: 7, username: 'Newbie' }, lessonNumber);
  assert.equal(duel.phase, 'play');
  assert.equal(duel.turnOwner, 7);
  assert.equal(duel.players[DUMMY_USER_ID].username, DUMMY_NAME);

  const view = getPlayerView(duel, 7);
  assert.equal(view.phase, 'play');
  assert.equal(duel.isTraining, true);
  assert.equal(duel.trainingLesson, lessonNumber);

  let actions = 0;
  while (actions < 100) {
    actions += 1;
    const owner = duel.turnOwner;
    if (owner === 7) {
      const me = duel.players[7];
      const attackIdx = me.hand.findIndex((c) =>
        c.manaCost <= me.mana &&
        (c.effectType === 'PIERCE' || c.effectType === 'DAMAGE' || c.effectType === 'BURN')
      );
      const anyIdx = attackIdx !== -1 ? attackIdx : me.hand.findIndex((c) => c.manaCost <= me.mana);
      if (anyIdx !== -1) {
        const res = playCard(duel, 7, anyIdx);
        assert.equal(res.ok, true);
        if (res.winnerId !== null) return res.winnerId;
      } else {
        const res = endTurn(duel, 7);
        assert.equal(res.ok, true);
        if (res.winnerId !== null) return res.winnerId;
      }
    } else {
      const idx = chooseTrainingDummyCard(duel, DUMMY_USER_ID);
      if (idx !== null) {
        const res = playCard(duel, DUMMY_USER_ID, idx);
        assert.equal(res.ok, true);
        if (res.winnerId !== null) return res.winnerId;
      } else {
        const res = endTurn(duel, DUMMY_USER_ID);
        assert.equal(res.ok, true);
        if (res.winnerId !== null) return res.winnerId;
      }
    }
  }
  return null;
}

test('all three training lessons start in play phase and are winnable by the player', () => {
  for (const lesson of [1, 2, 3]) {
    const winnerId = simulateLessonWin(lesson);
    assert.equal(winnerId, 7, `Expected player to win training lesson ${lesson}`);
  }
});

test('training dummy refuses moves that drop player below HP floor', () => {
  const duel = createTrainingDuel('train_floor', { userId: 7, username: 'Newbie' }, 1);
  duel.turnOwner = DUMMY_USER_ID;
  duel.players[DUMMY_USER_ID].mana = 10;
  duel.players[7].hp = MIN_PLAYER_HP_FLOOR + 2;
  duel.players[7].shield = 0;

  assert.equal(chooseTrainingDummyCard(duel, DUMMY_USER_ID), null);
});

test('computeTrainingCompletion grants 100 gold exactly once on lesson 3 and none on skip/replay', () => {
  assert.deepEqual(computeTrainingCompletion(0, 1), { nextStep: 1, goldAwarded: 0 });
  assert.deepEqual(computeTrainingCompletion(1, 2), { nextStep: 2, goldAwarded: 0 });
  assert.deepEqual(computeTrainingCompletion(2, 3), { nextStep: 3, goldAwarded: TRAINING_COMPLETION_GOLD });
  assert.deepEqual(computeTrainingCompletion(3, 3), { nextStep: 3, goldAwarded: 0 });
  assert.deepEqual(computeTrainingCompletion(0, 3), { nextStep: 0, goldAwarded: 0 });
  assert.deepEqual(computeTrainingCompletion(0, 1, { skipped: true }), { nextStep: 3, goldAwarded: 0 });
});
