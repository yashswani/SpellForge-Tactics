const pool = require('../config/db');
const { DEFAULT_DECK, getOwnedCards } = require('../game/cards');
const { resolveDeck, pickBotDeck, getAverageLevel } = require('../game/deck');
const { BOTS, chooseCard } = require('../game/bots');
const {
  DUMMY_USER_ID,
  clampLesson,
  createTrainingDuel,
  chooseTrainingDummyCard,
  computeTrainingCompletion
} = require('../game/training');
const { WIN_GOLD, calculateTrophies, pickWinCardCopies } = require('../game/progression');
const { getArenaForTrophies, getMatchArena } = require('../game/arenas');
const { CHEST_TYPES, findFreeSlot, rollChestType } = require('../game/chests');
const { resolveAvatar, deriveBotAvatar } = require('../game/avatar');
const { SOCKET_EVENT_LIMIT, createRateLimiter } = require('../middleware/rateLimit');
const {
  MAX_SPECTATORS_PER_MATCH,
  WATCH_LIST_ROOM,
  getSpectateRoom,
  isValidRoomId,
  isSpectatableDuel,
  canJoinSpectator,
  buildSpectatorCard,
  buildSpectatorView,
  buildSpectatorList,
  buildSpectatorEndPayload
} = require('../game/spectate');

const socketEventLimiter = createRateLimiter(SOCKET_EVENT_LIMIT);
const {
  TURN_DURATION_MS,
  getRemainingMs,
  isStaleTimer,
  recordTimeout,
  resetTimeout
} = require('../game/turnTimer');
const {
  findHumanPair,
  isEligibleForBotFallback,
  pickClosestBot,
  getBotTurnDelayMs
} = require('../game/matchmaking');
const {
  TOSS_DURATION_MS,
  TOSS_REVEAL_MS,
  isValidRune,
  pickRandomRune,
  resolveToss
} = require('../game/toss');
const {
  shuffleDeck,
  getPlayerView,
  createPlayer,
  createDuel,
  playCard,
  endTurn
} = require('../game/engine');

const MATCHMAKING_TICK_MS = 500;

let queue = [];
const activeDuels = Object.create(null);
const disconnectTimers = new Map();
const botTimers = new Map();
const tossTimers = new Map();
const turnTimers = new Map();
const timeoutStreaks = new Map();
const botPlayersByRoom = new Map();
const busyBotIds = new Set();
const pendingUsers = new Set();
const spectatorsByRoom = new Map();
let matchmakingTimer = null;
let matchmakingBusy = false;

function getViewerCount(roomId) {
  const set = spectatorsByRoom.get(roomId);
  return set ? set.size : 0;
}

function listSpectatableDuels() {
  return buildSpectatorList(activeDuels, getViewerCount);
}

function emitSpectateList(io) {
  io.to(WATCH_LIST_ROOM).emit('SPECTATE_LIST', listSpectatableDuels());
}

function emitSpectateState(io, duel) {
  if (!isSpectatableDuel(duel)) return;
  const view = buildSpectatorView(duel, getViewerCount(duel.roomId));
  if (view) {
    io.to(getSpectateRoom(duel.roomId)).emit('SPECTATE_STATE', view);
  }
}

function closeSpectateRoom(io, roomId, endPayload) {
  const spectateRoom = getSpectateRoom(roomId);
  if (endPayload) {
    io.to(spectateRoom).emit('SPECTATE_ENDED', endPayload);
  }
  spectatorsByRoom.delete(roomId);
  io.in(spectateRoom).socketsLeave(spectateRoom);
  emitSpectateList(io);
}

function removeSpectatorFromRoom(io, socket, roomId) {
  if (!isValidRoomId(roomId)) return false;
  const set = spectatorsByRoom.get(roomId);
  if (!set || !set.delete(socket.id)) return false;
  if (set.size === 0) {
    spectatorsByRoom.delete(roomId);
  }
  const spectateRoom = getSpectateRoom(roomId);
  socket.leave(spectateRoom);
  io.to(spectateRoom).emit('SPECTATE_VIEWERS', {
    roomId,
    viewerCount: getViewerCount(roomId)
  });
  return true;
}

function isBotPlayer(roomId, playerId) {
  const set = botPlayersByRoom.get(roomId);
  return Boolean(set && set.has(playerId));
}

function clearBotTimer(roomId) {
  if (botTimers.has(roomId)) {
    clearTimeout(botTimers.get(roomId));
    botTimers.delete(roomId);
  }
}

function clearTossTimer(roomId) {
  if (tossTimers.has(roomId)) {
    clearTimeout(tossTimers.get(roomId));
    tossTimers.delete(roomId);
  }
}

function clearTurnTimer(roomId) {
  const entry = turnTimers.get(roomId);
  if (entry) {
    clearTimeout(entry.handle);
    turnTimers.delete(roomId);
  }
}

function getTurnTimerView(roomId, duel) {
  if (!duel || duel.phase !== 'play' || duel.isTraining) return null;
  if (isBotPlayer(roomId, duel.turnOwner)) return null;
  const entry = turnTimers.get(roomId);
  if (!entry || entry.turnNumber !== duel.turnNumber || entry.turnOwner !== duel.turnOwner) {
    return null;
  }
  return {
    durationMs: TURN_DURATION_MS,
    remainingMs: getRemainingMs(entry.deadlineMs),
    turnNumber: duel.turnNumber
  };
}

function stopMatchmakingLoopIfEmpty() {
  if (queue.length === 0 && matchmakingTimer !== null) {
    clearInterval(matchmakingTimer);
    matchmakingTimer = null;
  }
}

function startMatchmakingLoop(io) {
  if (matchmakingTimer !== null) return;
  matchmakingTimer = setInterval(() => {
    runMatchmakingTick(io);
  }, MATCHMAKING_TICK_MS);
}

function cleanupDuel(roomId, duel) {
  delete activeDuels[roomId];
  clearBotTimer(roomId);
  clearTossTimer(roomId);
  clearTurnTimer(roomId);
  spectatorsByRoom.delete(roomId);
  const botSet = botPlayersByRoom.get(roomId);
  if (botSet) {
    for (const botId of botSet) {
      busyBotIds.delete(botId);
    }
    botPlayersByRoom.delete(roomId);
  }
  if (duel) {
    for (const id of duel.playerIds) {
      const key = `${roomId}:${id}`;
      timeoutStreaks.delete(key);
      if (disconnectTimers.has(key)) {
        clearTimeout(disconnectTimers.get(key));
        disconnectTimers.delete(key);
      }
    }
  }
}

async function loadUserTrophies(userId) {
  try {
    const result = await pool.query('SELECT trophies FROM users WHERE id = $1', [userId]);
    if (result.rowCount > 0) {
      return Number(result.rows[0].trophies) || 0;
    }
  } catch (err) {
    console.error('Error loading user trophies:', err);
  }
  return 0;
}

async function loadPlayerMatchData(userIds) {
  const map = {};
  for (const id of userIds) {
    map[id] = {
      trophies: 0,
      bestTrophies: 0,
      avatar: null,
      unlockedIds: [],
      deck: resolveDeck(null, 0)
    };
  }
  try {
    const userResult = await pool.query(
      'SELECT id, trophies, best_trophies, avatar FROM users WHERE id = ANY($1::int[])',
      [userIds]
    );
    for (const row of userResult.rows) {
      map[row.id] = {
        trophies: Number(row.trophies) || 0,
        bestTrophies: Number(row.best_trophies) || 0,
        avatar: row.avatar || null,
        unlockedIds: [],
        deck: resolveDeck(null, 0)
      };
    }

    const deckResult = await pool.query(
      'SELECT user_id, card_id, level, in_deck, unlocked FROM user_cards WHERE user_id = ANY($1::int[]) ORDER BY card_id',
      [userIds]
    );
    const savedByUser = {};
    const levelsByUser = {};
    const unlockedByUser = {};
    for (const row of deckResult.rows) {
      const cardId = Number(row.card_id);
      if (!levelsByUser[row.user_id]) {
        levelsByUser[row.user_id] = {};
      }
      levelsByUser[row.user_id][cardId] = Number(row.level) || 1;
      if (row.unlocked) {
        if (!unlockedByUser[row.user_id]) {
          unlockedByUser[row.user_id] = [];
        }
        unlockedByUser[row.user_id].push(cardId);
      }
      if (row.in_deck) {
        if (!savedByUser[row.user_id]) {
          savedByUser[row.user_id] = [];
        }
        savedByUser[row.user_id].push(cardId);
      }
    }

    for (const id of userIds) {
      const entry = map[id];
      const savedIds = savedByUser[id] || null;
      const unlockedIds = unlockedByUser[id] || [];
      entry.unlockedIds = unlockedIds;
      entry.deck = resolveDeck(savedIds, entry.bestTrophies, levelsByUser[id] || null, unlockedIds);
    }
  } catch (err) {
    console.error('Error loading player match data:', err);
  }
  return map;
}

function finishToss(io, roomId, duel) {
  if (activeDuels[roomId] !== duel || duel.phase !== 'toss') return;
  clearTossTimer(roomId);

  const [p1Id, p2Id] = duel.playerIds;
  if (!Object.prototype.hasOwnProperty.call(duel.toss.picks, p1Id)) {
    duel.toss.picks[p1Id] = pickRandomRune();
  }
  if (!Object.prototype.hasOwnProperty.call(duel.toss.picks, p2Id)) {
    duel.toss.picks[p2Id] = pickRandomRune();
  }

  const pick1 = duel.toss.picks[p1Id];
  const pick2 = duel.toss.picks[p2Id];
  const t1 = duel.toss.trophies[p1Id] || 0;
  const t2 = duel.toss.trophies[p2Id] || 0;
  const { winnerId, reason } = resolveToss(p1Id, p2Id, pick1, pick2, t1, t2);

  duel.turnOwner = winnerId;
  duel.phase = 'play';
  duel.toss.endsAt = null;

  const tossPayload = {
    picks: { [p1Id]: pick1, [p2Id]: pick2 },
    winnerId,
    reason
  };
  io.to(roomId).emit('TOSS_RESULT', tossPayload);
  if (isSpectatableDuel(duel)) {
    io.to(getSpectateRoom(roomId)).emit('TOSS_RESULT', tossPayload);
  }

  const revealTimer = setTimeout(() => {
    if (tossTimers.get(roomId) === revealTimer) {
      tossTimers.delete(roomId);
    }
    if (activeDuels[roomId] !== duel) return;
    scheduleTurnTimer(io, roomId, duel);
    emitState(io, duel, 'STATE_UPDATED');
    emitSpectateState(io, duel);
    scheduleBotTurn(io, roomId, duel);
  }, TOSS_REVEAL_MS);
  tossTimers.set(roomId, revealTimer);
}

function startToss(io, roomId, duel) {
  clearTossTimer(roomId);
  duel.phase = 'toss';
  duel.toss.endsAt = Date.now() + TOSS_DURATION_MS;

  for (const id of duel.playerIds) {
    if (isBotPlayer(roomId, id)) {
      duel.toss.picks[id] = pickRandomRune();
    }
  }

  const timer = setTimeout(() => {
    if (tossTimers.get(roomId) === timer) {
      tossTimers.delete(roomId);
    }
    finishToss(io, roomId, duel);
  }, TOSS_DURATION_MS);
  tossTimers.set(roomId, timer);
}

function getTrainingView(duel) {
  if (!duel || !duel.isTraining) return null;
  return {
    lesson: duel.trainingLesson,
    isReplay: Boolean(duel.trainingIsReplay)
  };
}

function emitState(io, duel, eventName) {
  const arena = duel.arena || getArenaForTrophies(0);
  const turnTimer = getTurnTimerView(duel.roomId, duel);
  const training = getTrainingView(duel);
  for (const id of duel.playerIds) {
    const player = duel.players[id];
    if (player && player.socketId) {
      io.to(player.socketId).emit(eventName, {
        ...getPlayerView(duel, id),
        arena,
        turnTimer,
        training
      });
    }
  }
}

function scheduleTurnTimer(io, roomId, duel) {
  clearTurnTimer(roomId);
  if (!duel || activeDuels[roomId] !== duel || duel.phase !== 'play' || duel.isTraining) return;
  if (isBotPlayer(roomId, duel.turnOwner)) return;

  const expectedTurnNumber = duel.turnNumber;
  const expectedTurnOwner = duel.turnOwner;
  const deadlineMs = Date.now() + TURN_DURATION_MS;

  const handle = setTimeout(async () => {
    const currentEntry = turnTimers.get(roomId);
    if (currentEntry && currentEntry.handle === handle) {
      turnTimers.delete(roomId);
    }
    if (activeDuels[roomId] !== duel) return;
    if (isStaleTimer(duel, expectedTurnNumber, expectedTurnOwner)) return;

    const timedOutPlayer = duel.players[expectedTurnOwner];
    const streakKey = `${roomId}:${expectedTurnOwner}`;
    const { count, forfeited } = recordTimeout(timeoutStreaks, streakKey);

    const timeoutPayload = {
      playerId: expectedTurnOwner,
      username: timedOutPlayer ? timedOutPlayer.username : 'Player',
      count,
      forfeited
    };
    io.to(roomId).emit('TURN_TIMEOUT', timeoutPayload);
    if (isSpectatableDuel(duel)) {
      io.to(getSpectateRoom(roomId)).emit('TURN_TIMEOUT', timeoutPayload);
    }

    if (forfeited) {
      const winnerId = duel.playerIds.find(id => id !== expectedTurnOwner);
      await emitOrFinish(io, roomId, duel, winnerId);
      return;
    }

    const result = endTurn(duel, expectedTurnOwner);
    if (result.ok) {
      await emitOrFinish(io, roomId, duel, result.winnerId);
    }
  }, TURN_DURATION_MS);

  turnTimers.set(roomId, {
    handle,
    deadlineMs,
    turnNumber: expectedTurnNumber,
    turnOwner: expectedTurnOwner
  });
}

async function finishTrainingDuel(duel, winnerId) {
  const humanId = duel.playerIds.find((id) => id !== DUMMY_USER_ID);
  const lesson = duel.trainingLesson;
  const isReplay = Boolean(duel.trainingIsReplay);

  if (winnerId !== humanId || isReplay) {
    return {
      trainingLesson: lesson,
      nextStep: null,
      goldAwarded: 0,
      isReplay
    };
  }

  let client;
  let inTransaction = false;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    inTransaction = true;

    const userRes = await client.query(
      'SELECT training_step FROM users WHERE id = $1 FOR UPDATE',
      [humanId]
    );
    if (userRes.rowCount === 0) {
      await client.query('ROLLBACK');
      inTransaction = false;
      return { trainingLesson: lesson, nextStep: null, goldAwarded: 0, isReplay: false };
    }

    const currentStep = Number(userRes.rows[0].training_step) || 0;
    const { nextStep, goldAwarded } = computeTrainingCompletion(currentStep, lesson);

    if (nextStep !== currentStep || goldAwarded > 0) {
      await client.query(
        'UPDATE users SET training_step = $2, gold = gold + $3 WHERE id = $1',
        [humanId, nextStep, goldAwarded]
      );
    }

    await client.query('COMMIT');
    inTransaction = false;
    return {
      trainingLesson: lesson,
      nextStep,
      goldAwarded,
      isReplay: false
    };
  } catch (err) {
    if (inTransaction && client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackErr) {
        console.error('Error rolling back training reward transaction:', rollbackErr);
      }
    }
    console.error('Error updating training progress:', err);
    return { trainingLesson: lesson, nextStep: null, goldAwarded: 0, isReplay: false };
  } finally {
    if (client) {
      client.release();
    }
  }
}

async function finishDuel(roomId, duel, winnerId, loserId) {
  cleanupDuel(roomId, duel);

  if (duel.isTraining) {
    return finishTrainingDuel(duel, winnerId);
  }

  if (duel.isPractice) {
    return null;
  }

  let client;
  let inTransaction = false;

  try {
    client = await pool.connect();
    await client.query('BEGIN');
    inTransaction = true;

    const lockResult = await client.query(
      'SELECT id, trophies, best_trophies FROM users WHERE id = ANY($1::int[]) ORDER BY id FOR UPDATE',
      [[winnerId, loserId]]
    );

    const winnerRow = lockResult.rows.find(row => row.id === winnerId);
    const loserRow = lockResult.rows.find(row => row.id === loserId);
    if (!winnerRow || !loserRow) {
      await client.query('ROLLBACK');
      inTransaction = false;
      return null;
    }

    const { winnerChange, loserChange } = calculateTrophies(
      winnerRow.trophies,
      loserRow.trophies
    );
    const newWinnerTrophies = winnerRow.trophies + winnerChange;
    const newLoserTrophies = loserRow.trophies + loserChange;
    const newWinnerBest = Math.max(Number(winnerRow.best_trophies) || 0, newWinnerTrophies);
    const winnerUnlockedRes = await client.query(
      'SELECT card_id FROM user_cards WHERE user_id = $1 AND unlocked = TRUE',
      [winnerId]
    );
    const winnerUnlockedIds = winnerUnlockedRes.rows.map((r) => Number(r.card_id));
    const cardCopies = pickWinCardCopies(getOwnedCards(newWinnerBest, winnerUnlockedIds));

    await client.query(
      'UPDATE users SET wins = wins + 1, trophies = $2, best_trophies = GREATEST(best_trophies, $2), gold = gold + $3 WHERE id = $1',
      [winnerId, newWinnerTrophies, WIN_GOLD]
    );
    await client.query(
      'UPDATE users SET losses = losses + 1, trophies = $2 WHERE id = $1',
      [loserId, newLoserTrophies]
    );
    await client.query(
      'INSERT INTO match_history (winner_id, loser_id, turns_played, winner_trophy_change, loser_trophy_change) VALUES ($1, $2, $3, $4, $5)',
      [winnerId, loserId, duel.turnNumber, winnerChange, loserChange]
    );
    for (const reward of cardCopies) {
      await client.query(
        `INSERT INTO user_cards (user_id, card_id, level, copies, in_deck)
         VALUES ($1, $2, 1, $3, FALSE)
         ON CONFLICT (user_id, card_id)
         DO UPDATE SET copies = user_cards.copies + EXCLUDED.copies`,
        [winnerId, reward.cardId, reward.copies]
      );
    }

    let chest = null;
    const chestSlotsResult = await client.query(
      'SELECT slot FROM user_chests WHERE user_id = $1 FOR UPDATE',
      [winnerId]
    );
    const freeSlot = findFreeSlot(chestSlotsResult.rows.map((r) => r.slot));
    if (freeSlot !== null) {
      const chestType = rollChestType();
      await client.query(
        `INSERT INTO user_chests (user_id, slot, chest_type, unlock_at)
         VALUES ($1, $2, $3, NULL)`,
        [winnerId, freeSlot, chestType]
      );
      chest = {
        type: chestType,
        name: CHEST_TYPES[chestType].name,
        slot: freeSlot
      };
    }

    await client.query('COMMIT');
    inTransaction = false;

    return {
      winnerChange,
      loserChange,
      winnerGold: WIN_GOLD,
      cardCopies,
      chest
    };
  } catch (err) {
    if (inTransaction && client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackErr) {
        console.error('Error rolling back match transaction:', rollbackErr);
      }
    }
    console.error('Error updating match history in DB:', err);
    return null;
  } finally {
    if (client) {
      client.release();
    }
  }
}

function scheduleBotTurn(io, roomId, duel) {
  clearBotTimer(roomId);
  if (!duel) return;
  if (duel.phase !== 'play') return;
  if (activeDuels[roomId] !== duel) return;
  if (!isBotPlayer(roomId, duel.turnOwner)) return;

  const botId = duel.turnOwner;
  const delayMs = duel.isTraining ? 800 : getBotTurnDelayMs(!duel.isPractice);

  const timer = setTimeout(async () => {
    if (botTimers.get(roomId) === timer) {
      botTimers.delete(roomId);
    }
    if (activeDuels[roomId] !== duel) return;
    if (duel.turnOwner !== botId) return;

    const cardIndex = duel.isTraining
      ? chooseTrainingDummyCard(duel, botId)
      : chooseCard(duel, botId);
    let winnerId = null;
    let playedCard = null;

    if (cardIndex !== null) {
      const result = playCard(duel, botId, cardIndex);
      if (result.ok) {
        winnerId = result.winnerId;
        playedCard = result.card;
      } else {
        const endResult = endTurn(duel, botId);
        if (endResult.ok) winnerId = endResult.winnerId;
      }
    } else {
      const endResult = endTurn(duel, botId);
      if (endResult.ok) winnerId = endResult.winnerId;
    }

    await emitOrFinish(io, roomId, duel, winnerId, playedCard, botId);
  }, delayMs);

  botTimers.set(roomId, timer);
}

async function emitOrFinish(io, roomId, duel, winnerId, playedCard = null, actorId = null) {
  const spectatable = isSpectatableDuel(duel);
  if (playedCard && actorId !== null) {
    io.to(roomId).emit('CARD_PLAYED', {
      playerId: actorId,
      card: playedCard
    });
    if (spectatable) {
      io.to(getSpectateRoom(roomId)).emit('SPECTATE_CARD_PLAYED', {
        playerId: actorId,
        card: buildSpectatorCard(playedCard)
      });
    }
  }

  if (winnerId !== null) {
    clearTurnTimer(roomId);
    const winner = duel.players[winnerId];
    const loserId = duel.playerIds.find(id => id !== winnerId);
    const loser = duel.players[loserId];

    emitState(io, duel, 'STATE_UPDATED');
    if (spectatable) {
      emitSpectateState(io, duel);
    }

    const rewards = await finishDuel(roomId, duel, winner.userId, loser.userId);

    io.to(roomId).emit('DUEL_ENDED', {
      winnerId: winner.userId,
      winnerName: winner.username,
      loserId: loser.userId,
      loserName: loser.username,
      isPractice: Boolean(duel.isPractice),
      isTraining: Boolean(duel.isTraining),
      trainingLesson: duel.trainingLesson || null,
      rewards
    });

    if (spectatable) {
      closeSpectateRoom(io, roomId, buildSpectatorEndPayload(roomId, winner, loser));
    }
    return;
  }

  scheduleTurnTimer(io, roomId, duel);
  emitState(io, duel, 'STATE_UPDATED');
  if (spectatable) {
    emitSpectateState(io, duel);
  }
  scheduleBotTurn(io, roomId, duel);
}

async function createHumanMatch(io, entry1, entry2) {
  try {
    const matchData = await loadPlayerMatchData([entry1.userId, entry2.userId]);
    const s1 = io.sockets.sockets.get(entry1.socketId);
    const s2 = io.sockets.sockets.get(entry2.socketId);

    if (!s1 || !s2) {
      if (s2 && !queue.some(p => p.userId === entry2.userId)) {
        queue.unshift(entry2);
      }
      if (s1 && !queue.some(p => p.userId === entry1.userId)) {
        queue.unshift(entry1);
      }
      if (queue.length > 0) startMatchmakingLoop(io);
      return;
    }

    const p1Data = matchData[entry1.userId];
    const p2Data = matchData[entry2.userId];
    const player1 = createPlayer({ ...entry1, deck: p1Data.deck, avatar: resolveAvatar(p1Data.avatar) });
    const player2 = createPlayer({ ...entry2, deck: p2Data.deck, avatar: resolveAvatar(p2Data.avatar) });
    const roomId = `room_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const duelState = createDuel(roomId, player1, player2);
    duelState.toss.trophies[player1.userId] = p1Data.trophies;
    duelState.toss.trophies[player2.userId] = p2Data.trophies;
    duelState.arena = getMatchArena(p1Data.trophies, p2Data.trophies);

    activeDuels[roomId] = duelState;
    startToss(io, roomId, duelState);

    s1.join(roomId);
    s2.join(roomId);

    emitState(io, duelState, 'DUEL_STARTED');
    emitSpectateList(io);
  } finally {
    pendingUsers.delete(entry1.userId);
    pendingUsers.delete(entry2.userId);
  }
}

async function createRankedBotMatch(io, entry, botUser) {
  let started = false;
  try {
    const matchData = await loadPlayerMatchData([entry.userId, botUser.id]);
    const humanSocket = io.sockets.sockets.get(entry.socketId);
    if (!humanSocket) {
      return;
    }

    const humanData = matchData[entry.userId];
    const botData = matchData[botUser.id];
    const styleBot = BOTS[Math.floor(Math.random() * BOTS.length)];

    const player1 = createPlayer({
      userId: entry.userId,
      username: entry.username,
      socketId: humanSocket.id,
      deck: humanData.deck,
      avatar: resolveAvatar(humanData.avatar)
    });
    const botAvatar = botData.avatar ? resolveAvatar(botData.avatar) : deriveBotAvatar(botUser.id);
    const player2 = createPlayer({
      userId: botUser.id,
      username: botUser.username,
      socketId: null,
      deck: botData.deck,
      avatar: botAvatar
    });

    const roomId = `room_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const duelState = createDuel(roomId, player1, player2);
    duelState.isPractice = false;
    duelState.botKey = styleBot.key;
    duelState.toss.trophies[player1.userId] = humanData.trophies;
    duelState.toss.trophies[player2.userId] = botData.trophies;
    duelState.arena = getMatchArena(humanData.trophies, botData.trophies);

    activeDuels[roomId] = duelState;
    botPlayersByRoom.set(roomId, new Set([botUser.id]));
    started = true;

    startToss(io, roomId, duelState);
    humanSocket.join(roomId);
    emitState(io, duelState, 'DUEL_STARTED');
    emitSpectateList(io);
  } finally {
    if (!started) {
      busyBotIds.delete(botUser.id);
    }
    pendingUsers.delete(entry.userId);
  }
}

async function runMatchmakingTick(io) {
  if (matchmakingBusy) return;
  matchmakingBusy = true;

  try {
    queue = queue.filter((entry) => io.sockets.sockets.has(entry.socketId));
    if (queue.length === 0) {
      stopMatchmakingLoopIfEmpty();
      return;
    }

    const now = Date.now();

    // 1. Match compatible human pairs first
    while (queue.length >= 2) {
      const pair = findHumanPair(queue, now);
      if (!pair) break;
      const [entryA, entryB] = pair;
      queue = queue.filter((e) => e.userId !== entryA.userId && e.userId !== entryB.userId);
      pendingUsers.add(entryA.userId);
      pendingUsers.add(entryB.userId);
      createHumanMatch(io, entryA, entryB).catch((err) => {
        console.error('Error creating human match:', err);
      });
    }

    // 2. Fall back to ranked is_bot users after 10 seconds with no human
    const waitingForBot = queue.filter((entry) => isEligibleForBotFallback(entry, now));
    if (waitingForBot.length > 0) {
      let botRows = [];
      try {
        const res = await pool.query(
          'SELECT id, username, trophies, best_trophies FROM users WHERE is_bot = TRUE'
        );
        botRows = res.rows;
      } catch (err) {
        console.error('Error querying ranked bots:', err);
      }

      if (botRows.length > 0) {
        for (const entry of waitingForBot) {
          if (!queue.some((e) => e.userId === entry.userId)) continue;
          if (pendingUsers.has(entry.userId)) continue;
          if (!io.sockets.sockets.has(entry.socketId)) {
            queue = queue.filter((e) => e.userId !== entry.userId);
            continue;
          }

          const chosenBot = pickClosestBot(entry.trophies, botRows, busyBotIds);
          if (!chosenBot) break;

          queue = queue.filter((e) => e.userId !== entry.userId);
          pendingUsers.add(entry.userId);
          busyBotIds.add(chosenBot.id);
          createRankedBotMatch(io, entry, chosenBot).catch((err) => {
            console.error('Error creating ranked bot match:', err);
          });
        }
      }
    }
  } finally {
    matchmakingBusy = false;
    stopMatchmakingLoopIfEmpty();
  }
}

function initGameSockets(io) {
  io.use((socket, next) => {
    const session = socket.request.session;
    if (!session || !session.userId) {
      return next(new Error('Unauthorized'));
    }
    socket.userId = session.userId;
    socket.username = session.username;
    next();
  });

  io.on('connection', (socket) => {
    let queueCancelled = false;
    const allowEvent = () => socketEventLimiter.consume(String(socket.userId)).allowed;

    socket.on('JOIN_QUEUE', async () => {
      if (!allowEvent()) return;
      const userId = socket.userId;
      const username = socket.username;

      if (pendingUsers.has(userId)) {
        return;
      }
      if (queue.some(p => p.socketId === socket.id || p.userId === userId)) {
        return;
      }

      queueCancelled = false;
      pendingUsers.add(userId);
      try {
        const trophies = await loadUserTrophies(userId);
        if (queueCancelled || !io.sockets.sockets.has(socket.id)) {
          return;
        }
        if (queue.some(p => p.userId === userId)) {
          return;
        }
        queue.push({
          socketId: socket.id,
          userId,
          username,
          trophies,
          joinedAt: Date.now()
        });
      } finally {
        pendingUsers.delete(userId);
      }

      startMatchmakingLoop(io);
      runMatchmakingTick(io);
    });

    socket.on('LEAVE_QUEUE', () => {
      if (!allowEvent()) return;
      queueCancelled = true;
      queue = queue.filter(p => p.userId !== socket.userId);
      stopMatchmakingLoopIfEmpty();
    });

    socket.on('JOIN_PRACTICE', async () => {
      if (!allowEvent()) return;
      const userId = socket.userId;
      const username = socket.username;

      if (pendingUsers.has(userId)) {
        return;
      }

      queue = queue.filter(p => p.userId !== userId);
      stopMatchmakingLoopIfEmpty();
      pendingUsers.add(userId);

      try {
        for (const existingRoomId in activeDuels) {
          const existingDuel = activeDuels[existingRoomId];
          if ((existingDuel.isPractice || existingDuel.isTraining) && existingDuel.playerIds.includes(userId)) {
            cleanupDuel(existingRoomId, existingDuel);
          }
        }

        const matchData = await loadPlayerMatchData([userId]);
        const currentSocket = io.sockets.sockets.get(socket.id);
        if (!currentSocket) {
          return;
        }

        const humanData = matchData[userId];
        const bot = BOTS[Math.floor(Math.random() * BOTS.length)];
        const botUserId = `bot:${bot.key}`;
        const humanPlayer = createPlayer({
          userId,
          username,
          socketId: currentSocket.id,
          deck: humanData.deck,
          avatar: resolveAvatar(humanData.avatar)
        });
        const botLevel = getAverageLevel(humanData.deck);
        const botPlayer = createPlayer({
          userId: botUserId,
          username: bot.username,
          socketId: null,
          deck: pickBotDeck(humanData.bestTrophies, Math.random, botLevel, humanData.unlockedIds),
          avatar: deriveBotAvatar(botUserId)
        });

        const roomId = `practice_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        const duelState = createDuel(roomId, humanPlayer, botPlayer);
        duelState.isPractice = true;
        duelState.botKey = bot.key;

        const humanTrophies = humanData.trophies;
        duelState.toss.trophies[userId] = humanTrophies;
        duelState.toss.trophies[botUserId] = humanTrophies;
        duelState.arena = getMatchArena(humanTrophies, humanTrophies);

        activeDuels[roomId] = duelState;
        botPlayersByRoom.set(roomId, new Set([botUserId]));
        startToss(io, roomId, duelState);
        currentSocket.join(roomId);
        emitState(io, duelState, 'DUEL_STARTED');
      } finally {
        pendingUsers.delete(userId);
      }
    });

    socket.on('JOIN_TRAINING', async (payload) => {
      if (!allowEvent()) return;
      const userId = socket.userId;
      const username = socket.username;

      if (pendingUsers.has(userId)) {
        return;
      }

      queueCancelled = true;
      queue = queue.filter(p => p.userId !== userId);
      stopMatchmakingLoopIfEmpty();
      pendingUsers.add(userId);

      try {
        for (const existingRoomId in activeDuels) {
          const existingDuel = activeDuels[existingRoomId];
          if ((existingDuel.isPractice || existingDuel.isTraining) && existingDuel.playerIds.includes(userId)) {
            cleanupDuel(existingRoomId, existingDuel);
          }
        }

        const userRes = await pool.query(
          'SELECT training_step, avatar FROM users WHERE id = $1',
          [userId]
        );
        const currentSocket = io.sockets.sockets.get(socket.id);
        if (!currentSocket || userRes.rowCount === 0) {
          return;
        }

        const row = userRes.rows[0];
        const trainingStep = Math.max(0, Math.min(3, Number(row.training_step) || 0));
        const isReplay = trainingStep >= 3;
        const lesson = isReplay ? clampLesson(payload && payload.lesson) : trainingStep + 1;
        const roomId = `training_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

        const duelState = createTrainingDuel(
          roomId,
          {
            userId,
            username,
            socketId: currentSocket.id,
            avatar: resolveAvatar(row.avatar)
          },
          lesson
        );
        duelState.trainingIsReplay = isReplay;
        duelState.arena = getArenaForTrophies(0);

        activeDuels[roomId] = duelState;
        botPlayersByRoom.set(roomId, new Set([DUMMY_USER_ID]));
        currentSocket.join(roomId);
        emitState(io, duelState, 'DUEL_STARTED');
      } catch (err) {
        console.error('Error starting training duel:', err);
      } finally {
        pendingUsers.delete(userId);
      }
    });

    socket.on('SKIP_TRAINING', async (payload) => {
      if (!allowEvent()) return;
      const userId = socket.userId;
      const roomId = payload && payload.roomId;

      if (roomId && activeDuels[roomId]) {
        const duel = activeDuels[roomId];
        if (duel.isTraining && duel.playerIds.includes(userId)) {
          cleanupDuel(roomId, duel);
        }
      } else {
        for (const existingRoomId in activeDuels) {
          const existingDuel = activeDuels[existingRoomId];
          if (existingDuel.isTraining && existingDuel.playerIds.includes(userId)) {
            cleanupDuel(existingRoomId, existingDuel);
          }
        }
      }

      try {
        await pool.query(
          'UPDATE users SET training_step = 3 WHERE id = $1 AND training_step < 3',
          [userId]
        );
      } catch (err) {
        console.error('Error skipping training:', err);
      }

      socket.emit('TRAINING_SKIPPED', { trainingStep: 3, goldAwarded: 0 });
    });

    socket.on('TOSS_PICK', (payload) => {
      if (!allowEvent()) return;
      if (!payload || typeof payload !== 'object') return;
      const { roomId, rune } = payload;

      const duel = activeDuels[roomId];
      if (!duel || duel.phase !== 'toss') return;
      if (!duel.playerIds.includes(socket.userId)) return;
      if (!isValidRune(rune)) return;
      if (Object.prototype.hasOwnProperty.call(duel.toss.picks, socket.userId)) return;

      duel.toss.picks[socket.userId] = rune;

      if (duel.playerIds.every(id => Object.prototype.hasOwnProperty.call(duel.toss.picks, id))) {
        finishToss(io, roomId, duel);
      }
    });

    socket.on('REJOIN_ROOM', (payload) => {
      if (!allowEvent()) return;
      const roomId = payload && payload.roomId;

      const duel = activeDuels[roomId];
      if (!duel || !duel.playerIds.includes(socket.userId)) {
        return socket.emit('ROOM_NOT_FOUND');
      }

      if (duel.players[socket.userId]) {
        duel.players[socket.userId].socketId = socket.id;
      }

      const timerKey = `${roomId}:${socket.userId}`;
      if (disconnectTimers.has(timerKey)) {
        clearTimeout(disconnectTimers.get(timerKey));
        disconnectTimers.delete(timerKey);
      }

      socket.join(roomId);
      socket.emit('STATE_UPDATED', {
        ...getPlayerView(duel, socket.userId),
        arena: duel.arena || getArenaForTrophies(0),
        turnTimer: getTurnTimerView(roomId, duel),
        training: getTrainingView(duel)
      });
    });

    socket.on('PLAY_CARD', async (payload) => {
      if (!allowEvent()) return;
      if (!payload || typeof payload !== 'object') return;
      const { roomId, cardIndex } = payload;

      const duel = activeDuels[roomId];
      if (!duel) return;

      const result = playCard(duel, socket.userId, cardIndex);
      if (!result.ok) return;

      resetTimeout(timeoutStreaks, `${roomId}:${socket.userId}`);
      await emitOrFinish(io, roomId, duel, result.winnerId, result.card, socket.userId);
    });

    socket.on('END_TURN', async (payload) => {
      if (!allowEvent()) return;
      if (!payload || typeof payload !== 'object') return;
      const { roomId } = payload;

      const duel = activeDuels[roomId];
      if (!duel) return;

      const result = endTurn(duel, socket.userId);
      if (!result.ok) return;

      resetTimeout(timeoutStreaks, `${roomId}:${socket.userId}`);
      await emitOrFinish(io, roomId, duel, result.winnerId);
    });

    socket.on('WATCH_LIST_JOIN', () => {
      if (!allowEvent()) return;
      socket.join(WATCH_LIST_ROOM);
      socket.emit('SPECTATE_LIST', listSpectatableDuels());
    });

    socket.on('WATCH_LIST_LEAVE', () => {
      if (!allowEvent()) return;
      socket.leave(WATCH_LIST_ROOM);
    });

    socket.on('SPECTATE_JOIN', (payload) => {
      if (!allowEvent()) return;
      const roomId = payload && typeof payload === 'object' ? payload.roomId : null;
      if (!isValidRoomId(roomId)) {
        return socket.emit('SPECTATE_NOT_FOUND', { roomId: '' });
      }

      const duel = activeDuels[roomId];
      if (!isSpectatableDuel(duel)) {
        return socket.emit('SPECTATE_NOT_FOUND', { roomId });
      }

      let set = spectatorsByRoom.get(roomId);
      if (!set) {
        set = new Set();
        spectatorsByRoom.set(roomId, set);
      }

      const alreadyWatching = set.has(socket.id);
      if (!alreadyWatching && !canJoinSpectator(set.size)) {
        return socket.emit('SPECTATE_FULL', { roomId, maxViewers: MAX_SPECTATORS_PER_MATCH });
      }

      set.add(socket.id);
      const spectateRoom = getSpectateRoom(roomId);
      socket.join(spectateRoom);

      const view = buildSpectatorView(duel, set.size);
      socket.emit('SPECTATE_STATE', view);

      if (!alreadyWatching) {
        io.to(spectateRoom).emit('SPECTATE_VIEWERS', {
          roomId,
          viewerCount: set.size
        });
        emitSpectateList(io);
      }
    });

    socket.on('SPECTATE_LEAVE', (payload) => {
      if (!allowEvent()) return;
      const roomId = payload && typeof payload === 'object' ? payload.roomId : null;
      if (removeSpectatorFromRoom(io, socket, roomId)) {
        emitSpectateList(io);
      }
    });

    socket.on('disconnect', () => {
      queueCancelled = true;
      queue = queue.filter(p => p.socketId !== socket.id);
      stopMatchmakingLoopIfEmpty();

      let spectatorChanged = false;
      for (const roomId of Array.from(spectatorsByRoom.keys())) {
        if (removeSpectatorFromRoom(io, socket, roomId)) {
          spectatorChanged = true;
        }
      }
      if (spectatorChanged) {
        emitSpectateList(io);
      }

      for (const roomId in activeDuels) {
        const duel = activeDuels[roomId];
        const player = duel.players[socket.userId];

        if (player && player.socketId === socket.id) {
          const disconnectedUserId = socket.userId;
          const disconnectedUsername = socket.username;
          const timerKey = `${roomId}:${disconnectedUserId}`;

          if (disconnectTimers.has(timerKey)) {
            clearTimeout(disconnectTimers.get(timerKey));
          }

          const timer = setTimeout(async () => {
            if (disconnectTimers.get(timerKey) === timer) {
              disconnectTimers.delete(timerKey);
            }
            if (activeDuels[roomId] !== duel) return;

            if (duel.isTraining) {
              cleanupDuel(roomId, duel);
              return;
            }

            const opponentId = duel.playerIds.find(id => id !== disconnectedUserId);
            const opponent = duel.players[opponentId];
            const opponentTimerKey = `${roomId}:${opponentId}`;
            const opponentIsBot = isBotPlayer(roomId, opponentId);
            const spectatable = isSpectatableDuel(duel);
            const opponentPresent =
              opponent &&
              (opponentIsBot ||
                (!disconnectTimers.has(opponentTimerKey) &&
                  io.sockets.sockets.has(opponent.socketId)));

            if (opponentPresent) {
              const rewards = await finishDuel(roomId, duel, opponentId, disconnectedUserId);
              io.to(roomId).emit('OPPONENT_DISCONNECTED', {
                disconnectedUserId,
                disconnectedUsername,
                rewards
              });
              if (spectatable) {
                closeSpectateRoom(io, roomId, buildSpectatorEndPayload(roomId, opponent, player));
              }
            } else {
              cleanupDuel(roomId, duel);
              if (spectatable) {
                closeSpectateRoom(io, roomId, null);
              }
            }
          }, 5000);
          disconnectTimers.set(timerKey, timer);
        }
      }
    });

  });
}

module.exports = {
  initGameSockets,
  listSpectatableDuels,
  shuffleDeck,
  DEFAULT_DECK,
  getPlayerView
};
