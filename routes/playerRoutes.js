const express = require('express');
const pool = require('../config/db');
const authCheck = require('../middleware/authCheck');
const { resolveDeck } = require('../game/deck');
const { clampCardLevel } = require('../game/progression');
const { getWinRate, getRankTitle } = require('../game/ranking');
const { resolveAvatar } = require('../game/avatar');

const router = express.Router();

function parsePlayerId(raw) {
  if (typeof raw !== 'string' || !/^\d+$/.test(raw)) {
    return null;
  }
  const num = Number(raw);
  if (!Number.isSafeInteger(num) || num <= 0) {
    return null;
  }
  return num;
}

function formatMatchDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

router.get('/:id', authCheck, async (req, res) => {
  const viewerId = req.session.userId;
  const playerId = parsePlayerId(req.params.id);

  if (playerId === null) {
    return res.status(404).render('player', {
      notFound: true,
      viewerId,
      profile: null,
      deck: [],
      matches: []
    });
  }

  try {
    const userResult = await pool.query(
      'SELECT id, username, trophies, best_trophies, wins, losses, avatar FROM users WHERE id = $1',
      [playerId]
    );
    if (userResult.rowCount === 0) {
      return res.status(404).render('player', {
        notFound: true,
        viewerId,
        profile: null,
        deck: [],
        matches: []
      });
    }

    const user = userResult.rows[0];
    const trophies = Number(user.trophies) || 0;
    const bestTrophies = Number(user.best_trophies) || 0;
    const wins = Number(user.wins) || 0;
    const losses = Number(user.losses) || 0;

    const cardsResult = await pool.query(
      'SELECT card_id, level, in_deck, unlocked FROM user_cards WHERE user_id = $1 ORDER BY card_id',
      [playerId]
    );
    const savedIds = [];
    const unlockedIds = [];
    const levelsByCardId = {};
    for (const row of cardsResult.rows) {
      const cardId = Number(row.card_id);
      levelsByCardId[cardId] = clampCardLevel(row.level);
      if (row.unlocked) {
        unlockedIds.push(cardId);
      }
      if (row.in_deck) {
        savedIds.push(cardId);
      }
    }
    const deck = resolveDeck(savedIds, bestTrophies, levelsByCardId, unlockedIds);

    const historyResult = await pool.query(
      `SELECT mh.winner_id, mh.loser_id, mh.turns_played,
              mh.winner_trophy_change, mh.loser_trophy_change, mh.played_at,
              uw.username AS winner_name, ul.username AS loser_name
       FROM match_history mh
       LEFT JOIN users uw ON uw.id = mh.winner_id
       LEFT JOIN users ul ON ul.id = mh.loser_id
       WHERE mh.winner_id = $1 OR mh.loser_id = $1
       ORDER BY mh.played_at DESC, mh.id DESC
       LIMIT 20`,
      [playerId]
    );

    const matches = historyResult.rows.map((row) => {
      const won = Number(row.winner_id) === playerId;
      const rawOpponentId = won ? row.loser_id : row.winner_id;
      const opponentId = rawOpponentId === null || rawOpponentId === undefined
        ? null
        : Number(rawOpponentId);
      const opponentName = (won ? row.loser_name : row.winner_name) || 'Deleted player';
      const trophyChange = won
        ? (Number(row.winner_trophy_change) || 0)
        : (Number(row.loser_trophy_change) || 0);

      return {
        won,
        opponentId,
        opponentName,
        trophyChange,
        turns: Number(row.turns_played) || 0,
        dateLabel: formatMatchDate(row.played_at)
      };
    });

    const profile = {
      id: Number(user.id),
      username: user.username,
      trophies,
      bestTrophies,
      wins,
      losses,
      winRate: getWinRate(wins, losses),
      title: getRankTitle(trophies),
      avatar: resolveAvatar(user.avatar),
      isViewer: Number(user.id) === Number(viewerId)
    };

    res.render('player', {
      notFound: false,
      viewerId,
      profile,
      deck,
      matches
    });
  } catch (err) {
    console.error('Player profile query error:', err);
    res.status(500).render('player', {
      notFound: true,
      viewerId,
      profile: null,
      deck: [],
      matches: []
    });
  }
});

module.exports = router;
