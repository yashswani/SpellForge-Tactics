const { ALL_CARDS } = require('./cards');
const { createDuel } = require('./engine');

const TRAINING_COMPLETION_GOLD = 100;
const TOTAL_TRAINING_LESSONS = 3;
const DUMMY_NAME = 'Training Dummy';
const DUMMY_USER_ID = 'training:dummy';
const DUMMY_AVATAR = { robe: 'obsidian', hat: 'hood', staff: 'orb', aura: 'arcane' };
const MIN_PLAYER_HP_FLOOR = 20;

const CARD_BY_ID = new Map(ALL_CARDS.map((c) => [c.id, c]));

function cloneCardById(id) {
  const card = CARD_BY_ID.get(id);
  if (!card) {
    throw new Error(`Unknown training card id: ${id}`);
  }
  return { ...card };
}

const DUMMY_CARDS = {
  jab: { id: 9001, name: 'Straw Jab', element: 'EARTH', manaCost: 1, effectType: 'DAMAGE', value: 4, unlockTrophies: 0 },
  puff: { id: 9002, name: 'Dust Puff', element: 'AIR', manaCost: 2, effectType: 'DAMAGE', value: 6, unlockTrophies: 0 },
  patch: { id: 9003, name: 'Straw Patch', element: 'EARTH', manaCost: 2, effectType: 'SHIELD', value: 6, unlockTrophies: 0 }
};

function dummyCard(key) {
  return { ...DUMMY_CARDS[key] };
}

const TRAINING_LESSONS = {
  1: {
    id: 1,
    title: 'Mana & Casting',
    playerHp: 100,
    playerMaxHp: 100,
    playerMana: 2,
    playerMaxMana: 2,
    playerShield: 0,
    playerHand: [7, 1, 7],
    playerDraw: [1, 7, 1, 7, 1, 7],
    dummyHp: 36,
    dummyMaxHp: 36,
    dummyShield: 0,
    dummyHand: ['jab', 'puff', 'jab'],
    dummyDraw: ['jab', 'puff', 'jab', 'puff', 'jab']
  },
  2: {
    id: 2,
    title: 'Shields & Healing',
    playerHp: 65,
    playerMaxHp: 100,
    playerMana: 3,
    playerMaxMana: 3,
    playerShield: 0,
    playerHand: [5, 3, 1],
    playerDraw: [6, 7, 1, 4, 3, 1],
    dummyHp: 46,
    dummyMaxHp: 46,
    dummyShield: 0,
    dummyHand: ['puff', 'jab', 'puff'],
    dummyDraw: ['jab', 'puff', 'jab', 'puff', 'jab']
  },
  3: {
    id: 3,
    title: 'Burn, Pierce & Draw',
    playerHp: 90,
    playerMaxHp: 100,
    playerMana: 3,
    playerMaxMana: 3,
    playerShield: 0,
    playerHand: [9, 14, 12],
    playerDraw: [20, 17, 1, 7, 4, 33],
    dummyHp: 48,
    dummyMaxHp: 48,
    dummyShield: 20,
    dummyHand: ['jab', 'patch', 'jab'],
    dummyDraw: ['jab', 'patch', 'puff', 'jab', 'jab']
  }
};

function clampLesson(rawLesson) {
  const num = Number(rawLesson);
  if (!Number.isInteger(num) || num < 1 || num > TOTAL_TRAINING_LESSONS) {
    return 1;
  }
  return num;
}

function getTrainingLesson(lessonNumber) {
  return TRAINING_LESSONS[clampLesson(lessonNumber)];
}

function createScriptedPlayer({
  userId,
  username,
  socketId = null,
  avatar = null,
  hp,
  maxHp,
  mana,
  maxMana,
  shield = 0,
  hand,
  drawOrder
}) {
  return {
    userId,
    username,
    socketId,
    avatar: avatar ? { robe: avatar.robe, hat: avatar.hat, staff: avatar.staff, aura: avatar.aura } : null,
    hp,
    maxHp,
    shield,
    mana,
    maxMana,
    manaCardPlayedThisTurn: false,
    burn: null,
    hand: hand.slice(),
    deck: drawOrder.slice().reverse(),
    discardPile: []
  };
}

function createTrainingDuel(roomId, humanInfo, lessonNumber = 1) {
  const lesson = getTrainingLesson(lessonNumber);

  const humanPlayer = createScriptedPlayer({
    userId: humanInfo.userId,
    username: humanInfo.username,
    socketId: humanInfo.socketId || null,
    avatar: humanInfo.avatar || null,
    hp: lesson.playerHp,
    maxHp: lesson.playerMaxHp,
    mana: lesson.playerMana,
    maxMana: lesson.playerMaxMana,
    shield: lesson.playerShield,
    hand: lesson.playerHand.map(cloneCardById),
    drawOrder: lesson.playerDraw.map(cloneCardById)
  });

  const dummyPlayer = createScriptedPlayer({
    userId: DUMMY_USER_ID,
    username: DUMMY_NAME,
    socketId: null,
    avatar: DUMMY_AVATAR,
    hp: lesson.dummyHp,
    maxHp: lesson.dummyMaxHp,
    mana: 1,
    maxMana: 1,
    shield: lesson.dummyShield,
    hand: lesson.dummyHand.map(dummyCard),
    drawOrder: lesson.dummyDraw.map(dummyCard)
  });

  const duel = createDuel(roomId, humanPlayer, dummyPlayer);
  duel.phase = 'play';
  duel.turnOwner = humanPlayer.userId;
  duel.isTraining = true;
  duel.trainingLesson = lesson.id;
  duel.toss.endsAt = null;
  return duel;
}

function chooseTrainingDummyCard(duel, botId) {
  if (!duel || duel.phase !== 'play' || duel.turnOwner !== botId) return null;
  const dummy = duel.players[botId];
  const opponentId = duel.playerIds.find((id) => id !== botId);
  const opponent = duel.players[opponentId];
  if (!dummy || !opponent || !Array.isArray(dummy.hand)) return null;

  let bestIndex = null;
  let bestScore = Infinity;

  for (let i = 0; i < dummy.hand.length; i++) {
    const card = dummy.hand[i];
    if (!card || card.manaCost > dummy.mana) continue;

    if (card.effectType === 'HEAL' && dummy.hp >= dummy.maxHp) continue;
    if (card.effectType === 'DAMAGE' || card.effectType === 'PIERCE' || card.effectType === 'DRAIN') {
      const effectiveShield = card.effectType === 'PIERCE' ? 0 : opponent.shield;
      const hpLoss = Math.max(0, card.value - effectiveShield);
      if (opponent.hp - hpLoss < MIN_PLAYER_HP_FLOOR) {
        continue;
      }
    }

    const score = Number(card.value) || 0;
    if (score < bestScore) {
      bestScore = score;
      bestIndex = i;
    }
  }

  return bestIndex;
}

function computeTrainingCompletion(currentStep, completedLesson, { skipped = false } = {}) {
  const safeCurrent = Math.max(0, Math.min(TOTAL_TRAINING_LESSONS, Number(currentStep) || 0));
  if (skipped) {
    return {
      nextStep: TOTAL_TRAINING_LESSONS,
      goldAwarded: 0
    };
  }

  const lesson = clampLesson(completedLesson);
  if (safeCurrent >= TOTAL_TRAINING_LESSONS) {
    return { nextStep: TOTAL_TRAINING_LESSONS, goldAwarded: 0 };
  }

  if (lesson === safeCurrent + 1) {
    const goldAwarded = lesson === TOTAL_TRAINING_LESSONS ? TRAINING_COMPLETION_GOLD : 0;
    return { nextStep: lesson, goldAwarded };
  }

  return { nextStep: safeCurrent, goldAwarded: 0 };
}

module.exports = {
  TRAINING_COMPLETION_GOLD,
  TOTAL_TRAINING_LESSONS,
  DUMMY_NAME,
  DUMMY_USER_ID,
  DUMMY_AVATAR,
  MIN_PLAYER_HP_FLOOR,
  TRAINING_LESSONS,
  clampLesson,
  getTrainingLesson,
  createTrainingDuel,
  chooseTrainingDummyCard,
  computeTrainingCompletion
};
