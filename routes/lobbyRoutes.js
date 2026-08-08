const express = require('express');
const pool = require('../config/db');
const authCheck = require('../middleware/authCheck');

const router = express.Router();

router.get('/', authCheck, async (req, res) => {
  try {
    const { userId } = req.session;
    const result = await pool.query('SELECT username, arcane_rating, wins, losses FROM users WHERE id = $1', [userId]);
    if (result.rowCount === 0) {
      return res.redirect('/login');
    }
    const user = result.rows[0];
    res.render('lobby', {
      userId,
      username: user.username,
      arcane_rating: user.arcane_rating,
      wins: user.wins,
      losses: user.losses,
    });
  } catch (err) {
    console.error('Lobby query error:', err);
    res.redirect('/login');
  }
});

module.exports = router;
