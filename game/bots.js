const BOTS = [
  { key: 'yashswani', username: 'Yashswani', style: 'trickster' },
  { key: 'aggressor', username: 'Aggressor', style: 'aggressor' },
  { key: 'guardian', username: 'Guardian', style: 'guardian' },
  { key: 'healer', username: 'Healer', style: 'healer' }
];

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
    allowed.push({ index, card });
  }

  if (allowed.length === 0) return null;

  // Always play a lethal card if one is affordable
  const lethalCards = allowed.filter(
    item => item.card.effectType === 'DAMAGE' && item.card.value >= opponent.hp + opponent.shield
  );
  if (lethalCards.length > 0) {
    return findHighestValue(lethalCards);
  }

  const damageCards = allowed.filter(item => item.card.effectType === 'DAMAGE');
  const shieldCards = allowed.filter(item => item.card.effectType === 'SHIELD');
  const healCards = allowed.filter(item => item.card.effectType === 'HEAL');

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
    if (damageCards.length > 0) {
      return findHighestValue(damageCards);
    }
    return findHighestValue(allowed);
  }

  if (style === 'guardian') {
    if (bot.shield < 30 && shieldCards.length > 0) {
      return findHighestValue(shieldCards);
    }
    if (damageCards.length > 0) {
      return findHighestValue(damageCards);
    }
    return findHighestValue(allowed);
  }

  if (style === 'healer') {
    if (bot.maxHp - bot.hp >= 25 && healCards.length > 0) {
      return findHighestValue(healCards);
    }
    if (damageCards.length > 0) {
      return findHighestValue(damageCards);
    }
    return findHighestValue(allowed);
  }

  return chooseRandom(allowed, rng);
}

module.exports = {
  BOTS,
  chooseCard
};
