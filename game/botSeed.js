const { BOTS: PRACTICE_BOTS } = require('./bots');
const { WIN_GOLD, MAX_CARD_LEVEL, calculateTrophies, isUpgradableCard } = require('./progression');
const { pickBotDeck, validateDeckIds } = require('./deck');

const BOT_COUNT = 40;
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

const FORBIDDEN_NAMES = new Set([
  'yashi',
  ...PRACTICE_BOTS.map((b) => b.username.toLowerCase())
]);

const BOT_USERNAMES = [
  'AshVortex',
  'FrostFury',
  'EmberKestrel',
  'NightGlyph',
  'StormRuk',
  'DuskWarden',
  'CinderHex',
  'TideDrifter',
  'StonePyke',
  'VoltMoth',
  'RimeFang',
  'PyreLoom',
  'GaleHound',
  'MossKnuckle',
  'RuneSable',
  'CragShade',
  'LuxBramble',
  'MireCoyote',
  'ZenithCrow',
  'ThornVesper',
  'DriftSpark',
  'KelpHunter',
  'FlintMink',
  'OnyxWren',
  'BrimStag',
  'SleetFox',
  'QuarryRook',
  'VesperGloom',
  'DuneJackal',
  'SporeKnight',
  'CobaltLynx',
  'EchoProwl',
  'FeralPrism',
  'BorealWolf',
  'KestrelEdge',
  'GritTalon',
  'HazeRunner',
  'IronBracken',
  'NoxFlicker',
  'PulseDagger'
];

const BACKUP_USERNAMES = [
  'CopperFable',
  'TundraPike',
  'ShaleCrest',
  'GlowBadger',
  'RiftRaven',
  'FrostMuzzle',
  'SlateOtter',
  'MurkStalker',
  'CrestViper',
  'TarnWisp',
  'SootLark',
  'BoughCinder'
];

function createSeededRng(seed = 20261230) {
  let s = seed >>> 0;
  return function rng() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 0x100000000;
  };
}

function isValidBotUsername(name) {
  if (typeof name !== 'string') return false;
  const trimmed = name.trim();
  if (trimmed.length < 3 || trimmed.length > 20) return false;
  const lower = trimmed.toLowerCase();
  if (lower.includes('bot') || lower.includes('ai')) return false;
  if (FORBIDDEN_NAMES.has(lower)) return false;
  return true;
}

function pickCardLevelForTrophies(bestTrophies, card, rng) {
  if (!isUpgradableCard(card)) return 1;
  let base = 1;
  if (bestTrophies >= 1100) base = 4;
  else if (bestTrophies >= 800) base = 3;
  else if (bestTrophies >= 450) base = 2;
  else base = 1;

  const bump = rng() < 0.45 ? 1 : 0;
  return Math.max(1, Math.min(MAX_CARD_LEVEL, base + bump));
}

function generateRankedBots({
  rng = Math.random,
  now = Date.now(),
  matchCount = 1220
} = {}) {
  const bots = BOT_USERNAMES.slice(0, BOT_COUNT).map((username, index) => {
    // Skewed skill curve so more players cluster at lower trophies while elites reach ~1200-1300
    const u = rng();
    const skill = Number((0.05 + Math.pow(u, 1.8) * 0.95).toFixed(4));
    return {
      index,
      username,
      skill,
      trophies: 0,
      best_trophies: 0,
      wins: 0,
      losses: 0,
      gold: 0,
      deck: [],
      cards: []
    };
  });

  const matches = [];
  const startMs = now - THIRTY_DAYS_MS;

  for (let m = 0; m < matchCount; m++) {
    // Sort by current trophies so only bots with close trophies match up
    const ordered = bots.slice().sort((a, b) => a.trophies - b.trophies || a.index - b.index);

    // Bias match activity slightly toward mid/top tiers so leaders climb to ~1200-1300
    const pickIdx = Math.min(
      ordered.length - 1,
      Math.floor(Math.pow(rng(), 0.55) * ordered.length)
    );
    const botA = ordered[pickIdx];

    const candidates = [];
    for (let j = 0; j < ordered.length; j++) {
      if (j === pickIdx) continue;
      if (Math.abs(ordered[j].trophies - botA.trophies) <= 180) {
        candidates.push(ordered[j]);
      }
    }
    const botB = candidates.length > 0
      ? candidates[Math.floor(rng() * candidates.length)]
      : ordered[pickIdx === ordered.length - 1 ? pickIdx - 1 : pickIdx + 1];

    // Logistic skill-weighted win probability
    const winProbA = 1 / (1 + Math.exp(-10 * (botA.skill - botB.skill)));
    const aWins = rng() < winProbA;
    const winner = aWins ? botA : botB;
    const loser = aWins ? botB : botA;

    const { winnerChange, loserChange } = calculateTrophies(winner.trophies, loser.trophies);
    winner.wins += 1;
    winner.trophies += winnerChange;
    if (winner.trophies > winner.best_trophies) {
      winner.best_trophies = winner.trophies;
    }
    winner.gold += WIN_GOLD;

    loser.losses += 1;
    loser.trophies += loserChange;

    const progress = (m + 0.5) / matchCount;
    const playedAtMs = Math.floor(startMs + progress * (THIRTY_DAYS_MS - 60000));
    const turnsPlayed = 4 + Math.floor(rng() * 14);

    matches.push({
      winnerIndex: winner.index,
      loserIndex: loser.index,
      turns_played: turnsPlayed,
      winner_trophy_change: winnerChange,
      loser_trophy_change: loserChange,
      played_at: new Date(playedAtMs).toISOString()
    });
  }

  for (const bot of bots) {
    const deck = pickBotDeck(bot.best_trophies, rng, 1);
    const validation = validateDeckIds(deck.map((c) => c.id), bot.best_trophies);
    const validDeck = validation.ok ? validation.cards : deck;
    bot.deck = validDeck;
    bot.cards = validDeck.map((card) => ({
      card_id: card.id,
      level: pickCardLevelForTrophies(bot.best_trophies, card, rng),
      copies: Math.floor(rng() * 6),
      in_deck: true
    }));
  }

  return { bots, matches };
}

function summarizeSpread(bots) {
  const buckets = [
    { label: '0-199', min: 0, max: 199, count: 0 },
    { label: '200-399', min: 200, max: 399, count: 0 },
    { label: '400-599', min: 400, max: 599, count: 0 },
    { label: '600-799', min: 600, max: 799, count: 0 },
    { label: '800-999', min: 800, max: 999, count: 0 },
    { label: '1000-1199', min: 1000, max: 1199, count: 0 },
    { label: '1200+', min: 1200, max: Infinity, count: 0 }
  ];
  for (const bot of bots) {
    const bucket = buckets.find((b) => bot.trophies >= b.min && bot.trophies <= b.max);
    if (bucket) bucket.count += 1;
  }
  return buckets;
}

module.exports = {
  BOT_COUNT,
  BOT_USERNAMES,
  BACKUP_USERNAMES,
  createSeededRng,
  isValidBotUsername,
  generateRankedBots,
  summarizeSpread
};
