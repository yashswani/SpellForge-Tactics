const RUNES = ['FIRE', 'AIR', 'EARTH', 'WATER', 'AETHER'];

const BEATS = {
  FIRE: ['AIR', 'EARTH'],
  AIR: ['EARTH', 'WATER'],
  EARTH: ['WATER', 'AETHER'],
  WATER: ['AETHER', 'FIRE'],
  AETHER: ['FIRE', 'AIR']
};

const TOSS_DURATION_MS = 10000;
const TOSS_REVEAL_MS = 2500;

function isValidRune(rune) {
  return typeof rune === 'string' && RUNES.includes(rune);
}

function pickRandomRune(rng = Math.random) {
  const idx = Math.min(RUNES.length - 1, Math.floor(rng() * RUNES.length));
  return RUNES[idx];
}

function resolveToss(player1Id, player2Id, rune1, rune2, trophies1 = 0, trophies2 = 0, rng = Math.random) {
  const i1 = RUNES.indexOf(rune1);
  const i2 = RUNES.indexOf(rune2);
  if (i1 === -1 || i2 === -1) {
    throw new Error('Invalid rune in toss');
  }

  const diff = (i2 - i1 + RUNES.length) % RUNES.length;
  if (diff === 1 || diff === 2) {
    return { winnerId: player1Id, reason: 'rune' };
  }
  if (diff === 3 || diff === 4) {
    return { winnerId: player2Id, reason: 'rune' };
  }

  const t1 = Number(trophies1) || 0;
  const t2 = Number(trophies2) || 0;
  if (t1 > t2) {
    return { winnerId: player1Id, reason: 'trophies' };
  }
  if (t2 > t1) {
    return { winnerId: player2Id, reason: 'trophies' };
  }

  return {
    winnerId: rng() < 0.5 ? player1Id : player2Id,
    reason: 'random'
  };
}

module.exports = {
  RUNES,
  BEATS,
  TOSS_DURATION_MS,
  TOSS_REVEAL_MS,
  isValidRune,
  pickRandomRune,
  resolveToss
};
