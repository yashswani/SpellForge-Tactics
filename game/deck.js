const { ALL_CARDS, DEFAULT_DECK, getUnlockedCards } = require('./cards');

const DECK_SIZE = 8;
const DAMAGING_EFFECTS = new Set(['DAMAGE', 'PIERCE', 'DRAIN', 'BURN']);
const CARD_BY_ID = new Map(ALL_CARDS.map((card) => [card.id, card]));

function cloneCard(card) {
  return { ...card };
}

function validateDeckIds(cardIds, bestTrophies = 0) {
  if (!Array.isArray(cardIds)) {
    return { ok: false, error: 'Deck must be a list of 8 card IDs.' };
  }
  if (cardIds.length !== DECK_SIZE) {
    return { ok: false, error: `Deck must contain exactly ${DECK_SIZE} cards.` };
  }

  const safeBest = Number(bestTrophies) || 0;
  const seen = new Set();
  const cards = [];

  for (const rawId of cardIds) {
    if (!Number.isInteger(rawId)) {
      return { ok: false, error: 'Every card ID must be an integer.' };
    }
    if (seen.has(rawId)) {
      return { ok: false, error: 'Deck cannot contain duplicate cards.' };
    }
    const card = CARD_BY_ID.get(rawId);
    if (!card) {
      return { ok: false, error: `Card ID ${rawId} does not exist.` };
    }
    if (card.unlockTrophies > safeBest) {
      return { ok: false, error: `${card.name} requires ${card.unlockTrophies} best trophies.` };
    }
    seen.add(rawId);
    cards.push(cloneCard(card));
  }

  return { ok: true, cards };
}

function resolveDeck(cardIds, bestTrophies = 0) {
  const result = validateDeckIds(cardIds, bestTrophies);
  if (result.ok) {
    return result.cards;
  }
  return DEFAULT_DECK.map(cloneCard);
}

function shuffleWithRng(items, rng) {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pickBotDeck(bestTrophies = 0, rng = Math.random) {
  const unlocked = getUnlockedCards(bestTrophies);
  if (unlocked.length < DECK_SIZE) {
    return DEFAULT_DECK.map(cloneCard);
  }

  const damagingPool = shuffleWithRng(
    unlocked.filter((card) => DAMAGING_EFFECTS.has(card.effectType)),
    rng
  );
  const chosen = damagingPool.slice(0, Math.min(4, damagingPool.length));
  const chosenIds = new Set(chosen.map((card) => card.id));

  const remainingPool = shuffleWithRng(
    unlocked.filter((card) => !chosenIds.has(card.id)),
    rng
  );
  for (const card of remainingPool) {
    if (chosen.length >= DECK_SIZE) break;
    chosen.push(card);
  }

  return shuffleWithRng(chosen, rng).map(cloneCard);
}

function getAverageMana(cards) {
  if (!Array.isArray(cards) || cards.length === 0) return 0;
  const total = cards.reduce((sum, card) => sum + (Number(card.manaCost) || 0), 0);
  return Math.round((total / cards.length) * 10) / 10;
}

module.exports = {
  DECK_SIZE,
  DAMAGING_EFFECTS,
  validateDeckIds,
  resolveDeck,
  pickBotDeck,
  getAverageMana
};
