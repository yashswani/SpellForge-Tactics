const express = require('express');
const pool = require('../config/db');
const authCheck = require('../middleware/authCheck');
const { ALL_CARDS, isCardOwned, isChestOnlyCard } = require('../game/cards');
const { getArenaProgress, getArenaRoad } = require('../game/arenas');

const router = express.Router();

router.get('/', authCheck, async (req, res) => {
  try {
    const { userId } = req.session;
    const result = await pool.query('SELECT username FROM users WHERE id = $1', [userId]);
    if (result.rowCount === 0) {
      return res.redirect('/login');
    }
    const user = result.rows[0];
    res.render('arena', {
      userId,
      username: user.username,
    });
  } catch (err) {
    console.error('Arena route error:', err);
    res.redirect('/lobby');
  }
});

router.get('/road', authCheck, async (req, res) => {
  try {
    const { userId } = req.session;
    const [userRes, unlockedRes] = await Promise.all([
      pool.query('SELECT username, trophies, best_trophies FROM users WHERE id = $1', [userId]),
      pool.query('SELECT card_id FROM user_cards WHERE user_id = $1 AND unlocked = TRUE', [userId])
    ]);
    if (userRes.rowCount === 0) {
      return res.redirect('/login');
    }

    const user = userRes.rows[0];
    const trophies = Number(user.trophies) || 0;
    const bestTrophies = Number(user.best_trophies) || 0;
    const unlockedSet = new Set(unlockedRes.rows.map((r) => Number(r.card_id)));
    const arenaProgress = getArenaProgress(trophies);
    const road = getArenaRoad(trophies, ALL_CARDS).map((arena) => ({
      ...arena,
      cards: arena.cards.map((card) => ({
        ...card,
        owned: isCardOwned(card, bestTrophies, unlockedSet),
        chestOnly: isChestOnlyCard(card)
      }))
    }));

    res.render('arenas', {
      username: user.username,
      trophies,
      bestTrophies,
      arenaProgress,
      road
    });
  } catch (err) {
    console.error('Arena road route error:', err);
    res.redirect('/lobby');
  }
});

module.exports = router;
