const pool = require('../config/db');
const { DEFAULT_DECK, getUnlockedCards } = require('../game/cards');
const { resolveDeck, pickBotDeck, getAverageLevel } = require('../game/deck');
const { BOTS, chooseCard } = require('../game/bots');
const { WIN_GOLD, calculateTrophies, pickWinCardCopies } = require('../game/progression');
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

let queue = [];
const activeDuels = Object.create(null);
const disconnectTimers = new Map();
const botTimers = new Map();
const tossTimers = new Map();
const pendingUsers = new Set();

function isBotId(id) {
  return typeof id === 'string' && id.startsWith('bot:');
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

function cleanupDuel(roomId, duel) {
  delete activeDuels[roomId];
  clearBotTimer(roomId);
  clearTossTimer(roomId);
  if (duel) {
    for (const id of duel.playerIds) {
      const key = `${roomId}:${id}`;
      if (disconnectTimers.has(key)) {
        clearTimeout(disconnectTimers.get(key));
        disconnectTimers.delete(key);
      }
    }
  }
}

async function loadPlayerMatchData(userIds) {
  const map = {};
  for (const id of userIds) {
    map[id] = {
      trophies: 0,
      bestTrophies: 0,
      deck: resolveDeck(null, 0)
    };
  }
  try {
    const userResult = await pool.query(
      'SELECT id, trophies, best_trophies FROM users WHERE id = ANY($1::int[])',
      [userIds]
    );
    for (const row of userResult.rows) {
      map[row.id] = {
        trophies: Number(row.trophies) || 0,
        bestTrophies: Number(row.best_trophies) || 0,
        deck: resolveDeck(null, 0)
      };
    }

    const deckResult = await pool.query(
      'SELECT user_id, card_id, level, in_deck FROM user_cards WHERE user_id = ANY($1::int[]) ORDER BY card_id',
      [userIds]
    );
    const savedByUser = {};
    const levelsByUser = {};
    for (const row of deckResult.rows) {
      if (!levelsByUser[row.user_id]) {
        levelsByUser[row.user_id] = {};
      }
      levelsByUser[row.user_id][Number(row.card_id)] = Number(row.level) || 1;
      if (row.in_deck) {
        if (!savedByUser[row.user_id]) {
          savedByUser[row.user_id] = [];
        }
        savedByUser[row.user_id].push(Number(row.card_id));
      }
    }

    for (const id of userIds) {
      const entry = map[id];
      const savedIds = savedByUser[id] || null;
      entry.deck = resolveDeck(savedIds, entry.bestTrophies, levelsByUser[id] || null);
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

  io.to(roomId).emit('TOSS_RESULT', {
    picks: { [p1Id]: pick1, [p2Id]: pick2 },
    winnerId,
    reason
  });

  const revealTimer = setTimeout(() => {
    if (tossTimers.get(roomId) === revealTimer) {
      tossTimers.delete(roomId);
    }
    if (activeDuels[roomId] !== duel) return;
    emitState(io, duel, 'STATE_UPDATED');
    scheduleBotTurn(io, roomId, duel);
  }, TOSS_REVEAL_MS);
  tossTimers.set(roomId, revealTimer);
}

function startToss(io, roomId, duel) {
  clearTossTimer(roomId);
  duel.phase = 'toss';
  duel.toss.endsAt = Date.now() + TOSS_DURATION_MS;

  for (const id of duel.playerIds) {
    if (isBotId(id)) {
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

function emitState(io, duel, eventName) {
  for (const id of duel.playerIds) {
    const player = duel.players[id];
    if (player && player.socketId) {
      io.to(player.socketId).emit(eventName, getPlayerView(duel, id));
    }
  }
}

async function finishDuel(roomId, duel, winnerId, loserId) {
  cleanupDuel(roomId, duel);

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
    const cardCopies = pickWinCardCopies(getUnlockedCards(newWinnerBest));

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

    await client.query('COMMIT');
    inTransaction = false;

    return {
      winnerChange,
      loserChange,
      winnerGold: WIN_GOLD,
      cardCopies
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
  if (!duel || !duel.isPractice) return;
  if (duel.phase !== 'play') return;
  if (activeDuels[roomId] !== duel) return;
  if (!isBotId(duel.turnOwner)) return;

  const botId = duel.turnOwner;
  const timer = setTimeout(async () => {
    if (botTimers.get(roomId) === timer) {
      botTimers.delete(roomId);
    }
    if (activeDuels[roomId] !== duel) return;
    if (duel.turnOwner !== botId) return;

    const cardIndex = chooseCard(duel, botId);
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
  }, 900);

  botTimers.set(roomId, timer);
}

async function emitOrFinish(io, roomId, duel, winnerId, playedCard = null, actorId = null) {
  if (playedCard && actorId !== null) {
    io.to(roomId).emit('CARD_PLAYED', {
      playerId: actorId,
      card: playedCard
    });
  }

  if (winnerId !== null) {
    const winner = duel.players[winnerId];
    const loserId = duel.playerIds.find(id => id !== winnerId);
    const loser = duel.players[loserId];

    emitState(io, duel, 'STATE_UPDATED');

    const rewards = await finishDuel(roomId, duel, winner.userId, loser.userId);

    io.to(roomId).emit('DUEL_ENDED', {
      winnerId: winner.userId,
      winnerName: winner.username,
      loserId: loser.userId,
      loserName: loser.username,
      isPractice: Boolean(duel.isPractice),
      rewards
    });
    return;
  }

  emitState(io, duel, 'STATE_UPDATED');
  scheduleBotTurn(io, roomId, duel);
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

    socket.on('JOIN_QUEUE', async () => {
      const userId = socket.userId;
      const username = socket.username;

      if (pendingUsers.has(userId)) {
        return;
      }

      // Prevent duplicate queue entries for the same socket or user
      if (queue.some(p => p.socketId === socket.id || p.userId === userId)) {
        return;
      }

      queue.push({ socketId: socket.id, userId, username });

      if (queue.length >= 2) {
        const entry1 = queue.shift();
        const entry2 = queue.shift();

        if (pendingUsers.has(entry1.userId) || pendingUsers.has(entry2.userId)) {
          if (!pendingUsers.has(entry2.userId) && io.sockets.sockets.has(entry2.socketId)) {
            queue.unshift(entry2);
          }
          if (!pendingUsers.has(entry1.userId) && io.sockets.sockets.has(entry1.socketId)) {
            queue.unshift(entry1);
          }
          return;
        }

        pendingUsers.add(entry1.userId);
        pendingUsers.add(entry2.userId);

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
            return;
          }

          const p1Data = matchData[entry1.userId];
          const p2Data = matchData[entry2.userId];
          const player1 = createPlayer({ ...entry1, deck: p1Data.deck });
          const player2 = createPlayer({ ...entry2, deck: p2Data.deck });
          const roomId = `room_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
          const duelState = createDuel(roomId, player1, player2);
          duelState.toss.trophies[player1.userId] = p1Data.trophies;
          duelState.toss.trophies[player2.userId] = p2Data.trophies;

          activeDuels[roomId] = duelState;
          startToss(io, roomId, duelState);

          s1.join(roomId);
          s2.join(roomId);

          emitState(io, duelState, 'DUEL_STARTED');
        } finally {
          pendingUsers.delete(entry1.userId);
          pendingUsers.delete(entry2.userId);
        }
      }
    });

    socket.on('JOIN_PRACTICE', async () => {
      const userId = socket.userId;
      const username = socket.username;

      if (pendingUsers.has(userId)) {
        return;
      }

      // Remove this user from the matchmaking queue
      queue = queue.filter(p => p.userId !== userId);
      pendingUsers.add(userId);

      try {
        // Delete any earlier practice duel of this user and its timers
        for (const existingRoomId in activeDuels) {
          const existingDuel = activeDuels[existingRoomId];
          if (existingDuel.isPractice && existingDuel.playerIds.includes(userId)) {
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
          deck: humanData.deck
        });
        const botLevel = getAverageLevel(humanData.deck);
        const botPlayer = createPlayer({
          userId: botUserId,
          username: bot.username,
          socketId: null,
          deck: pickBotDeck(humanData.bestTrophies, Math.random, botLevel)
        });

        const roomId = `practice_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        const duelState = createDuel(roomId, humanPlayer, botPlayer);
        duelState.isPractice = true;
        duelState.botKey = bot.key;

        const humanTrophies = humanData.trophies;
        duelState.toss.trophies[userId] = humanTrophies;
        duelState.toss.trophies[botUserId] = humanTrophies;

        activeDuels[roomId] = duelState;
        startToss(io, roomId, duelState);
        currentSocket.join(roomId);
        emitState(io, duelState, 'DUEL_STARTED');
      } finally {
        pendingUsers.delete(userId);
      }
    });

    socket.on('TOSS_PICK', (payload) => {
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
      const roomId = payload && payload.roomId;

      const duel = activeDuels[roomId];
      if (!duel || !duel.playerIds.includes(socket.userId)) {
        return socket.emit('ROOM_NOT_FOUND');
      }

      // Update duel to track current active socketId for this player
      if (duel.players[socket.userId]) {
        duel.players[socket.userId].socketId = socket.id;
      }

      // Cancel pending disconnect timeout for this player if rejoining within grace period
      const timerKey = `${roomId}:${socket.userId}`;
      if (disconnectTimers.has(timerKey)) {
        clearTimeout(disconnectTimers.get(timerKey));
        disconnectTimers.delete(timerKey);
      }

      socket.join(roomId);
      socket.emit('STATE_UPDATED', getPlayerView(duel, socket.userId));
    });

    socket.on('PLAY_CARD', async (payload) => {
      if (!payload || typeof payload !== 'object') return;
      const { roomId, cardIndex } = payload;

      const duel = activeDuels[roomId];
      if (!duel) return;

      const result = playCard(duel, socket.userId, cardIndex);
      if (!result.ok) return;

      await emitOrFinish(io, roomId, duel, result.winnerId, result.card, socket.userId);
    });

    socket.on('END_TURN', async (payload) => {
      if (!payload || typeof payload !== 'object') return;
      const { roomId } = payload;

      const duel = activeDuels[roomId];
      if (!duel) return;

      const result = endTurn(duel, socket.userId);
      if (!result.ok) return;

      await emitOrFinish(io, roomId, duel, result.winnerId);
    });

    socket.on('disconnect', () => {
      // Remove player from queue if waiting
      queue = queue.filter(p => p.socketId !== socket.id);

      // Clean up active duels if active player disconnects mid-game
      for (const roomId in activeDuels) {
        const duel = activeDuels[roomId];
        const player = duel.players[socket.userId];

        // Only treat as real disconnect if this socket is the player's active socketId
        if (player && player.socketId === socket.id) {
          const disconnectedUserId = socket.userId;
          const disconnectedUsername = socket.username;
          const timerKey = `${roomId}:${disconnectedUserId}`;

          // Clear any existing pending timeout for this player
          if (disconnectTimers.has(timerKey)) {
            clearTimeout(disconnectTimers.get(timerKey));
          }

          const timer = setTimeout(async () => {
            if (disconnectTimers.get(timerKey) === timer) {
              disconnectTimers.delete(timerKey);
            }
            if (activeDuels[roomId] !== duel) return;

            const opponentId = duel.playerIds.find(id => id !== disconnectedUserId);
            const opponent = duel.players[opponentId];
            const opponentTimerKey = `${roomId}:${opponentId}`;
            const opponentPresent =
              opponent &&
              !disconnectTimers.has(opponentTimerKey) &&
              io.sockets.sockets.has(opponent.socketId);

            if (opponentPresent) {
              const rewards = await finishDuel(roomId, duel, opponentId, disconnectedUserId);
              io.to(roomId).emit('OPPONENT_DISCONNECTED', {
                disconnectedUserId,
                disconnectedUsername,
                rewards
              });
            } else {
              cleanupDuel(roomId, duel);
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
  shuffleDeck,
  DEFAULT_DECK,
  getPlayerView
};
