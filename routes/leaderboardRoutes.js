const express = require('express');
const pool = require('../config/db');
const authCheck = require('../middleware/authCheck');
const { getWinRate, getRankTitle } = require('../game/ranking');

const router = express.Router();

function formatPlayerRow(row, viewerId) {
  const trophies = Number(row.trophies) || 0;
  const wins = Number(row.wins) || 0;
  const losses = Number(row.losses) || 0;
  return {
    id: Number(row.id),
    username: row.username,
    trophies,
    wins,
    losses,
    rank: Number(row.rank),
    title: getRankTitle(trophies),
    winRate: getWinRate(wins, losses),
    isViewer: Number(row.id) === Number(viewerId)
  };
}

router.get('/', authCheck, async (req, res) => {
  const viewerId = req.session.userId;
  try {
    const topResult = await pool.query(
      `SELECT id, username, trophies, wins, losses,
              ROW_NUMBER() OVER (ORDER BY trophies DESC, wins DESC, username ASC) AS rank
       FROM users
       ORDER BY trophies DESC, wins DESC, username ASC
       LIMIT 50`
    );

    const players = topResult.rows.map((row) => formatPlayerRow(row, viewerId));
    const viewerInTop = players.some((p) => p.isViewer);

    let viewerRow = null;
    if (!viewerInTop) {
      const rankResult = await pool.query(
        `WITH ranked AS (
           SELECT id, username, trophies, wins, losses,
                  ROW_NUMBER() OVER (ORDER BY trophies DESC, wins DESC, username ASC) AS rank
           FROM users
         )
         SELECT id, username, trophies, wins, losses, rank
         FROM ranked
         WHERE id = $1`,
        [viewerId]
      );
      if (rankResult.rowCount > 0) {
        viewerRow = formatPlayerRow(rankResult.rows[0], viewerId);
      }
    }

    res.render('leaderboard', { players, viewerRow });
  } catch (err) {
    console.error('Leaderboard query error:', err);
    res.render('leaderboard', { players: [], viewerRow: null });
  }
});

module.exports = router;
