const test = require('node:test');
const assert = require('node:assert/strict');
const { BOTS, chooseCard } = require('../game/bots');
const { ALL_CARDS } = require('../game/cards');
const { createPlayer, createDuel, playCard, endTurn } = require('../game/engine');

const CARDS = {
  fireball: { id: 1, name: 'Fireball', element: 'FIRE', manaCost: 2, effectType: 'DAMAGE', value: 18 },
  inferno: { id: 2, name: 'Inferno Burst', element: 'FIRE', manaCost: 5, effectType: 'DAMAGE', value: 42 },
  heal: { id: 3, name: 'Healing Rain', element: 'WATER', manaCost: 3, effectType: 'HEAL', value: 25 },
  tidal: { id: 4, name: 'Tidal Wave', element: 'WATER', manaCost: 4, effectType: 'DAMAGE', value: 28 },
  rampart: { id: 5, name: 'Earthen Rampart', element: 'EARTH', manaCost: 2, effectType: 'SHIELD', value: 20 },
  barrier: { id: 6, name: 'Stone Barrier', element: 'EARTH', manaCost: 4, effectType: 'SHIELD', value: 45 },
  wind: { id: 7, name: 'Wind Slash', element: 'AIR', manaCost: 1, effectType: 'DAMAGE', value: 10 }
};

function makeBotDuel(botKey, oppKey = 'aggressor') {
  const botMeta = BOTS.find(b => b.key === botKey);
  const oppMeta = BOTS.find(b => b.key === oppKey);
  const botId = `bot:${botMeta.key}`;
  const oppId = oppKey === botKey ? 'human:1' : `bot:${oppMeta.key}`;
  const p1 = createPlayer({ userId: botId, username: botMeta.username });
  const p2 = createPlayer({ userId: oppId, username: oppMeta.username });
  const duel = createDuel('room_bot_test', p1, p2);
  duel.isPractice = true;
  duel.botKey = botMeta.key;
  return { duel, botId, oppId };
}

test('BOTS defines the 4 expected bots', () => {
  assert.equal(BOTS.length, 4);
  assert.deepEqual(
    BOTS.map(b => [b.key, b.username, b.style]),
    [
      ['yashswani', 'Yashswani', 'trickster'],
      ['aggressor', 'Aggressor', 'aggressor'],
      ['guardian', 'Guardian', 'guardian'],
      ['healer', 'Healer', 'healer']
    ]
  );
});

test('all bots prioritize an affordable lethal card including opponent shield', () => {
  for (const bot of BOTS) {
    const { duel, botId, oppId } = makeBotDuel(bot.key);
    const botPlayer = duel.players[botId];
    const oppPlayer = duel.players[oppId];

    botPlayer.hp = 20;
    botPlayer.shield = 0;
    botPlayer.mana = 5;
    botPlayer.hand = [CARDS.heal, CARDS.barrier, CARDS.tidal, CARDS.wind];
    oppPlayer.hp = 18;
    oppPlayer.shield = 10;

    assert.equal(chooseCard(duel, botId), 2, `${bot.key} should choose lethal Tidal Wave`);
  }
});

test('no bot plays HEAL at full hp', () => {
  for (const bot of BOTS) {
    const { duel, botId } = makeBotDuel(bot.key);
    const botPlayer = duel.players[botId];
    botPlayer.hp = botPlayer.maxHp;
    botPlayer.mana = 10;

    botPlayer.hand = [CARDS.heal];
    assert.equal(chooseCard(duel, botId), null, `${bot.key} should pass rather than heal at full hp`);

    botPlayer.hand = [CARDS.heal, CARDS.wind];
    assert.equal(chooseCard(duel, botId, () => 0), 1, `${bot.key} should skip heal at full hp`);
  }
});

test('no bot chooses unaffordable cards', () => {
  for (const bot of BOTS) {
    const { duel, botId } = makeBotDuel(bot.key);
    const botPlayer = duel.players[botId];
    botPlayer.mana = 1;
    botPlayer.hp = 30;
    botPlayer.shield = 0;

    botPlayer.hand = [CARDS.inferno, CARDS.heal, CARDS.barrier];
    assert.equal(chooseCard(duel, botId), null);

    botPlayer.hand = [CARDS.inferno, CARDS.wind, CARDS.heal];
    assert.equal(chooseCard(duel, botId), 1);
  }
});

test('yashswani (trickster) heals when hp <= 40 and plays randomly otherwise', () => {
  const { duel, botId } = makeBotDuel('yashswani');
  const botPlayer = duel.players[botId];
  botPlayer.mana = 10;
  botPlayer.hand = [CARDS.wind, CARDS.heal, CARDS.fireball];

  botPlayer.hp = 40;
  assert.equal(chooseCard(duel, botId, () => 0), 1);

  botPlayer.hp = 41;
  assert.equal(chooseCard(duel, botId, () => 0), 0);
  assert.equal(chooseCard(duel, botId, () => 0.99), 2);
});

test('aggressor prefers highest affordable damage card', () => {
  const { duel, botId } = makeBotDuel('aggressor');
  const botPlayer = duel.players[botId];
  botPlayer.hp = 30;
  botPlayer.shield = 0;
  botPlayer.mana = 4;
  botPlayer.hand = [CARDS.heal, CARDS.rampart, CARDS.wind, CARDS.tidal];

  assert.equal(chooseCard(duel, botId), 3);
});

test('guardian shields while shield < 30 and switches to damage at shield >= 30', () => {
  const { duel, botId } = makeBotDuel('guardian');
  const botPlayer = duel.players[botId];
  botPlayer.mana = 5;
  botPlayer.hand = [CARDS.fireball, CARDS.rampart, CARDS.barrier, CARDS.wind];

  botPlayer.shield = 29;
  assert.equal(chooseCard(duel, botId), 2);

  botPlayer.shield = 30;
  assert.equal(chooseCard(duel, botId), 0);
});

test('healer heals when missing at least 25 hp and attacks otherwise', () => {
  const { duel, botId } = makeBotDuel('healer');
  const botPlayer = duel.players[botId];
  botPlayer.mana = 5;
  botPlayer.hand = [CARDS.fireball, CARDS.heal, CARDS.rampart];

  botPlayer.hp = 75;
  assert.equal(chooseCard(duel, botId), 1);

  botPlayer.hp = 76;
  assert.equal(chooseCard(duel, botId), 0);
});

test('every pair of bots finishes a match within 2000 actions', () => {
  let seed = 42;
  function rng() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  for (const botA of BOTS) {
    for (const botB of BOTS) {
      const idA = `bot:${botA.key}:1`;
      const idB = `bot:${botB.key}:2`;
      const p1 = createPlayer({ userId: idA, username: botA.username });
      const p2 = createPlayer({ userId: idB, username: botB.username });
      const duel = createDuel(`${botA.key}_vs_${botB.key}`, p1, p2);
      duel.phase = 'play';
      const styleMap = { [idA]: botA.key, [idB]: botB.key };

      let winnerId = null;
      let actions = 0;

      while (winnerId === null && actions < 2000) {
        const activeId = duel.turnOwner;
        duel.botKey = styleMap[activeId];
        const cardIndex = chooseCard(duel, activeId, rng);
        if (cardIndex !== null) {
          const result = playCard(duel, activeId, cardIndex);
          assert.equal(result.ok, true);
          winnerId = result.winnerId;
        } else {
          const endResult = endTurn(duel, activeId);
          assert.equal(endResult.ok, true);
          winnerId = endResult.winnerId;
        }
        actions++;
      }

      assert.notEqual(winnerId, null, `${botA.key} vs ${botB.key} did not finish within 2000 actions`);
    }
  }
});

test('bots finish matches using random 8-card decks from all 80 cards', () => {
  let seed = 1337;
  function rng() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function randomDeck() {
    const pool = [...ALL_CARDS];
    const picked = [];
    while (picked.length < 8) {
      const idx = Math.floor(rng() * pool.length);
      picked.push(pool.splice(idx, 1)[0]);
    }
    return picked;
  }

  for (let match = 0; match < 8; match++) {
    const botA = BOTS[match % BOTS.length];
    const botB = BOTS[(match + 1) % BOTS.length];
    const idA = `bot:${botA.key}:1`;
    const idB = `bot:${botB.key}:2`;
    const p1 = createPlayer({ userId: idA, username: botA.username, deck: randomDeck(), rng });
    const p2 = createPlayer({ userId: idB, username: botB.username, deck: randomDeck(), rng });
    const duel = createDuel(`rand_${match}`, p1, p2);
    duel.phase = 'play';
    const styleMap = { [idA]: botA.key, [idB]: botB.key };

    let winnerId = null;
    let actions = 0;
    while (winnerId === null && actions < 2000) {
      const activeId = duel.turnOwner;
      duel.botKey = styleMap[activeId];
      const cardIndex = chooseCard(duel, activeId, rng);
      if (cardIndex !== null) {
        const result = playCard(duel, activeId, cardIndex);
        assert.equal(result.ok, true);
        winnerId = result.winnerId;
      } else {
        const endResult = endTurn(duel, activeId);
        assert.equal(endResult.ok, true);
        winnerId = endResult.winnerId;
      }
      actions++;
    }

    assert.notEqual(winnerId, null, `Random deck match ${match} did not finish within 2000 actions`);
  }
});
