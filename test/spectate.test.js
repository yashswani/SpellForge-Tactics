const test = require('node:test');
const assert = require('node:assert/strict');
const {
  MAX_SPECTATORS_PER_MATCH,
  getSpectateRoom,
  isValidRoomId,
  isSpectatableDuel,
  canJoinSpectator,
  buildSpectatorCard,
  buildSpectatorView,
  buildSpectatorList,
  buildSpectatorEndPayload
} = require('../game/spectate');

function makeRankedDuel(roomId, t1, t2, opts = {}) {
  return {
    roomId,
    phase: opts.phase || 'toss',
    turnOwner: 1,
    turnNumber: opts.turnNumber || 1,
    isPractice: Boolean(opts.isPractice),
    isTraining: Boolean(opts.isTraining),
    botKey: opts.botKey || 'aggressor',
    trainingLesson: opts.trainingLesson || 1,
    toss: {
      picks: { 1: 'FIRE', 2: 'WATER' },
      trophies: { 1: t1, 2: t2 },
      endsAt: Date.now() + 5000
    },
    arena: {
      id: 3,
      key: 'emerald-ruins',
      name: 'Emerald Ruins',
      minTrophies: 500,
      theme: {
        skyTop: '#071a14',
        skyMid: '#0f2f22',
        skyGlow: '#1c4d35',
        floorTop: '#132a1d',
        floorBottom: '#0a1710',
        accent: '#4ade80',
        line: '#22c55e'
      }
    },
    playerIds: [1, 2],
    players: {
      1: {
        userId: 1,
        username: 'Aria',
        socketId: 'secret-sock-1',
        avatar: { robe: 'azure', hat: 'pointed', staff: 'crystal', aura: 'none', extra: 'secret' },
        hp: 82,
        maxHp: 100,
        shield: 12,
        mana: 4,
        maxMana: 5,
        gold: 999,
        isBot: false,
        manaCardPlayedThisTurn: true,
        burn: { damage: 6, turnsRemaining: 2, internal: 'x' },
        hand: [{ id: 1, name: 'Fireball', element: 'FIRE', manaCost: 2, effectType: 'DAMAGE', value: 15 }],
        deck: [{ id: 2, name: 'SecretCard' }],
        discardPile: [{ id: 3, name: 'UsedSecret' }]
      },
      2: {
        userId: 2,
        username: 'Kiran',
        socketId: 'secret-sock-2',
        avatar: { robe: 'crimson', hat: 'hood', staff: 'ember', aura: 'sparks' },
        hp: 65,
        maxHp: 100,
        shield: 0,
        mana: 3,
        maxMana: 4,
        gold: 400,
        isBot: true,
        burn: null,
        hand: [
          { id: 4, name: 'Tidal Wave', element: 'WATER', manaCost: 3, effectType: 'DAMAGE', value: 18 },
          { id: 5, name: 'Healing Rain', element: 'WATER', manaCost: 2, effectType: 'HEAL', value: 15 }
        ],
        deck: [{ id: 6, name: 'HiddenDeck' }],
        discardPile: []
      }
    }
  };
}

function collectKeysRecursive(obj, out = new Set()) {
  if (!obj || typeof obj !== 'object') return out;
  for (const key of Object.keys(obj)) {
    out.add(key);
    collectKeysRecursive(obj[key], out);
  }
  return out;
}

test('buildSpectatorView uses strict allow-list and hides all sensitive fields', () => {
  const duel = makeRankedDuel('room_abc', 540, 610, { phase: 'play', turnNumber: 42 });
  const view = buildSpectatorView(duel, 7);

  assert.equal(view.roomId, 'room_abc');
  assert.equal(view.phase, 'play');
  assert.equal(view.turnOwner, 1);
  assert.equal(view.turnNumber, 42);
  assert.equal(view.viewerCount, 7);
  assert.equal(view.suddenDeathDamage, 10);
  assert.deepEqual(view.playerIds, [1, 2]);
  assert.equal(view.players[1].handCount, 1);
  assert.equal(view.players[2].handCount, 2);
  assert.equal(view.players[1].trophies, 540);
  assert.equal(view.players[2].trophies, 610);
  assert.deepEqual(view.players[1].burn, { damage: 6, turnsRemaining: 2 });
  assert.equal(view.players[2].burn, null);
  assert.deepEqual(Object.keys(view.players[1].avatar).sort(), ['aura', 'hat', 'robe', 'staff']);

  const allKeys = collectKeysRecursive(view);
  const forbidden = [
    'hand',
    'deck',
    'discardPile',
    'deckCount',
    'discardCount',
    'socketId',
    'rewards',
    'gold',
    'isBot',
    'botKey',
    'isPractice',
    'isTraining',
    'trainingLesson',
    'trainingIsReplay',
    'manaCardPlayedThisTurn',
    'toss',
    'picks',
    'extra',
    'internal'
  ];
  for (const key of forbidden) {
    assert.equal(allKeys.has(key), false, `Spectator view must not contain key "${key}"`);
  }

  const serialized = JSON.stringify(view);
  assert.equal(serialized.includes('secret-sock'), false);
  assert.equal(serialized.includes('Fireball'), false);
  assert.equal(serialized.includes('SecretCard'), false);
  assert.equal(serialized.includes('HiddenDeck'), false);
});

test('isSpectatableDuel and buildSpectatorList exclude practice and training and sort by Sigils', () => {
  const active = Object.create(null);
  active.room_low = makeRankedDuel('room_low', 120, 150);
  active.room_high = makeRankedDuel('room_high', 900, 820);
  active.practice_1 = makeRankedDuel('practice_1', 1500, 1500, { isPractice: true });
  active.training_1 = makeRankedDuel('training_1', 2000, 0, { isTraining: true });

  assert.equal(isSpectatableDuel(active.room_low), true);
  assert.equal(isSpectatableDuel(active.practice_1), false);
  assert.equal(isSpectatableDuel(active.training_1), false);
  assert.equal(buildSpectatorView(active.practice_1, 0), null);
  assert.equal(buildSpectatorView(active.training_1, 0), null);

  const counts = new Map([['room_low', 3], ['room_high', 1]]);
  const list = buildSpectatorList(active, (id) => counts.get(id) || 0);
  assert.equal(list.length, 2);
  assert.equal(list[0].roomId, 'room_high');
  assert.equal(list[0].highestTrophies, 900);
  assert.equal(list[0].viewerCount, 1);
  assert.equal(list[1].roomId, 'room_low');
  assert.equal(list[1].highestTrophies, 150);
  assert.equal(list[1].viewerCount, 3);

  const listKeys = collectKeysRecursive(list);
  assert.equal(listKeys.has('botKey'), false);
  assert.equal(listKeys.has('isBot'), false);
  assert.equal(listKeys.has('hand'), false);
  assert.equal(listKeys.has('socketId'), false);
  assert.equal(listKeys.has('toss'), false);
});

test('buildSpectatorCard and buildSpectatorEndPayload strip hidden fields', () => {
  const card = buildSpectatorCard({
    id: 1,
    name: 'Fireball',
    element: 'FIRE',
    manaCost: 2,
    effectType: 'DAMAGE',
    value: 15,
    level: 3,
    secretTag: 'nope'
  });
  assert.deepEqual(card, {
    id: 1,
    name: 'Fireball',
    element: 'FIRE',
    manaCost: 2,
    effectType: 'DAMAGE',
    value: 15,
    level: 3
  });

  const end = buildSpectatorEndPayload(
    'room_high',
    { userId: 1, username: 'Aria', gold: 999, isBot: false },
    { userId: 2, username: 'Kiran', gold: 400, isBot: true }
  );
  assert.deepEqual(end, {
    roomId: 'room_high',
    winnerId: 1,
    winnerName: 'Aria',
    loserId: 2,
    loserName: 'Kiran'
  });
});

test('canJoinSpectator enforces MAX_SPECTATORS_PER_MATCH and getSpectateRoom separates rooms', () => {
  assert.equal(MAX_SPECTATORS_PER_MATCH, 50);
  assert.equal(canJoinSpectator(0), true);
  assert.equal(canJoinSpectator(49), true);
  assert.equal(canJoinSpectator(50), false);
  assert.equal(canJoinSpectator(51), false);
  assert.equal(canJoinSpectator(-1), false);
  assert.equal(getSpectateRoom('room_1'), 'spectate:room_1');
  assert.notEqual(getSpectateRoom('room_1'), 'room_1');
  assert.equal(isValidRoomId('room_123-abc'), true);
  assert.equal(isValidRoomId('constructor/bad'), false);
  assert.equal(isValidRoomId(''), false);
});
