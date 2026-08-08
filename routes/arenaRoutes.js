const express = require('express');
const pool = require('../config/db');
const authCheck = require('../middleware/authCheck');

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

module.exports = router;
