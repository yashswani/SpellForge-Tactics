const { getSuddenDeathDamage } = require('./engine');

const MAX_SPECTATORS_PER_MATCH = 50;
const SPECTATE_ROOM_PREFIX = 'spectate:';
const WATCH_LIST_ROOM = 'spectate:lobby';

function getSpectateRoom(roomId) {
  return `${SPECTATE_ROOM_PREFIX}${roomId}`;
}

function isValidRoomId(roomId) {
  return typeof roomId === 'string' && roomId.length > 0 && roomId.length <= 100 && /^[A-Za-z0-9_-]+$/.test(roomId);
}

function isSpectatableDuel(duel) {
  return Boolean(duel && !duel.isPractice && !duel.isTraining);
}

function canJoinSpectator(currentCount) {
  return Number.isInteger(currentCount) && currentCount >= 0 && currentCount < MAX_SPECTATORS_PER_MATCH;
}

function sanitizeAvatar(avatar) {
  if (!avatar || typeof avatar !== 'object') return null;
  if (
    typeof avatar.robe !== 'string' ||
    typeof avatar.hat !== 'string' ||
    typeof avatar.staff !== 'string' ||
    typeof avatar.aura !== 'string'
  ) {
    return null;
  }
  return {
    robe: avatar.robe,
    hat: avatar.hat,
    staff: avatar.staff,
    aura: avatar.aura
  };
}

function sanitizeBurn(burn) {
  if (!burn || typeof burn !== 'object') return null;
  const damage = Number(burn.damage);
  const turnsRemaining = Number(burn.turnsRemaining);
  if (!Number.isFinite(damage) || !Number.isFinite(turnsRemaining) || turnsRemaining <= 0) {
    return null;
  }
  return { damage, turnsRemaining };
}

function sanitizeArena(arena) {
  if (!arena || typeof arena !== 'object') return null;
  const theme = arena.theme && typeof arena.theme === 'object'
    ? {
        skyTop: String(arena.theme.skyTop || ''),
        skyMid: String(arena.theme.skyMid || ''),
        skyGlow: String(arena.theme.skyGlow || ''),
        floorTop: String(arena.theme.floorTop || ''),
        floorBottom: String(arena.theme.floorBottom || ''),
        accent: String(arena.theme.accent || ''),
        line: String(arena.theme.line || '')
      }
    : null;
  return {
    id: Number(arena.id) || 1,
    key: String(arena.key || 'ember-hollow'),
    name: String(arena.name || 'Ember Hollow'),
    minTrophies: Number(arena.minTrophies) || 0,
    theme
  };
}

function getPlayerTrophies(duel, playerId) {
  if (!duel || !duel.toss || !duel.toss.trophies) return 0;
  return Number(duel.toss.trophies[playerId]) || 0;
}

function buildSpectatorCard(card) {
  if (!card || typeof card !== 'object') return null;
  const out = {
    id: card.id,
    name: String(card.name || 'Spell'),
    element: String(card.element || 'AIR'),
    manaCost: Number(card.manaCost) || 0,
    effectType: String(card.effectType || ''),
    value: Number(card.value) || 0
  };
  if (Number.isInteger(card.level) && card.level >= 1) {
    out.level = card.level;
  }
  return out;
}

function buildSpectatorView(duel, viewerCount = 0) {
  if (!isSpectatableDuel(duel)) return null;

  const players = {};
  for (const id of duel.playerIds) {
    const p = duel.players[id];
    if (!p) continue;
    players[id] = {
      userId: p.userId,
      username: String(p.username || 'Player'),
      avatar: sanitizeAvatar(p.avatar),
      trophies: getPlayerTrophies(duel, id),
      hp: Number(p.hp) || 0,
      maxHp: Number(p.maxHp) || 100,
      shield: Number(p.shield) || 0,
      mana: Number(p.mana) || 0,
      maxMana: Number(p.maxMana) || 0,
      burn: sanitizeBurn(p.burn),
      handCount: Array.isArray(p.hand) ? p.hand.length : 0
    };
  }

  return {
    roomId: String(duel.roomId || ''),
    phase: String(duel.phase || 'play'),
    turnOwner: duel.turnOwner,
    turnNumber: Number(duel.turnNumber) || 1,
    playerIds: [...duel.playerIds],
    players,
    arena: sanitizeArena(duel.arena),
    suddenDeathDamage: getSuddenDeathDamage(duel.turnNumber),
    viewerCount: Math.max(0, Number(viewerCount) || 0)
  };
}

function buildSpectatorSummary(duel, viewerCount = 0) {
  if (!isSpectatableDuel(duel)) return null;

  let highestTrophies = 0;
  const players = [];
  for (const id of duel.playerIds) {
    const p = duel.players[id];
    if (!p) continue;
    const trophies = getPlayerTrophies(duel, id);
    if (trophies > highestTrophies) highestTrophies = trophies;
    players.push({
      userId: p.userId,
      username: String(p.username || 'Player'),
      avatar: sanitizeAvatar(p.avatar),
      trophies,
      hp: Number(p.hp) || 0,
      maxHp: Number(p.maxHp) || 100
    });
  }

  return {
    roomId: String(duel.roomId || ''),
    phase: String(duel.phase || 'play'),
    turnNumber: Number(duel.turnNumber) || 1,
    highestTrophies,
    viewerCount: Math.max(0, Number(viewerCount) || 0),
    arena: sanitizeArena(duel.arena),
    players
  };
}

function buildSpectatorList(activeDuelsObj, getViewerCount) {
  if (!activeDuelsObj || typeof activeDuelsObj !== 'object') return [];
  const items = [];
  for (const roomId of Object.keys(activeDuelsObj)) {
    const duel = activeDuelsObj[roomId];
    if (!isSpectatableDuel(duel)) continue;
    const count = typeof getViewerCount === 'function' ? getViewerCount(roomId) : 0;
    const summary = buildSpectatorSummary(duel, count);
    if (summary) items.push(summary);
  }
  items.sort((a, b) => {
    if (b.highestTrophies !== a.highestTrophies) return b.highestTrophies - a.highestTrophies;
    if (b.viewerCount !== a.viewerCount) return b.viewerCount - a.viewerCount;
    return a.roomId.localeCompare(b.roomId);
  });
  return items;
}

function buildSpectatorEndPayload(roomId, winner, loser) {
  return {
    roomId: String(roomId || ''),
    winnerId: winner ? winner.userId : null,
    winnerName: winner ? String(winner.username || 'Player') : 'Player',
    loserId: loser ? loser.userId : null,
    loserName: loser ? String(loser.username || 'Player') : 'Player'
  };
}

module.exports = {
  MAX_SPECTATORS_PER_MATCH,
  SPECTATE_ROOM_PREFIX,
  WATCH_LIST_ROOM,
  getSpectateRoom,
  isValidRoomId,
  isSpectatableDuel,
  canJoinSpectator,
  buildSpectatorCard,
  buildSpectatorView,
  buildSpectatorSummary,
  buildSpectatorList,
  buildSpectatorEndPayload
};
