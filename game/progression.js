const WIN_TROPHIES = 30;
const LOSS_TROPHIES = 20;
const WIN_GOLD = 50;
const WIN_CARD_COPIES = 4;

const MAX_CARD_LEVEL = 5;
const LEVEL_BONUS_RATE = 0.08;
const UPGRADABLE_EFFECTS = new Set(['DAMAGE', 'HEAL', 'SHIELD', 'PIERCE', 'DRAIN', 'BURN']);
const UPGRADE_COSTS = {
  2: { copies: 2, gold: 50 },
  3: { copies: 4, gold: 150 },
  4: { copies: 10, gold: 400 },
  5: { copies: 20, gold: 1000 }
};

function calculateTrophies(winnerTrophies, loserTrophies) {
  const safeLoser = Math.max(0, Number(loserTrophies) || 0);
  const actualLoss = Math.min(LOSS_TROPHIES, safeLoser);
  return {
    winnerChange: WIN_TROPHIES,
    loserChange: actualLoss === 0 ? 0 : -actualLoss
  };
}

function isUpgradableCard(card) {
  if (!card) return false;
  return UPGRADABLE_EFFECTS.has(String(card.effectType || '').toUpperCase());
}

function clampCardLevel(level) {
  const n = Math.floor(Number(level) || 1);
  return Math.max(1, Math.min(MAX_CARD_LEVEL, n));
}

function getScaledValue(baseValue, level, effectType) {
  const base = Number(baseValue) || 0;
  if (!UPGRADABLE_EFFECTS.has(String(effectType || '').toUpperCase())) {
    return base;
  }
  const clamped = clampCardLevel(level);
  if (clamped <= 1) return base;
  return Math.round(base * (1 + LEVEL_BONUS_RATE * (clamped - 1)));
}

function getUpgradeCost(currentLevel) {
  const clamped = clampCardLevel(currentLevel);
  if (clamped >= MAX_CARD_LEVEL) return null;
  const cost = UPGRADE_COSTS[clamped + 1];
  return cost ? { ...cost } : null;
}

function applyCardLevel(card, level = 1) {
  const clamped = isUpgradableCard(card) ? clampCardLevel(level) : 1;
  return {
    ...card,
    level: clamped,
    baseValue: card.value,
    value: getScaledValue(card.value, clamped, card.effectType)
  };
}

function pickWinCardCopies(unlockedCards, rng = Math.random) {
  const pool = (Array.isArray(unlockedCards) ? unlockedCards : []).filter(isUpgradableCard);
  if (pool.length === 0) return [];
  if (pool.length === 1) {
    return [{ cardId: pool[0].id, name: pool[0].name, copies: WIN_CARD_COPIES }];
  }

  const copy = pool.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  const each = Math.floor(WIN_CARD_COPIES / 2);
  return [
    { cardId: copy[0].id, name: copy[0].name, copies: each },
    { cardId: copy[1].id, name: copy[1].name, copies: WIN_CARD_COPIES - each }
  ];
}

module.exports = {
  WIN_TROPHIES,
  LOSS_TROPHIES,
  WIN_GOLD,
  WIN_CARD_COPIES,
  MAX_CARD_LEVEL,
  LEVEL_BONUS_RATE,
  UPGRADABLE_EFFECTS,
  UPGRADE_COSTS,
  calculateTrophies,
  isUpgradableCard,
  clampCardLevel,
  getScaledValue,
  getUpgradeCost,
  applyCardLevel,
  pickWinCardCopies
};
