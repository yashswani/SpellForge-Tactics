const { DEFAULT_DECK } = require('./cards');

const CARD_EFFECTS = {
  DAMAGE(card, player, opponent) {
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
  },
  HEAL(card, player) {
    player.hp = Math.min(player.maxHp, player.hp + card.value);
  },
  SHIELD(card, player) {
    player.shield += card.value;
  }
};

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

function createPlayer({ userId, username, socketId = null }) {
  const deck = shuffleDeck();
  const hand = deck.splice(0, 3);
  return {
    userId,
    username,
    socketId,
    hp: 100,
    maxHp: 100,
    shield: 0,
    mana: 1,
    maxMana: 1,
    hand,
    deck,
    discardPile: []
  };
}

function createDuel(roomId, player1, player2) {
  return {
    roomId,
    phase: 'toss',
    turnOwner: player1.userId,
    turnNumber: 1,
    playerIds: [player1.userId, player2.userId],
    players: {
      [player1.userId]: player1,
      [player2.userId]: player2
    },
    toss: {
      picks: {},
      trophies: {
        [player1.userId]: 0,
        [player2.userId]: 0
      },
      endsAt: null
    }
  };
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

function advanceTurn(duel) {
  const nextPlayerId = duel.playerIds.find(id => id !== duel.turnOwner);
  duel.turnOwner = nextPlayerId;
  duel.turnNumber += 1;

  const nextPlayer = duel.players[nextPlayerId];
  nextPlayer.maxMana = Math.min(10, nextPlayer.maxMana + 1);
  nextPlayer.mana = nextPlayer.maxMana;

  // Draw a card for the next player (handles reshuffle via discard pile)
  drawCardForPlayer(nextPlayer);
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

function playCard(duel, userId, cardIndex) {
  if (!duel) return { ok: false };
  if (duel.phase === 'toss') return { ok: false };
  if (duel.turnOwner !== userId) return { ok: false };

  const player = duel.players[userId];
  if (!player) return { ok: false };

  if (!Number.isInteger(cardIndex) || cardIndex < 0 || cardIndex >= player.hand.length) {
    return { ok: false };
  }
  const card = player.hand[cardIndex];
  if (player.mana < card.manaCost) return { ok: false };

  const effectHandler = Object.prototype.hasOwnProperty.call(CARD_EFFECTS, card.effectType)
    ? CARD_EFFECTS[card.effectType]
    : null;
  if (!effectHandler) return { ok: false };

  // Deduct mana, remove card from hand
  player.mana -= card.manaCost;
  player.hand.splice(cardIndex, 1);
  player.discardPile.push(card);

  // Find opponent
  const opponentId = duel.playerIds.find(id => id !== userId);
  const opponent = duel.players[opponentId];

  // Apply card effect
  effectHandler(card, player, opponent);

  const playedCard = { ...card };

  // Check win condition
  if (opponent.hp <= 0) {
    return { ok: true, winnerId: player.userId, card: playedCard };
  }

  // Auto end turn if active player has no playable cards
  checkAndAutoPass(duel);
  return { ok: true, winnerId: null, card: playedCard };
}

function endTurn(duel, userId) {
  if (!duel) return false;
  if (duel.phase === 'toss') return false;
  if (duel.turnOwner !== userId) return false;

  advanceTurn(duel);
  checkAndAutoPass(duel);
  return true;
}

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

  const phase = duel.phase || 'play';
  const myPick = duel.toss && duel.toss.picks && Object.prototype.hasOwnProperty.call(duel.toss.picks, viewerId)
    ? duel.toss.picks[viewerId]
    : null;
  const remainingMs = phase === 'toss' && duel.toss && duel.toss.endsAt
    ? Math.max(0, duel.toss.endsAt - Date.now())
    : 0;

  return {
    roomId: duel.roomId,
    phase,
    turnOwner: duel.turnOwner,
    turnNumber: duel.turnNumber,
    playerIds: [...duel.playerIds],
    players,
    toss: {
      myPick,
      remainingMs
    }
  };
}

module.exports = {
  shuffleDeck,
  shuffleArray,
  advanceTurn,
  drawCardForPlayer,
  hasPlayableCard,
  checkAndAutoPass,
  getPlayerView,
  createPlayer,
  createDuel,
  playCard,
  endTurn
};
