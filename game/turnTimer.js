const TURN_DURATION_MS = 30000;
const TURN_WARNING_MS = 10000;
const MAX_CONSECUTIVE_TIMEOUTS = 3;

function getRemainingMs(deadlineMs, now = Date.now()) {
  if (!Number.isFinite(deadlineMs)) return 0;
  return Math.max(0, Math.round(deadlineMs - now));
}

function isWarningPhase(remainingMs) {
  return remainingMs > 0 && remainingMs <= TURN_WARNING_MS;
}

function isStaleTimer(duel, expectedTurnNumber, expectedTurnOwner) {
  if (!duel) return true;
  if (duel.phase !== 'play') return true;
  if (duel.turnNumber !== expectedTurnNumber) return true;
  if (duel.turnOwner !== expectedTurnOwner) return true;
  return false;
}

function recordTimeout(streakMap, key) {
  const next = (streakMap.get(key) || 0) + 1;
  streakMap.set(key, next);
  return {
    count: next,
    forfeited: next >= MAX_CONSECUTIVE_TIMEOUTS
  };
}

function resetTimeout(streakMap, key) {
  streakMap.set(key, 0);
}

module.exports = {
  TURN_DURATION_MS,
  TURN_WARNING_MS,
  MAX_CONSECUTIVE_TIMEOUTS,
  getRemainingMs,
  isWarningPhase,
  isStaleTimer,
  recordTimeout,
  resetTimeout
};
