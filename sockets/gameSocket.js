const pool = require('../config/db');
const { DEFAULT_DECK } = require('../game/cards');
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

function emitState(io, duel, eventName) {
  for (const id of duel.playerIds) {
    const player = duel.players[id];
    if (player && player.socketId) {
      io.to(player.socketId).emit(eventName, getPlayerView(duel, id));
    }
  }
}

async function finishDuel(roomId, duel, winnerId, loserId) {
  delete activeDuels[roomId];
  for (const id of duel.playerIds) {
    const key = `${roomId}:${id}`;
    if (disconnectTimers.has(key)) {
      clearTimeout(disconnectTimers.get(key));
      disconnectTimers.delete(key);
    }
  }

  try {
    await pool.query(
      'UPDATE users SET wins = wins + 1, arcane_rating = arcane_rating + 25 WHERE id = $1',
      [winnerId]
    );
    await pool.query(
      'UPDATE users SET losses = losses + 1 WHERE id = $1',
      [loserId]
    );
    await pool.query(
      'INSERT INTO match_history (winner_id, loser_id, turns_played) VALUES ($1, $2, $3)',
      [winnerId, loserId, duel.turnNumber]
    );
  } catch (err) {
    console.error('Error updating match history in DB:', err);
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

      if (result.winnerId !== null) {
        const winner = duel.players[result.winnerId];
        const loserId = duel.playerIds.find(id => id !== result.winnerId);
        const loser = duel.players[loserId];

        io.to(roomId).emit('DUEL_ENDED', {
          winnerId: winner.userId,
          winnerName: winner.username,
          loserId: loser.userId,
          loserName: loser.username
        });

        await finishDuel(roomId, duel, winner.userId, loser.userId);
      } else {
        emitState(io, duel, 'STATE_UPDATED');
      }
    });

    socket.on('END_TURN', (payload) => {
      if (!payload || typeof payload !== 'object') return;
      const { roomId } = payload;

      const duel = activeDuels[roomId];
      if (!duel) return;

      if (!endTurn(duel, socket.userId)) return;

      emitState(io, duel, 'STATE_UPDATED');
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

          const timer = setTimeout(() => {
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
              io.to(roomId).emit('OPPONENT_DISCONNECTED', {
                disconnectedUserId,
                disconnectedUsername
              });
              finishDuel(roomId, duel, opponentId, disconnectedUserId);
            } else {
              delete activeDuels[roomId];
              for (const id of duel.playerIds) {
                const key = `${roomId}:${id}`;
                if (disconnectTimers.has(key)) {
                  clearTimeout(disconnectTimers.get(key));
                  disconnectTimers.delete(key);
                }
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
  shuffleDeck,
  DEFAULT_DECK,
  getPlayerView
};
