const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateTrophies } = require('../game/progression');
const { validateDeckIds, DAMAGING_EFFECTS } = require('../game/deck');
const { ALL_CARDS } = require('../game/cards');
const {
  BOT_COUNT,
  BOT_USERNAMES,
  BACKUP_USERNAMES,
  createSeededRng,
  isValidBotUsername,
  generateRankedBots,
  summarizeSpread
} = require('../game/botSeed');

const CARD_BY_ID = new Map(ALL_CARDS.map((c) => [c.id, c]));

test('70+ unique valid usernames with no bot/AI/practice/Yashi names', () => {
  assert.equal(BOT_USERNAMES.length, BOT_COUNT);
  const allNames = [...BOT_USERNAMES, ...BACKUP_USERNAMES];
  assert.ok(allNames.length >= 70, `Expected at least 70 names, got ${allNames.length}`);
  const lowerSet = new Set();
  for (const name of allNames) {
    assert.equal(isValidBotUsername(name), true, `Invalid bot name: ${name}`);
    const lower = name.toLowerCase();
    assert.equal(lowerSet.has(lower), false, `Duplicate bot name: ${name}`);
    lowerSet.add(lower);
  }
});

test('generated match history replays to exact trophies, best_trophies, wins, and losses', () => {
  const now = Date.UTC(2026, 11, 30, 12, 0, 0);
  const { bots, matches } = generateRankedBots({ rng: createSeededRng(20261230), now });

  assert.equal(bots.length, 40);
  assert.ok(matches.length >= 400);

  const replay = bots.map(() => ({ trophies: 0, best: 0, wins: 0, losses: 0 }));
  let prevMs = 0;
  const minAllowedMs = now - 30 * 24 * 60 * 60 * 1000;

  for (const match of matches) {
    const ms = Date.parse(match.played_at);
    assert.ok(ms >= minAllowedMs && ms <= now, 'played_at outside 30-day window');
    assert.ok(ms >= prevMs, 'matches must be chronological');
    prevMs = ms;
    assert.ok(Number.isInteger(match.turns_played) && match.turns_played >= 4);

    const w = replay[match.winnerIndex];
    const l = replay[match.loserIndex];
    const { winnerChange, loserChange } = calculateTrophies(w.trophies, l.trophies);
    assert.equal(match.winner_trophy_change, winnerChange);
    assert.equal(match.loser_trophy_change, loserChange);

    w.wins += 1;
    w.trophies += winnerChange;
    if (w.trophies > w.best) w.best = w.trophies;

    l.losses += 1;
    l.trophies += loserChange;
    assert.ok(l.trophies >= 0);
  }

  for (let i = 0; i < bots.length; i++) {
    assert.equal(bots[i].trophies, replay[i].trophies);
    assert.equal(bots[i].best_trophies, replay[i].best);
    assert.equal(bots[i].wins, replay[i].wins);
    assert.equal(bots[i].losses, replay[i].losses);
    assert.ok(bots[i].trophies >= 0);
  }

  const spread = summarizeSpread(bots);
  const lowEnd = spread[0].count + spread[1].count;
  const highEnd = spread[5].count + spread[6].count;
  assert.ok(lowEnd >= highEnd, `Expected more bots at low end than high end: ${JSON.stringify(spread)}`);
});

test('every bot has a valid 8-card deck for its best_trophies with at least 4 damaging cards', () => {
  const { bots } = generateRankedBots({ rng: createSeededRng(99) });
  for (const bot of bots) {
    const ids = bot.cards.map((c) => c.card_id);
    const val = validateDeckIds(ids, bot.best_trophies);
    assert.equal(val.ok, true, `Invalid deck for ${bot.username}: ${val.error}`);
    const damagingCount = ids.filter((id) => DAMAGING_EFFECTS.has(CARD_BY_ID.get(id).effectType)).length;
    assert.ok(damagingCount >= 4, `Bot ${bot.username} has only ${damagingCount} damaging cards`);
    for (const c of bot.cards) {
      assert.equal(c.in_deck, true);
      assert.ok(c.level >= 1 && c.level <= 5);
    }
  }
});

test('every bot deck passes validateDeckIds when its own card ids are unlocked', () => {
  const { bots } = generateRankedBots({ rng: createSeededRng(20261230) });
  for (const bot of bots) {
    const ids = bot.cards.map((c) => c.card_id);
    const val = validateDeckIds(ids, bot.best_trophies, ids);
    assert.equal(val.ok, true, `Expected valid deck for ${bot.username}: ${val.error}`);
  }
});
