const pool = require('../config/db');
const { DEFAULT_DECK } = require('../game/cards');
const { BOTS, chooseCard } = require('../game/bots');
const { WIN_GOLD, calculateTrophies } = require('../game/progression');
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

function isBotId(id) {
  return typeof id === 'string' && id.startsWith('bot:');
}

function clearBotTimer(roomId) {
  if (botTimers.has(roomId)) {
    clearTimeout(botTimers.get(roomId));
    botTimers.delete(roomId);
  }
}

function cleanupDuel(roomId, duel) {
  delete activeDuels[roomId];
  clearBotTimer(roomId);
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

    await client.query('COMMIT');
    inTransaction = false;

    return {
      winnerChange,
      loserChange,
      winnerGold: WIN_GOLD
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
        endTurn(duel, botId);
      }
    } else {
      endTurn(duel, botId);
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

    socket.on('JOIN_QUEUE', () => {
      const userId = socket.userId;
      const username = socket.username;

      // Prevent duplicate queue entries for the same socket or user
      if (queue.some(p => p.socketId === socket.id || p.userId === userId)) {
        return;
      }

      queue.push({ socketId: socket.id, userId, username });

      if (queue.length >= 2) {
        const player1 = createPlayer(queue.shift());
        const player2 = createPlayer(queue.shift());

        const roomId = `room_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        const duelState = createDuel(roomId, player1, player2);

        activeDuels[roomId] = duelState;

        const s1 = io.sockets.sockets.get(player1.socketId);
        const s2 = io.sockets.sockets.get(player2.socketId);
        if (s1) s1.join(roomId);
        if (s2) s2.join(roomId);

        emitState(io, duelState, 'DUEL_STARTED');
      }
    });

    socket.on('JOIN_PRACTICE', () => {
      const userId = socket.userId;
      const username = socket.username;

      // Remove this user from the matchmaking queue
      queue = queue.filter(p => p.userId !== userId);

      // Delete any earlier practice duel of this user and its timers
      for (const existingRoomId in activeDuels) {
        const existingDuel = activeDuels[existingRoomId];
        if (existingDuel.isPractice && existingDuel.playerIds.includes(userId)) {
          cleanupDuel(existingRoomId, existingDuel);
        }
      }

      const bot = BOTS[Math.floor(Math.random() * BOTS.length)];
      const botUserId = `bot:${bot.key}`;
      const humanPlayer = createPlayer({ userId, username, socketId: socket.id });
      const botPlayer = createPlayer({ userId: botUserId, username: bot.username, socketId: null });

      const roomId = `practice_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const duelState = createDuel(roomId, humanPlayer, botPlayer);
      duelState.isPractice = true;
      duelState.botKey = bot.key;

      activeDuels[roomId] = duelState;
      socket.join(roomId);
      emitState(io, duelState, 'DUEL_STARTED');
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

    socket.on('END_TURN', (payload) => {
      if (!payload || typeof payload !== 'object') return;
      const { roomId } = payload;

      const duel = activeDuels[roomId];
      if (!duel) return;

      if (!endTurn(duel, socket.userId)) return;

      emitOrFinish(io, roomId, duel, null);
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
