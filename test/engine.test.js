const test = require('node:test');
const assert = require('node:assert/strict');
const { DEFAULT_DECK } = require('../game/cards');
const {
  SUDDEN_DEATH_TURN,
  getSuddenDeathDamage,
  shuffleDeck,
  createPlayer,
  createDuel,
  drawCardForPlayer,
  playCard,
  endTurn,
  getPlayerView
} = require('../game/engine');

function makeTestDuel() {
  const p1 = createPlayer({ userId: 1, username: 'alice', socketId: 'sock_1' });
  const p2 = createPlayer({ userId: 2, username: 'bob', socketId: 'sock_2' });
  return createDuel('room_test', p1, p2);
}

test('starting state matches expected defaults', () => {
  const duel = makeTestDuel();

  assert.equal(duel.roomId, 'room_test');
  assert.equal(duel.turnOwner, 1);
  assert.equal(duel.turnNumber, 1);
  assert.deepEqual(duel.playerIds, [1, 2]);

  for (const [id, socketId, username] of [[1, 'sock_1', 'alice'], [2, 'sock_2', 'bob']]) {
    const p = duel.players[id];
    assert.equal(p.userId, id);
    assert.equal(p.username, username);
    assert.equal(p.socketId, socketId);
    assert.equal(p.hp, 100);
    assert.equal(p.maxHp, 100);
    assert.equal(p.shield, 0);
    assert.equal(p.mana, 1);
    assert.equal(p.maxMana, 1);
    assert.equal(p.hand.length, 3);
    assert.equal(p.deck.length, 13);
    assert.deepEqual(p.discardPile, []);
  }

  const bot = createPlayer({ userId: 3, username: 'bot' });
  assert.equal(bot.socketId, null);
});

test('playCard and endTurn reject when it is not your turn without mutating state', () => {
  const duel = makeTestDuel();
  const snapshot = JSON.stringify(duel);

  assert.deepEqual(playCard(duel, 2, 0), { ok: false });
  assert.deepEqual(endTurn(duel, 2), { ok: false });
  assert.equal(JSON.stringify(duel), snapshot);
});

test('playCard rejects when player does not have enough mana without mutating state', () => {
  const duel = makeTestDuel();
  const p1 = duel.players[1];
  p1.mana = 1;
  p1.hand = [{ id: 1, name: 'Fireball', element: 'FIRE', manaCost: 2, effectType: 'DAMAGE', value: 18 }];
  const snapshot = JSON.stringify(duel);

  assert.deepEqual(playCard(duel, 1, 0), { ok: false });
  assert.equal(JSON.stringify(duel), snapshot);
});

test('playCard rejects invalid card indices without mutating state', () => {
  const duel = makeTestDuel();
  const p1 = duel.players[1];
  p1.mana = 5;
  p1.hand = [{ id: 7, name: 'Wind Slash', element: 'AIR', manaCost: 1, effectType: 'DAMAGE', value: 10 }];
  const snapshot = JSON.stringify(duel);

  for (const idx of [-1, 1, 1.5, NaN, '0', null, undefined]) {
    assert.deepEqual(playCard(duel, 1, idx), { ok: false });
  }
  assert.equal(JSON.stringify(duel), snapshot);
});

test('shield absorbs damage fully and partially before hp drops', () => {
  const duel = makeTestDuel();
  duel.phase = 'play';
  const p1 = duel.players[1];
  const p2 = duel.players[2];

  const wind = { id: 7, name: 'Wind Slash', element: 'AIR', manaCost: 1, effectType: 'DAMAGE', value: 10 };
  const fireball = { id: 1, name: 'Fireball', element: 'FIRE', manaCost: 2, effectType: 'DAMAGE', value: 18 };
  p1.mana = 10;
  p1.maxMana = 10;
  p1.hand = [wind, fireball];
  p2.shield = 20;
  p2.hp = 100;

  assert.deepEqual(playCard(duel, 1, 0), { ok: true, winnerId: null, card: wind });
  assert.equal(p2.shield, 10);
  assert.equal(p2.hp, 100);

  assert.deepEqual(playCard(duel, 1, 0), { ok: true, winnerId: null, card: fireball });
  assert.equal(p2.shield, 0);
  assert.equal(p2.hp, 92);
});

test('heal is capped at maxHp', () => {
  const duel = makeTestDuel();
  duel.phase = 'play';
  const p1 = duel.players[1];

  const healCard = { id: 3, name: 'Healing Rain', element: 'WATER', manaCost: 3, effectType: 'HEAL', value: 25 };
  p1.hp = 90;
  p1.maxHp = 100;
  p1.mana = 5;
  p1.hand = [
    healCard,
    { id: 7, name: 'Wind Slash', element: 'AIR', manaCost: 1, effectType: 'DAMAGE', value: 10 }
  ];

  assert.deepEqual(playCard(duel, 1, 0), { ok: true, winnerId: null, card: healCard });
  assert.equal(p1.hp, 100);
});

test('lethal damage returns winnerId without auto-passing the turn', () => {
  const duel = makeTestDuel();
  duel.phase = 'play';
  const p1 = duel.players[1];
  const p2 = duel.players[2];

  const inferno = { id: 2, name: 'Inferno Burst', element: 'FIRE', manaCost: 5, effectType: 'DAMAGE', value: 42 };
  p1.mana = 5;
  p1.hand = [inferno];
  p2.hp = 20;
  p2.shield = 0;

  const result = playCard(duel, 1, 0);
  assert.deepEqual(result, { ok: true, winnerId: 1, card: inferno });
  assert.equal(p2.hp, 0);
  assert.equal(duel.turnOwner, 1);
  assert.equal(duel.turnNumber, 1);
});

test('playCard returns a copy of the played card without aliasing discardPile', () => {
  const duel = makeTestDuel();
  duel.phase = 'play';
  const p1 = duel.players[1];
  const card = { id: 5, name: 'Earthen Rampart', element: 'EARTH', manaCost: 2, effectType: 'SHIELD', value: 20 };
  p1.mana = 5;
  p1.hand = [card];

  const result = playCard(duel, 1, 0);
  assert.equal(result.ok, true);
  assert.deepEqual(result.card, card);
  assert.notEqual(result.card, p1.discardPile[0]);

  result.card.name = 'MUTATED';
  assert.equal(p1.discardPile[0].name, 'Earthen Rampart');
});

test('discard reshuffle preserves all 16 cards', () => {
  const fullDeck = shuffleDeck(DEFAULT_DECK);
  assert.equal(fullDeck.length, 16);

  const player = createPlayer({ userId: 1, username: 'alice' });
  player.discardPile = player.deck.splice(0, player.deck.length);
  assert.equal(player.deck.length, 0);
  assert.equal(player.hand.length, 3);
  assert.equal(player.discardPile.length, 13);

  drawCardForPlayer(player);
  const total = player.hand.length + player.deck.length + player.discardPile.length;
  assert.equal(player.hand.length, 4);
  assert.equal(player.deck.length, 12);
  assert.equal(player.discardPile.length, 0);
  assert.equal(total, 16);
});

test('getPlayerView hides opponent hand, both decks, discard piles, and socketIds without mutating duel', () => {
  const duel = makeTestDuel();
  duel.players[1].discardPile.push({ id: 7, name: 'Wind Slash', element: 'AIR', manaCost: 1, effectType: 'DAMAGE', value: 10 });
  const before = JSON.stringify(duel);

  const view = getPlayerView(duel, 1);
  assert.notEqual(view, duel);
  assert.deepEqual(Object.keys(view).sort(), ['manaCardUsed', 'phase', 'playerIds', 'players', 'roomId', 'suddenDeathDamage', 'toss', 'turnNumber', 'turnOwner']);
  assert.equal(view.manaCardUsed, false);
  assert.equal(view.suddenDeathDamage, 0);
  assert.equal(view.phase, 'toss');
  assert.deepEqual(view.toss, { myPick: null, remainingMs: 0 });

  assert.deepEqual(view.players[1].hand, duel.players[1].hand);
  assert.deepEqual(view.players[2].hand, []);
  assert.deepEqual(view.players[1].deck, []);
  assert.deepEqual(view.players[2].deck, []);
  assert.deepEqual(view.players[1].discardPile, []);
  assert.deepEqual(view.players[2].discardPile, []);
  assert.equal('socketId' in view.players[1], false);
  assert.equal('socketId' in view.players[2], false);
  assert.equal(view.players[1].handCount, duel.players[1].hand.length);
  assert.equal(view.players[1].deckCount, duel.players[1].deck.length);
  assert.equal(view.players[1].discardCount, 1);
  assert.equal(view.players[2].handCount, duel.players[2].hand.length);
  assert.equal(view.players[2].deckCount, duel.players[2].deck.length);
  assert.equal(view.players[2].discardCount, 0);
  assert.equal(view.players[1].burn, null);
  assert.equal(view.players[2].burn, null);

  view.players[1].hand[0].name = 'MUTATED';
  view.playerIds.push(999);
  assert.equal(JSON.stringify(duel), before);
});

test('PIERCE ignores shields', () => {
  const duel = makeTestDuel();
  duel.phase = 'play';
  const p1 = duel.players[1];
  const p2 = duel.players[2];
  const card = { id: 14, name: 'Brine Needle', element: 'WATER', manaCost: 2, effectType: 'PIERCE', value: 14 };
  p1.mana = 5;
  p1.hand = [card, { id: 7, name: 'Wind Slash', element: 'AIR', manaCost: 1, effectType: 'DAMAGE', value: 10 }];
  p2.shield = 50;
  p2.hp = 100;

  assert.deepEqual(playCard(duel, 1, 0), { ok: true, winnerId: null, card });
  assert.equal(p2.shield, 50);
  assert.equal(p2.hp, 86);
});

test('DRAIN heals only by actual HP removed after shield absorption', () => {
  const duel = makeTestDuel();
  duel.phase = 'play';
  const p1 = duel.players[1];
  const p2 = duel.players[2];
  const card = { id: 18, name: 'Riptide Sip', element: 'WATER', manaCost: 2, effectType: 'DRAIN', value: 12 };
  p1.hp = 70;
  p1.mana = 5;
  p1.hand = [card, { id: 7, name: 'Wind Slash', element: 'AIR', manaCost: 1, effectType: 'DAMAGE', value: 10 }];
  p2.shield = 5;
  p2.hp = 100;

  assert.deepEqual(playCard(duel, 1, 0), { ok: true, winnerId: null, card });
  assert.equal(p2.shield, 0);
  assert.equal(p2.hp, 93);
  assert.equal(p1.hp, 77);
});

test('DRAW respects hand limit of 5 and MANA allows only one per turn capped at 10', () => {
  const duel = makeTestDuel();
  duel.phase = 'play';
  const p1 = duel.players[1];
  p1.mana = 8;
  p1.hand = [
    { id: 22, name: 'Spring Tide', element: 'WATER', manaCost: 2, effectType: 'DRAW', value: 3 },
    { id: 29, name: 'Blaze Surge', element: 'FIRE', manaCost: 2, effectType: 'MANA', value: 4 },
    { id: 13, name: 'Cinder Spark', element: 'FIRE', manaCost: 1, effectType: 'MANA', value: 2 },
    { id: 7, name: 'Wind Slash', element: 'AIR', manaCost: 1, effectType: 'DAMAGE', value: 10 }
  ];

  assert.equal(playCard(duel, 1, 0).ok, true);
  assert.equal(p1.hand.length, 5);

  assert.equal(playCard(duel, 1, 0).ok, true);
  assert.equal(p1.mana, 8);
  assert.deepEqual(playCard(duel, 1, 0), { ok: false });
});

test('BURN keeps higher damage, resets to 3 turns, is absorbed by shield, exposes in view, and can win on turn start', () => {
  const duel = makeTestDuel();
  duel.phase = 'play';
  const p1 = duel.players[1];
  const p2 = duel.players[2];
  p1.mana = 10;
  p1.hand = [
    { id: 9, name: 'Ember Dart', element: 'FIRE', manaCost: 1, effectType: 'BURN', value: 4 },
    { id: 17, name: 'Searing Brand', element: 'FIRE', manaCost: 2, effectType: 'BURN', value: 7 },
    { id: 7, name: 'Wind Slash', element: 'AIR', manaCost: 1, effectType: 'DAMAGE', value: 10 }
  ];
  p2.shield = 5;
  p2.hp = 6;
  p2.hand = [{ id: 7, name: 'Wind Slash', element: 'AIR', manaCost: 1, effectType: 'DAMAGE', value: 10 }];

  assert.equal(playCard(duel, 1, 0).ok, true);
  p2.burn.turnsRemaining = 1;
  assert.equal(playCard(duel, 1, 0).ok, true);
  assert.deepEqual(p2.burn, { damage: 7, turnsRemaining: 3 });

  const view = getPlayerView(duel, 1);
  assert.deepEqual(view.players[2].burn, { damage: 7, turnsRemaining: 3 });

  assert.deepEqual(endTurn(duel, 1), { ok: true, winnerId: null });
  assert.equal(p2.shield, 0);
  assert.equal(p2.hp, 4);
  assert.equal(p2.burn.turnsRemaining, 2);

  assert.deepEqual(endTurn(duel, 2), { ok: true, winnerId: null });
  assert.deepEqual(endTurn(duel, 1), { ok: true, winnerId: 1 });
  assert.equal(p2.hp, 0);
});

test('playCard reports winnerId when auto-pass triggers lethal burn on opponent', () => {
  const duel = makeTestDuel();
  duel.phase = 'play';
  const p1 = duel.players[1];
  const p2 = duel.players[2];

  const burnCard = { id: 9, name: 'Ember Dart', element: 'FIRE', manaCost: 1, effectType: 'BURN', value: 4 };
  p1.mana = 1;
  p1.hand = [burnCard];
  p2.hp = 3;
  p2.shield = 0;

  const result = playCard(duel, 1, 0);
  assert.deepEqual(result, { ok: true, winnerId: 1, card: burnCard });
  assert.equal(p2.hp, 0);
});

test('second MANA card in the same turn is rejected without mutating state and allowed next turn', () => {
  const duel = makeTestDuel();
  duel.phase = 'play';
  const p1 = duel.players[1];
  const p2 = duel.players[2];

  const surge1 = { id: 13, name: 'Cinder Spark', element: 'FIRE', manaCost: 1, effectType: 'MANA', value: 2 };
  const surge2 = { id: 16, name: 'Gale Blink', element: 'AIR', manaCost: 1, effectType: 'MANA', value: 2 };
  const filler = { id: 7, name: 'Wind Slash', element: 'AIR', manaCost: 1, effectType: 'DAMAGE', value: 10 };

  p1.mana = 2;
  p1.maxMana = 2;
  p1.hand = [surge1, surge2, filler];
  p2.hand = [filler];

  assert.equal(playCard(duel, 1, 0).ok, true);
  assert.equal(p1.mana, 3);
  assert.equal(p1.manaCardPlayedThisTurn, true);
  assert.equal(getPlayerView(duel, 1).manaCardUsed, true);
  assert.equal(getPlayerView(duel, 2).manaCardUsed, false);

  const beforeReject = JSON.stringify(duel);
  assert.deepEqual(playCard(duel, 1, 0), { ok: false });
  assert.equal(JSON.stringify(duel), beforeReject);

  assert.deepEqual(endTurn(duel, 1), { ok: true, winnerId: null });
  assert.deepEqual(endTurn(duel, 2), { ok: true, winnerId: null });

  assert.equal(p1.manaCardPlayedThisTurn, false);
  assert.equal(getPlayerView(duel, 1).manaCardUsed, false);
  const nextIdx = p1.hand.findIndex(c => c.effectType === 'MANA');
  assert.notEqual(nextIdx, -1);
  assert.equal(playCard(duel, 1, nextIdx).ok, true);
});

test('sudden death starts at turn 40, rises by 5 every 2 turns, ignores shields, and can win', () => {
  assert.equal(SUDDEN_DEATH_TURN, 40);
  assert.equal(getSuddenDeathDamage(39), 0);
  assert.equal(getSuddenDeathDamage(40), 5);
  assert.equal(getSuddenDeathDamage(41), 5);
  assert.equal(getSuddenDeathDamage(42), 10);
  assert.equal(getSuddenDeathDamage(43), 10);
  assert.equal(getSuddenDeathDamage(44), 15);

  const duel = makeTestDuel();
  duel.phase = 'play';
  duel.turnNumber = 39;
  duel.turnOwner = 1;
  duel.players[1].hand = [{ id: 7, name: 'Wind Slash', element: 'AIR', manaCost: 1, effectType: 'DAMAGE', value: 10 }];
  duel.players[2].hand = [{ id: 7, name: 'Wind Slash', element: 'AIR', manaCost: 1, effectType: 'DAMAGE', value: 10 }];
  duel.players[2].hp = 50;
  duel.players[2].shield = 40;

  assert.deepEqual(endTurn(duel, 1), { ok: true, winnerId: null });
  assert.equal(duel.turnNumber, 40);
  assert.equal(duel.players[2].shield, 40);
  assert.equal(duel.players[2].hp, 45);
  assert.equal(getPlayerView(duel, 1).suddenDeathDamage, 5);

  duel.turnNumber = 41;
  duel.turnOwner = 2;
  duel.players[1].hp = 8;
  duel.players[1].shield = 99;
  assert.deepEqual(endTurn(duel, 2), { ok: true, winnerId: 2 });
  assert.equal(duel.turnNumber, 42);
  assert.equal(duel.players[1].shield, 99);
  assert.equal(duel.players[1].hp, 0);
});
