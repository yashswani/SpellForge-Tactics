const BOTS = [
  { key: 'yashswani', username: 'Yashswani', style: 'trickster' },
  { key: 'aggressor', username: 'Aggressor', style: 'aggressor' },
  { key: 'guardian', username: 'Guardian', style: 'guardian' },
  { key: 'healer', username: 'Healer', style: 'healer' }
];

const OFFENSIVE_TYPES = new Set(['DAMAGE', 'PIERCE', 'DRAIN', 'BURN']);
const HEAL_TYPES = new Set(['HEAL', 'DRAIN']);

function findHighestValue(cards) {
  let best = cards[0];
  for (let i = 1; i < cards.length; i++) {
    if (cards[i].card.value > best.card.value) {
      best = cards[i];
    }
  }
  return best.index;
}

function chooseRandom(cards, rng) {
  const pick = Math.min(cards.length - 1, Math.floor(rng() * cards.length));
  return cards[pick].index;
}

function isLethal(card, opponent) {
  if (card.effectType === 'PIERCE') {
    return card.value >= opponent.hp;
  }
  if (card.effectType === 'DAMAGE' || card.effectType === 'DRAIN') {
    return card.value >= opponent.hp + opponent.shield;
  }
  return false;
}

function chooseCard(duel, botId, rng = Math.random) {
  if (!duel || duel.turnOwner !== botId) return null;

  const bot = duel.players[botId];
  const opponentId = duel.playerIds.find(id => id !== botId);
  const opponent = duel.players[opponentId];
  if (!bot || !opponent) return null;

  const allowed = [];
  for (let index = 0; index < bot.hand.length; index++) {
    const card = bot.hand[index];
    if (card.manaCost > bot.mana) continue;
    if (card.effectType === 'HEAL' && bot.hp >= bot.maxHp) continue;
    if (card.effectType === 'MANA' && (bot.manaCardPlayedThisTurn || bot.mana >= 10)) continue;
    if (card.effectType === 'DRAW' && bot.deck.length === 0 && (!bot.discardPile || bot.discardPile.length === 0)) continue;
    if (card.effectType === 'BURN' && opponent.burn && opponent.burn.damage > card.value && opponent.burn.turnsRemaining >= 3) continue;
    allowed.push({ index, card });
  }

  if (allowed.length === 0) return null;

  // Always play a lethal card if one is affordable
  const lethalCards = allowed.filter(item => isLethal(item.card, opponent));
  if (lethalCards.length > 0) {
    return findHighestValue(lethalCards);
  }

  const offensiveCards = allowed.filter(item => OFFENSIVE_TYPES.has(item.card.effectType));
  const shieldCards = allowed.filter(item => item.card.effectType === 'SHIELD');
  const healCards = allowed.filter(item => HEAL_TYPES.has(item.card.effectType));
  const manaCards = allowed.filter(item => item.card.effectType === 'MANA');
  const drawCards = allowed.filter(item => item.card.effectType === 'DRAW');

  const botEntry =
    BOTS.find(b => `bot:${b.key}` === botId) ||
    BOTS.find(b => b.key === duel.botKey);
  const style = botEntry ? botEntry.style : 'trickster';

  if (style === 'trickster') {
    if (bot.hp <= 40 && healCards.length > 0) {
      return findHighestValue(healCards);
    }
    return chooseRandom(allowed, rng);
  }

  if (style === 'aggressor') {
    if (manaCards.length > 0 && bot.hand.some(c => c.manaCost > bot.mana)) {
      return findHighestValue(manaCards);
    }
    if (offensiveCards.length > 0) {
      return findHighestValue(offensiveCards);
    }
    if (drawCards.length > 0) {
      return findHighestValue(drawCards);
    }
    return findHighestValue(allowed);
  }

  if (style === 'guardian') {
    if (bot.shield < 30 && shieldCards.length > 0) {
      return findHighestValue(shieldCards);
    }
    if (offensiveCards.length > 0) {
      return findHighestValue(offensiveCards);
    }
    return findHighestValue(allowed);
  }

  if (style === 'healer') {
    if (bot.maxHp - bot.hp >= 25 && healCards.length > 0) {
      return findHighestValue(healCards);
    }
    if (offensiveCards.length > 0) {
      return findHighestValue(offensiveCards);
    }
    return findHighestValue(allowed);
  }

  return chooseRandom(allowed, rng);
}

module.exports = {
  BOTS,
  chooseCard
};
