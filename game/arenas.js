const ARENAS = [
  {
    id: 1,
    key: 'ember-hollow',
    name: 'Ember Hollow',
    minTrophies: 0,
    theme: {
      skyTop: '#090c1c',
      skyMid: '#24143a',
      skyGlow: '#6b2d68',
      floorTop: '#221e3a',
      floorBottom: '#0e101c',
      accent: '#a855f7',
      line: '#a855f7'
    }
  },
  {
    id: 2,
    key: 'tidal-citadel',
    name: 'Tidal Citadel',
    minTrophies: 200,
    theme: {
      skyTop: '#051526',
      skyMid: '#0b3252',
      skyGlow: '#0284c7',
      floorTop: '#0e283b',
      floorBottom: '#07131d',
      accent: '#38bdf8',
      line: '#00d2ff'
    }
  },
  {
    id: 3,
    key: 'emerald-ruins',
    name: 'Emerald Ruins',
    minTrophies: 500,
    theme: {
      skyTop: '#071912',
      skyMid: '#123828',
      skyGlow: '#15803d',
      floorTop: '#162d20',
      floorBottom: '#0a140f',
      accent: '#4ade80',
      line: '#22c55e'
    }
  },
  {
    id: 4,
    key: 'crimson-forge',
    name: 'Crimson Forge',
    minTrophies: 800,
    theme: {
      skyTop: '#1a0709',
      skyMid: '#451218',
      skyGlow: '#b91c1c',
      floorTop: '#2f1414',
      floorBottom: '#140808',
      accent: '#ff5722',
      line: '#fb923c'
    }
  },
  {
    id: 5,
    key: 'astral-sanctum',
    name: 'Astral Sanctum',
    minTrophies: 1100,
    theme: {
      skyTop: '#0a081f',
      skyMid: '#2a1659',
      skyGlow: '#9333ea',
      floorTop: '#241a3f',
      floorBottom: '#0d091a',
      accent: '#facc15',
      line: '#fde047'
    }
  }
];

function getArenaForTrophies(trophies = 0) {
  const safe = Math.max(0, Number(trophies) || 0);
  let chosen = ARENAS[0];
  for (const arena of ARENAS) {
    if (safe >= arena.minTrophies) {
      chosen = arena;
    }
  }
  return { ...chosen, theme: { ...chosen.theme } };
}

function getArenaProgress(trophies = 0) {
  const safe = Math.max(0, Number(trophies) || 0);
  const current = getArenaForTrophies(safe);
  const currentIdx = ARENAS.findIndex((a) => a.id === current.id);
  const next = currentIdx >= 0 && currentIdx < ARENAS.length - 1
    ? { ...ARENAS[currentIdx + 1], theme: { ...ARENAS[currentIdx + 1].theme } }
    : null;

  if (!next) {
    return { current, next: null, trophies: safe, pct: 100 };
  }

  const span = next.minTrophies - current.minTrophies;
  const progressed = safe - current.minTrophies;
  const pct = Math.max(0, Math.min(100, Math.round((progressed / span) * 100)));
  return { current, next, trophies: safe, pct };
}

function getMatchArena(trophiesA = 0, trophiesB = 0) {
  const higher = Math.max(Number(trophiesA) || 0, Number(trophiesB) || 0);
  return getArenaForTrophies(higher);
}

function getArenaRoad(trophies = 0, allCards = []) {
  const safe = Math.max(0, Number(trophies) || 0);
  const current = getArenaForTrophies(safe);
  const cardsList = Array.isArray(allCards) ? allCards : [];

  return ARENAS.map((arena, idx) => {
    const next = idx < ARENAS.length - 1 ? ARENAS[idx + 1] : null;
    const maxTrophies = next ? next.minTrophies - 1 : null;
    const status = arena.id === current.id
      ? 'current'
      : (safe >= arena.minTrophies ? 'reached' : 'locked');

    let pct = 0;
    let remainingToNext = null;
    if (status === 'reached') {
      pct = 100;
    } else if (status === 'current') {
      if (!next) {
        pct = 100;
      } else {
        const span = next.minTrophies - arena.minTrophies;
        pct = Math.max(0, Math.min(100, Math.round(((safe - arena.minTrophies) / span) * 100)));
        remainingToNext = Math.max(0, next.minTrophies - safe);
      }
    }

    const cards = cardsList.filter((card) => {
      const req = Number(card && card.unlockTrophies) || 0;
      if (maxTrophies === null) return req >= arena.minTrophies;
      return req >= arena.minTrophies && req <= maxTrophies;
    });

    return {
      ...arena,
      theme: { ...arena.theme },
      maxTrophies,
      nextName: next ? next.name : null,
      status,
      pct,
      remainingToNext,
      cards
    };
  });
}

module.exports = {
  ARENAS,
  getArenaForTrophies,
  getArenaProgress,
  getMatchArena,
  getArenaRoad
};
