const WIN_TROPHIES = 30;
const LOSS_TROPHIES = 20;
const WIN_GOLD = 50;

function calculateTrophies(winnerTrophies, loserTrophies) {
  const safeLoser = Math.max(0, Number(loserTrophies) || 0);
  const actualLoss = Math.min(LOSS_TROPHIES, safeLoser);
  return {
    winnerChange: WIN_TROPHIES,
    loserChange: actualLoss === 0 ? 0 : -actualLoss
  };
}

module.exports = {
  WIN_TROPHIES,
  LOSS_TROPHIES,
  WIN_GOLD,
  calculateTrophies
};
