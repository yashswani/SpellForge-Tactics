const express = require('express');
const pool = require('../config/db');
const authCheck = require('../middleware/authCheck');

const router = express.Router();

router.get('/', authCheck, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT username, trophies, wins, losses FROM users ORDER BY trophies DESC, wins DESC, username ASC LIMIT 50'
    );
    res.render('leaderboard', { players: result.rows });
  } catch (err) {
    console.error('Leaderboard query error:', err);
    res.render('leaderboard', { players: [] });
  }
});

module.exports = router;
