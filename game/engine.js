const { DEFAULT_DECK } = require('./cards');

const SUDDEN_DEATH_TURN = 40;
const SUDDEN_DEATH_BASE_DAMAGE = 5;
const SUDDEN_DEATH_STEP_DAMAGE = 5;
const SUDDEN_DEATH_STEP_TURNS = 2;

function getSuddenDeathDamage(turnNumber) {
  if (!Number.isFinite(turnNumber) || turnNumber < SUDDEN_DEATH_TURN) {
    return 0;
  }
  return SUDDEN_DEATH_BASE_DAMAGE + Math.floor((turnNumber - SUDDEN_DEATH_TURN) / SUDDEN_DEATH_STEP_TURNS) * SUDDEN_DEATH_STEP_DAMAGE;
}

function applyDamageWithShield(target, amount) {
  let dmg = amount;
  if (target.shield > 0) {
    if (target.shield >= dmg) {
      target.shield -= dmg;
      dmg = 0;
    } else {
      dmg -= target.shield;
      target.shield = 0;
    }
  }
  const prevHp = target.hp;
  if (dmg > 0) {
    target.hp = Math.max(0, target.hp - dmg);
  }
  return prevHp - target.hp;
}

const CARD_EFFECTS = {
  DAMAGE(card, player, opponent) {
    applyDamageWithShield(opponent, card.value);
  },
  HEAL(card, player) {
    player.hp = Math.min(player.maxHp, player.hp + card.value);
  },
  SHIELD(card, player) {
    player.shield += card.value;
  },
  PIERCE(card, player, opponent) {
    opponent.hp = Math.max(0, opponent.hp - card.value);
  },
  DRAIN(card, player, opponent) {
    const hpRemoved = applyDamageWithShield(opponent, card.value);
    if (hpRemoved > 0) {
      player.hp = Math.min(player.maxHp, player.hp + hpRemoved);
    }
  },
  BURN(card, player, opponent) {
    const existing = opponent.burn ? opponent.burn.damage : 0;
    opponent.burn = {
      damage: Math.max(existing, card.value),
      turnsRemaining: 3
    };
  },
  DRAW(card, player) {
    for (let i = 0; i < card.value; i++) {
      drawCardForPlayer(player);
    }
  },
  MANA(card, player) {
    player.mana = Math.min(10, player.mana + card.value);
    player.manaCardPlayedThisTurn = true;
  }
};

function shuffleDeck(deck = DEFAULT_DECK, rng = Math.random) {
  const doubled = [...deck, ...deck];
  const cloned = JSON.parse(JSON.stringify(doubled));
  for (let i = cloned.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [cloned[i], cloned[j]] = [cloned[j], cloned[i]];
  }
  return cloned;
}

// Fisher-Yates shuffle without deck doubling - used for reshuffling discard piles
function shuffleArray(arr, rng = Math.random) {
  const cloned = JSON.parse(JSON.stringify(arr));
  for (let i = cloned.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [cloned[i], cloned[j]] = [cloned[j], cloned[i]];
  }
  return cloned;
}

function createPlayer({ userId, username, socketId = null, deck: sourceDeck = DEFAULT_DECK, avatar = null, rng = Math.random }) {
  const deck = shuffleDeck(sourceDeck, rng);
  const hand = deck.splice(0, 3);
  return {
    userId,
    username,
    socketId,
    avatar: avatar ? { robe: avatar.robe, hat: avatar.hat, staff: avatar.staff, aura: avatar.aura } : null,
    hp: 100,
    maxHp: 100,
    shield: 0,
    mana: 1,
    maxMana: 1,
    manaCardPlayedThisTurn: false,
    burn: null,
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

function applyBurn(player) {
  if (!player || !player.burn || player.burn.turnsRemaining <= 0) return false;
  applyDamageWithShield(player, player.burn.damage);
  player.burn.turnsRemaining -= 1;
  if (player.burn.turnsRemaining <= 0) {
    player.burn = null;
  }
  return player.hp <= 0;
}

function advanceTurn(duel) {
  const prevPlayerId = duel.turnOwner;
  const nextPlayerId = duel.playerIds.find(id => id !== prevPlayerId);
  duel.turnOwner = nextPlayerId;
  duel.turnNumber += 1;

  const nextPlayer = duel.players[nextPlayerId];
  nextPlayer.maxMana = Math.min(10, nextPlayer.maxMana + 1);
  nextPlayer.mana = nextPlayer.maxMana;
  nextPlayer.manaCardPlayedThisTurn = false;

  if (applyBurn(nextPlayer)) {
    return prevPlayerId;
  }

  const suddenDeathDamage = getSuddenDeathDamage(duel.turnNumber);
  if (suddenDeathDamage > 0) {
    nextPlayer.hp = Math.max(0, nextPlayer.hp - suddenDeathDamage);
    if (nextPlayer.hp <= 0) {
      return prevPlayerId;
    }
  }

  // Draw a card for the next player (handles reshuffle via discard pile)
  drawCardForPlayer(nextPlayer);
  return null;
}

function hasPlayableCard(player) {
  if (!player || !player.hand || player.hand.length === 0) return false;
  return player.hand.some(card => {
    if (card.manaCost > player.mana) return false;
    if (card.effectType === 'MANA' && player.manaCardPlayedThisTurn) return false;
    return true;
  });
}

function checkAndAutoPass(duel) {
  let skipCount = 0;
  while (!hasPlayableCard(duel.players[duel.turnOwner]) && skipCount < 2) {
    const burnWinnerId = advanceTurn(duel);
    if (burnWinnerId !== null) {
      return burnWinnerId;
    }
    skipCount++;
  }
  return null;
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
  if (card.effectType === 'MANA' && player.manaCardPlayedThisTurn) return { ok: false };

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
  const burnWinnerId = checkAndAutoPass(duel);
  return { ok: true, winnerId: burnWinnerId, card: playedCard };
}

function endTurn(duel, userId) {
  if (!duel) return { ok: false };
  if (duel.phase === 'toss') return { ok: false };
  if (duel.turnOwner !== userId) return { ok: false };

  let winnerId = advanceTurn(duel);
  if (winnerId === null) {
    winnerId = checkAndAutoPass(duel);
  }
  return { ok: true, winnerId };
}

function getPlayerView(duel, viewerId) {
  const players = {};
  for (const id of duel.playerIds) {
    const p = duel.players[id];
    const isViewer = id === viewerId;
    players[id] = {
      userId: p.userId,
      username: p.username,
      avatar: p.avatar ? { robe: p.avatar.robe, hat: p.avatar.hat, staff: p.avatar.staff, aura: p.avatar.aura } : null,
      hp: p.hp,
      maxHp: p.maxHp,
      shield: p.shield,
      mana: p.mana,
      maxMana: p.maxMana,
      burn: p.burn ? { damage: p.burn.damage, turnsRemaining: p.burn.turnsRemaining } : null,
      handCount: p.hand.length,
      deckCount: p.deck.length,
      discardCount: p.discardPile.length,
      hand: isViewer ? p.hand.map(card => ({ ...card })) : [],
      deck: [],
      discardPile: []
    };
  }

  const phase = duel.phase || 'play';
  const viewer = duel.players[viewerId];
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
    manaCardUsed: Boolean(viewer && viewer.manaCardPlayedThisTurn),
    suddenDeathDamage: getSuddenDeathDamage(duel.turnNumber),
    toss: {
      myPick,
      remainingMs
    }
  };
}

module.exports = {
  SUDDEN_DEATH_TURN,
  getSuddenDeathDamage,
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
