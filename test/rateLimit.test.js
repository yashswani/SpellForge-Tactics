const test = require('node:test');
const assert = require('node:assert/strict');
const {
  LOGIN_ID_LIMIT,
  LOGIN_IP_LIMIT,
  REGISTER_IP_LIMIT,
  SOCKET_EVENT_LIMIT,
  normalizeIdentifier,
  createRateLimiter
} = require('../middleware/rateLimit');

test('rate limiter enforces max within window and resets after expiry', () => {
  let now = 1000;
  const limiter = createRateLimiter({ max: 3, windowMs: 10_000, now: () => now });

  assert.equal(limiter.consume('a').allowed, true);
  assert.equal(limiter.consume('a').allowed, true);
  assert.equal(limiter.consume('a').allowed, true);
  assert.equal(limiter.isLimited('a'), true);

  const blocked = limiter.consume('a');
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.ok(blocked.retryAfterSeconds > 0);

  now += 10_000;
  assert.equal(limiter.isLimited('a'), false);
  assert.equal(limiter.consume('a').allowed, true);
});

test('prune removes expired entries and reset clears only the targeted key', () => {
  let now = 0;
  const limiter = createRateLimiter({ max: 2, windowMs: 5000, now: () => now });

  limiter.hit('1.2.3.4:alice');
  limiter.hit('1.2.3.4:bob');
  assert.equal(limiter.size(), 2);

  limiter.reset('1.2.3.4:alice');
  assert.equal(limiter.size(), 1);
  assert.equal(limiter.isLimited('1.2.3.4:alice'), false);

  now = 6000;
  limiter.prune();
  assert.equal(limiter.size(), 0);
});

test('login failure limits clear per identifier without resetting IP total', () => {
  let now = 0;
  const idLimiter = createRateLimiter({ ...LOGIN_ID_LIMIT, now: () => now });
  const ipLimiter = createRateLimiter({ ...LOGIN_IP_LIMIT, now: () => now });

  for (let i = 0; i < 10; i++) {
    idLimiter.hit('10.0.0.1:player');
    ipLimiter.hit('10.0.0.1');
  }
  assert.equal(idLimiter.isLimited('10.0.0.1:player'), true);
  assert.equal(ipLimiter.isLimited('10.0.0.1'), false);

  idLimiter.reset('10.0.0.1:player');
  assert.equal(idLimiter.isLimited('10.0.0.1:player'), false);

  for (let i = 0; i < 40; i++) {
    ipLimiter.hit('10.0.0.1');
  }
  assert.equal(ipLimiter.isLimited('10.0.0.1'), true);
});

test('registration, socket limits, and identifier normalization match requirements', () => {
  assert.deepEqual(LOGIN_ID_LIMIT, { max: 10, windowMs: 15 * 60 * 1000 });
  assert.deepEqual(LOGIN_IP_LIMIT, { max: 50, windowMs: 15 * 60 * 1000 });
  assert.deepEqual(REGISTER_IP_LIMIT, { max: 5, windowMs: 60 * 60 * 1000 });
  assert.deepEqual(SOCKET_EVENT_LIMIT, { max: 20, windowMs: 5 * 1000 });
  assert.equal(normalizeIdentifier('  Alice@Example.COM '), 'alice@example.com');

  let now = 0;
  const socketLimiter = createRateLimiter({ ...SOCKET_EVENT_LIMIT, now: () => now });
  for (let i = 0; i < 20; i++) {
    assert.equal(socketLimiter.consume('user-1').allowed, true);
  }
  assert.equal(socketLimiter.consume('user-1').allowed, false);
  assert.equal(socketLimiter.consume('user-2').allowed, true);

  now = 5000;
  assert.equal(socketLimiter.consume('user-1').allowed, true);
});
