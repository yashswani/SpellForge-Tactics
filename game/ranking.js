const RANK_TIERS = [
  { minTrophies: 1200, title: 'Grand Arcane' },
  { minTrophies: 1000, title: 'Archmage' },
  { minTrophies: 700, title: 'Battlemage' },
  { minTrophies: 400, title: 'Spellbinder' },
  { minTrophies: 200, title: 'Adept' },
  { minTrophies: 0, title: 'Apprentice' }
];

function getWinRate(wins, losses) {
  const safeWins = Math.max(0, Number(wins) || 0);
  const safeLosses = Math.max(0, Number(losses) || 0);
  const total = safeWins + safeLosses;
  if (total === 0) return 0;
  return Math.round((safeWins / total) * 100);
}

function getRankTitle(trophies) {
  const safeTrophies = Math.max(0, Number(trophies) || 0);
  for (const tier of RANK_TIERS) {
    if (safeTrophies >= tier.minTrophies) {
      return tier.title;
    }
  }
  return 'Apprentice';
}

module.exports = {
  RANK_TIERS,
  getWinRate,
  getRankTitle
};
