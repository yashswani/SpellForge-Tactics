const pool = require('../config/db');

const DEFAULT_DECK = [
  { id: 1, name: 'Fireball', element: 'FIRE', manaCost: 2, effectType: 'DAMAGE', value: 18 },
  { id: 2, name: 'Inferno Burst', element: 'FIRE', manaCost: 5, effectType: 'DAMAGE', value: 42 },
  { id: 3, name: 'Healing Rain', element: 'WATER', manaCost: 3, effectType: 'HEAL', value: 25 },
  { id: 4, name: 'Tidal Wave', element: 'WATER', manaCost: 4, effectType: 'DAMAGE', value: 28 },
  { id: 5, name: 'Earthen Rampart', element: 'EARTH', manaCost: 2, effectType: 'SHIELD', value: 20 },
  { id: 6, name: 'Stone Barrier', element: 'EARTH', manaCost: 4, effectType: 'SHIELD', value: 45 },
  { id: 7, name: 'Wind Slash', element: 'AIR', manaCost: 1, effectType: 'DAMAGE', value: 10 },
  { id: 8, name: 'Cyclone Striker', element: 'AIR', manaCost: 3, effectType: 'DAMAGE', value: 24 }
];

function shuffleDeck(deck = DEFAULT_DECK) {
  const doubled = [...deck, ...deck];
  const cloned = JSON.parse(JSON.stringify(doubled));
  for (let i = cloned.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cloned[i], cloned[j]] = [cloned[j], cloned[i]];
  }
  return cloned;
}

// Fisher‑Yates shuffle without deck doubling – used for reshuffling discard piles
function shuffleArray(arr) {
  const cloned = JSON.parse(JSON.stringify(arr));
  for (let i = cloned.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cloned[i], cloned[j]] = [cloned[j], cloned[i]];
  }
  return cloned;
}

function advanceTurn(duel) {
  const nextPlayerId = duel.playerIds.find(id => id !== duel.turnOwner);
  duel.turnOwner = nextPlayerId;
  duel.turnNumber += 1;

  const nextPlayer = duel.players[nextPlayerId];
  nextPlayer.maxMana = Math.min(10, nextPlayer.maxMana + 1);
  nextPlayer.mana = nextPlayer.maxMana;

  // Draw a card for the next player (handles reshuffle via discard pile)
  drawCardForPlayer(nextPlayer);
  // Diagnostic card count after turn advance
  Object.values(duel.players).forEach(p => {
    console.log(`[CARD COUNT] ${p.username}: hand=${p.hand.length} deck=${p.deck.length} discard=${p.discardPile.length} total=${p.hand.length + p.deck.length + p.discardPile.length}`);
  });
}

function drawCardForPlayer(player) {
  // If deck is empty, reshuffle discard into deck using plain shuffle (no doubling)
  if (player.deck.length === 0 && player.discardPile && player.discardPile.length > 0) {
    player.deck = shuffleArray(player.discardPile);
    player.discardPile = [];
  }
  // Draw a single card if hand not full and deck has cards
  if (player.hand.length < 5 && player.deck.length > 0) {
    player.hand.push(player.deck.pop());
  }
}

function hasPlayableCard(player) {
  if (!player || !player.hand || player.hand.length === 0) return false;
  return player.hand.some(card => card.manaCost <= player.mana);
}

function checkAndAutoPass(duel) {
  let skipCount = 0;
  while (!hasPlayableCard(duel.players[duel.turnOwner]) && skipCount < 2) {
    advanceTurn(duel);
    skipCount++;
  }
}

let queue = [];
const activeDuels = {};
const disconnectTimers = new Map();

function getPlayerView(duel, viewerId) {
  const players = {};
  for (const id of duel.playerIds) {
    const p = duel.players[id];
    const isViewer = id === viewerId;
    players[id] = {
      userId: p.userId,
      username: p.username,
      hp: p.hp,
      maxHp: p.maxHp,
      shield: p.shield,
      mana: p.mana,
      maxMana: p.maxMana,
      handCount: p.hand.length,
      deckCount: p.deck.length,
      discardCount: p.discardPile.length,
      hand: isViewer ? p.hand.map(card => ({ ...card })) : [],
      deck: [],
      discardPile: []
    };
  }

  return {
    roomId: duel.roomId,
    turnOwner: duel.turnOwner,
    turnNumber: duel.turnNumber,
    playerIds: [...duel.playerIds],
    players
  };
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
        const player1 = queue.shift();
        const player2 = queue.shift();

        const roomId = `room_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

        const deck1 = shuffleDeck();
        const deck2 = shuffleDeck();

        const hand1 = deck1.splice(0, 3);
        const hand2 = deck2.splice(0, 3);

        const duelState = {
          roomId,
          turnOwner: player1.userId,
          turnNumber: 1,
          playerIds: [player1.userId, player2.userId],
          players: {
            [player1.userId]: {
              userId: player1.userId,
              username: player1.username,
              socketId: player1.socketId,
              hp: 100,
              maxHp: 100,
              shield: 0,
              mana: 1,
              maxMana: 1,
              hand: hand1,
              deck: deck1,
              discardPile: []
            },
            [player2.userId]: {
              userId: player2.userId,
              username: player2.username,
              socketId: player2.socketId,
              hp: 100,
              maxHp: 100,
              shield: 0,
              mana: 1,
              maxMana: 1,
              hand: hand2,
              deck: deck2,
              discardPile: []
            }
          }
        };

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
      if (duel.turnOwner !== socket.userId) return;

      const player = duel.players[socket.userId];
      if (!player) return;

      if (!Number.isInteger(cardIndex) || cardIndex < 0 || cardIndex >= player.hand.length) return;
      const card = player.hand[cardIndex];
      if (player.mana < card.manaCost) return;

      // Deduct mana, remove card from hand
      player.mana -= card.manaCost;
      player.hand.splice(cardIndex, 1);
      player.discardPile.push(card);

      // Find opponent
      const opponentId = duel.playerIds.find(id => id !== socket.userId);
      const opponent = duel.players[opponentId];

      // Apply card effect
      if (card.effectType === 'DAMAGE') {
        let dmg = card.value;
        if (opponent.shield > 0) {
          if (opponent.shield >= dmg) {
            opponent.shield -= dmg;
            dmg = 0;
          } else {
            dmg -= opponent.shield;
            opponent.shield = 0;
          }
        }
        if (dmg > 0) {
          opponent.hp = Math.max(0, opponent.hp - dmg);
        }
      } else if (card.effectType === 'HEAL') {
        player.hp = Math.min(player.maxHp, player.hp + card.value);
      } else if (card.effectType === 'SHIELD') {
        player.shield += card.value;
      }

      // Check win condition
      if (opponent.hp <= 0) {
        io.to(roomId).emit('DUEL_ENDED', {
          winnerId: player.userId,
          winnerName: player.username,
          loserId: opponent.userId,
          loserName: opponent.username
        });

        await finishDuel(roomId, duel, player.userId, opponent.userId);
      } else {
        // Auto end turn if active player has no playable cards
        checkAndAutoPass(duel);

        emitState(io, duel, 'STATE_UPDATED');
      }
    });

    socket.on('END_TURN', (payload) => {
      if (!payload || typeof payload !== 'object') return;
      const { roomId } = payload;

      const duel = activeDuels[roomId];
      if (!duel) return;
      if (duel.turnOwner !== socket.userId) return;

      advanceTurn(duel);
      checkAndAutoPass(duel);

      // Diagnostic card count after turn end
    Object.values(duel.players).forEach(p => {
      console.log(`[CARD COUNT] ${p.username}: hand=${p.hand.length} deck=${p.deck.length} discard=${p.discardPile.length} total=${p.hand.length + p.deck.length + p.discardPile.length}`);
    });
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
  getPlayerView,
  DEFAULT_DECK
};
