const LOGIN_ID_LIMIT = { max: 10, windowMs: 15 * 60 * 1000 };
const LOGIN_IP_LIMIT = { max: 50, windowMs: 15 * 60 * 1000 };
const REGISTER_IP_LIMIT = { max: 5, windowMs: 60 * 60 * 1000 };
const SOCKET_EVENT_LIMIT = { max: 20, windowMs: 5 * 1000 };

function normalizeIdentifier(identifier) {
  return typeof identifier === 'string' ? identifier.trim().toLowerCase() : '';
}

function createRateLimiter({ max, windowMs, now = () => Date.now(), pruneEvery = 200 } = {}) {
  const entries = new Map();
  let opsSincePrune = 0;

  function prune(currentTime = now()) {
    for (const [key, entry] of entries) {
      if (entry.resetAt <= currentTime) {
        entries.delete(key);
      }
    }
    opsSincePrune = 0;
  }

  function maybePrune(currentTime) {
    opsSincePrune += 1;
    if (opsSincePrune >= pruneEvery) {
      prune(currentTime);
    }
  }

  function getActiveEntry(key, currentTime) {
    const entry = entries.get(key);
    if (!entry) return null;
    if (entry.resetAt <= currentTime) {
      entries.delete(key);
      return null;
    }
    return entry;
  }

  function isLimited(key) {
    const currentTime = now();
    maybePrune(currentTime);
    const entry = getActiveEntry(key, currentTime);
    return Boolean(entry && entry.count >= max);
  }

  function hit(key) {
    const currentTime = now();
    maybePrune(currentTime);
    let entry = getActiveEntry(key, currentTime);
    if (!entry) {
      entry = { count: 0, resetAt: currentTime + windowMs };
      entries.set(key, entry);
    }
    entry.count += 1;
    const remaining = Math.max(0, max - entry.count);
    const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - currentTime) / 1000));
    return {
      allowed: entry.count <= max,
      remaining,
      retryAfterSeconds
    };
  }

  function consume(key) {
    const currentTime = now();
    maybePrune(currentTime);
    const entry = getActiveEntry(key, currentTime);
    if (entry && entry.count >= max) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - currentTime) / 1000))
      };
    }
    return hit(key);
  }

  function reset(key) {
    entries.delete(key);
  }

  function size() {
    return entries.size;
  }

  return {
    isLimited,
    hit,
    consume,
    reset,
    prune,
    size
  };
}

module.exports = {
  LOGIN_ID_LIMIT,
  LOGIN_IP_LIMIT,
  REGISTER_IP_LIMIT,
  SOCKET_EVENT_LIMIT,
  normalizeIdentifier,
  createRateLimiter
};
