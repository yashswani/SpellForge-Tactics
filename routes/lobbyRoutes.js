const express = require('express');
const pool = require('../config/db');
const authCheck = require('../middleware/authCheck');
const { getArenaProgress } = require('../game/arenas');
const { resolveAvatar } = require('../game/avatar');
const { CHEST_ORDER, CHEST_TYPES } = require('../game/chests');

const router = express.Router();

router.get('/', authCheck, async (req, res) => {
  try {
    const { userId } = req.session;
    const result = await pool.query(
      'SELECT username, trophies, wins, losses, gold, avatar, training_step FROM users WHERE id = $1',
      [userId]
    );
    if (result.rowCount === 0) {
      return res.redirect('/login');
    }
    const user = result.rows[0];
    const trophies = Number(user.trophies) || 0;
    const arenaProgress = getArenaProgress(trophies);

    let chests = [];
    try {
      const chestResult = await pool.query(
        'SELECT id, slot, chest_type, unlock_at FROM user_chests WHERE user_id = $1 ORDER BY slot ASC',
        [userId]
      );
      chests = chestResult.rows.map((row) => ({
        id: Number(row.id),
        slot: Number(row.slot),
        chest_type: row.chest_type,
        unlock_at: row.unlock_at
      }));
    } catch (chestErr) {
      console.error('Lobby chests query error:', chestErr);
    }

    const chestCatalog = CHEST_ORDER.map((type) => {
      const c = CHEST_TYPES[type];
      return {
        type: c.type,
        name: c.name,
        weight: c.weight,
        unlockSeconds: c.unlockSeconds,
        goldMin: c.goldMin,
        goldMax: c.goldMax,
        totalCopies: c.totalCopies,
        newCardChance: c.newCardChance,
        itemChance: c.itemChance,
        itemRarities: c.itemRarities.slice()
      };
    });

    res.render('lobby', {
      userId,
      username: user.username,
      trophies,
      wins: Number(user.wins) || 0,
      losses: Number(user.losses) || 0,
      gold: Number(user.gold) || 0,
      arenaProgress,
      avatar: resolveAvatar(user.avatar),
      trainingStep: Math.max(0, Math.min(3, Number(user.training_step) || 0)),
      chests,
      chestCatalog,
      serverNow: Date.now()
    });
  } catch (err) {
    console.error('Lobby query error:', err);
    res.redirect('/login');
  }
});

module.exports = router;
