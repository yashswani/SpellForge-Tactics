const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../config/db');

const router = express.Router();

// GET /register - render registration page
router.get('/register', (req, res) => {
  res.render('register', { error: null });
});

// POST /register - handle registration
router.post('/register', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.render('register', { error: 'Username and password are required.' });
  }
  try {
    const hashed = await bcrypt.hash(password, 10);
    const result = await pool.query(
      'INSERT INTO users (username, password_hash) VALUES ($1, $2) RETURNING id',
      [username, hashed]
    );
    const userId = result.rows[0].id;
    req.session.regenerate(regenErr => {
      if (regenErr) {
        console.error('Register session regenerate error:', regenErr);
        return res.render('register', { error: 'Registration failed.' });
      }
      req.session.userId = userId;
      req.session.username = username;
      req.session.save(saveErr => {
        if (saveErr) {
          console.error('Register session save error:', saveErr);
          return res.render('register', { error: 'Registration failed.' });
        }
        res.redirect('/lobby');
      });
    });
  } catch (err) {
    console.error('Register error:', err);
    const message = err.code === '23505' ? 'Username already taken.' : 'Registration failed.';
    res.render('register', { error: message });
  }
});

// GET /login - render login page
router.get('/login', (req, res) => {
  res.render('login', { error: null });
});

// POST /login - handle login
router.post('/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.render('login', { error: 'Username and password are required.' });
  }
  try {
    const result = await pool.query('SELECT id, password_hash FROM users WHERE username = $1', [username]);
    if (result.rowCount === 0) {
      return res.render('login', { error: 'Invalid credentials.' });
    }
    const user = result.rows[0];
    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.render('login', { error: 'Invalid credentials.' });
    }
    req.session.regenerate(regenErr => {
      if (regenErr) {
        console.error('Login session regenerate error:', regenErr);
        return res.render('login', { error: 'Login failed.' });
      }
      req.session.userId = user.id;
      req.session.username = username;
      req.session.save(saveErr => {
        if (saveErr) {
          console.error('Login session save error:', saveErr);
          return res.render('login', { error: 'Login failed.' });
        }
        res.redirect('/lobby');
      });
    });
  } catch (err) {
    console.error('Login error:', err);
    res.render('login', { error: 'Login failed.' });
  }
});

// GET /logout - destroy session
router.get('/logout', (req, res) => {
  req.session.destroy(err => {
    if (err) console.error('Logout destroy error:', err);
    res.clearCookie('connect.sid', {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    });
    res.redirect('/login');
  });
});

module.exports = router;
