const INITIAL_TROPHY_WINDOW = 100;
const WINDOW_STEP = 100;
const WINDOW_STEP_MS = 3000;
const BOT_FALLBACK_MS = 10000;
const RANKED_BOT_MIN_DELAY_MS = 900;
const RANKED_BOT_MAX_DELAY_MS = 2500;

function getTrophyWindow(waitedMs) {
  const safeMs = Math.max(0, Number(waitedMs) || 0);
  const steps = Math.floor(safeMs / WINDOW_STEP_MS);
  return INITIAL_TROPHY_WINDOW + steps * WINDOW_STEP;
}

function canMatchHumans(entryA, entryB, now = Date.now()) {
  if (!entryA || !entryB) return false;
  if (entryA.userId === entryB.userId) return false;
  if (entryA.socketId && entryB.socketId && entryA.socketId === entryB.socketId) return false;
  const windowA = getTrophyWindow(now - entryA.joinedAt);
  const windowB = getTrophyWindow(now - entryB.joinedAt);
  const allowed = Math.max(windowA, windowB);
  return Math.abs(entryA.trophies - entryB.trophies) <= allowed;
}

function findHumanPair(queue, now = Date.now()) {
  if (!Array.isArray(queue) || queue.length < 2) return null;

  let bestPair = null;
  let bestDiff = Infinity;

  for (let i = 0; i < queue.length; i++) {
    for (let j = i + 1; j < queue.length; j++) {
      const a = queue[i];
      const b = queue[j];
      if (!canMatchHumans(a, b, now)) continue;
      const diff = Math.abs(a.trophies - b.trophies);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestPair = [a, b];
      }
    }
  }

  return bestPair;
}

function isEligibleForBotFallback(entry, now = Date.now()) {
  if (!entry) return false;
  return now - entry.joinedAt >= BOT_FALLBACK_MS;
}

function pickClosestBot(targetTrophies, bots, busyBotIds = new Set(), rng = Math.random) {
  if (!Array.isArray(bots) || bots.length === 0) return null;
  const available = bots.filter((bot) => bot && !busyBotIds.has(bot.id));
  if (available.length === 0) return null;

  const target = Number(targetTrophies) || 0;
  const scored = available
    .map((bot) => ({ bot, diff: Math.abs((Number(bot.trophies) || 0) - target) }))
    .sort((a, b) => a.diff - b.diff);

  const minDiff = scored[0].diff;
  const pool = scored.filter((item, idx) => item.diff <= minDiff + 50 && idx < 5);
  const pickIdx = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
  return pool[pickIdx].bot;
}

function getBotTurnDelayMs(isRankedBot, rng = Math.random) {
  if (!isRankedBot) return RANKED_BOT_MIN_DELAY_MS;
  const span = RANKED_BOT_MAX_DELAY_MS - RANKED_BOT_MIN_DELAY_MS;
  return Math.round(RANKED_BOT_MIN_DELAY_MS + rng() * span);
}

module.exports = {
  INITIAL_TROPHY_WINDOW,
  WINDOW_STEP,
  WINDOW_STEP_MS,
  BOT_FALLBACK_MS,
  RANKED_BOT_MIN_DELAY_MS,
  RANKED_BOT_MAX_DELAY_MS,
  getTrophyWindow,
  canMatchHumans,
  findHumanPair,
  isEligibleForBotFallback,
  pickClosestBot,
  getBotTurnDelayMs
};
