const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const {
  LOGIN_ID_LIMIT,
  LOGIN_IP_LIMIT,
  REGISTER_IP_LIMIT,
  normalizeIdentifier,
  createRateLimiter
} = require('../middleware/rateLimit');

const router = express.Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const loginIdLimiter = createRateLimiter(LOGIN_ID_LIMIT);
const loginIpLimiter = createRateLimiter(LOGIN_IP_LIMIT);
const registerIpLimiter = createRateLimiter(REGISTER_IP_LIMIT);

function getTrimmedString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function getRawString(value) {
  return typeof value === 'string' ? value : '';
}

// GET /register - render registration page
router.get('/register', (req, res) => {
  res.render('register', { error: null, values: { username: '', email: '' } });
});

// POST /register - handle registration
router.post('/register', async (req, res) => {
  const username = getTrimmedString(req.body.username);
  const email = getTrimmedString(req.body.email).toLowerCase();
  const password = getRawString(req.body.password);
  const confirmPassword = getRawString(req.body.confirmPassword);
  const values = { username, email };

  const clientIp = req.ip || 'unknown';
  if (!registerIpLimiter.consume(clientIp).allowed) {
    return res.status(429).render('register', {
      error: 'Too many registration attempts. Please try again in an hour.',
      values
    });
  }

  if (!username || !email || !password || !confirmPassword) {
    return res.render('register', { error: 'All fields are required.', values });
  }
  if (username.length < 3 || username.length > 50) {
    return res.render('register', { error: 'Username must be 3 to 50 characters.', values });
  }
  if (username.includes('@')) {
    return res.render('register', { error: 'Username cannot contain "@".', values });
  }
  if (email.length > 254 || !EMAIL_RE.test(email)) {
    return res.render('register', { error: 'Please enter a valid email address.', values });
  }
  if (password.length < 8) {
    return res.render('register', { error: 'Password must be at least 8 characters.', values });
  }
  if (Buffer.byteLength(password, 'utf8') > 72) {
    return res.render('register', { error: 'Password must be at most 72 bytes.', values });
  }
  if (password !== confirmPassword) {
    return res.render('register', { error: 'Passwords do not match.', values });
  }

  try {
    const hashed = await bcrypt.hash(password, 10);
    const result = await pool.query(
      'INSERT INTO users (username, email, password_hash) VALUES ($1, $2, $3) RETURNING id',
      [username, email, hashed]
    );
    const userId = result.rows[0].id;
    req.session.regenerate(regenErr => {
      if (regenErr) {
        console.error('Register session regenerate error:', regenErr);
        return res.render('register', { error: 'Registration failed.', values });
      }
      req.session.userId = userId;
      req.session.username = username;
      req.session.save(saveErr => {
        if (saveErr) {
          console.error('Register session save error:', saveErr);
          return res.render('register', { error: 'Registration failed.', values });
        }
        res.redirect('/lobby');
      });
    });
  } catch (err) {
    console.error('Register error:', err);
    let message = 'Registration failed.';
    if (err.code === '23505') {
      const constraint = String(err.constraint || '').toLowerCase();
      if (constraint.includes('email')) {
        message = 'Email is already registered.';
      } else if (constraint.includes('username')) {
        message = 'Username is already taken.';
      } else {
        message = 'Username or email is already in use.';
      }
    }
    res.render('register', { error: message, values });
  }
});

// GET /login - render login page
router.get('/login', (req, res) => {
  res.render('login', { error: null, values: { username: '' } });
});

// POST /login - handle login with email or username
router.post('/login', async (req, res) => {
  const identifier = getTrimmedString(req.body.username);
  const password = getRawString(req.body.password);
  const values = { username: identifier };
  const clientIp = req.ip || 'unknown';
  const idKey = `${clientIp}:${normalizeIdentifier(identifier)}`;

  if (loginIpLimiter.isLimited(clientIp) || loginIdLimiter.isLimited(idKey)) {
    return res.status(429).render('login', {
      error: 'Too many failed login attempts. Please wait 15 minutes and try again.',
      values
    });
  }

  if (!identifier || !password) {
    return res.render('login', { error: 'Email or username and password are required.', values });
  }

  try {
    let result;
    if (identifier.includes('@')) {
      result = await pool.query(
        'SELECT id, username, password_hash FROM users WHERE LOWER(email) = $1',
        [identifier.toLowerCase()]
      );
      if (result.rowCount === 0) {
        result = await pool.query(
          'SELECT id, username, password_hash FROM users WHERE username = $1',
          [identifier]
        );
      }
    } else {
      result = await pool.query(
        'SELECT id, username, password_hash FROM users WHERE username = $1',
        [identifier]
      );
    }

    if (result.rowCount === 0) {
      loginIdLimiter.hit(idKey);
      loginIpLimiter.hit(clientIp);
      return res.render('login', { error: 'Invalid credentials.', values });
    }
    const user = result.rows[0];
    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      loginIdLimiter.hit(idKey);
      loginIpLimiter.hit(clientIp);
      return res.render('login', { error: 'Invalid credentials.', values });
    }
    loginIdLimiter.reset(idKey);
    req.session.regenerate(regenErr => {
      if (regenErr) {
        console.error('Login session regenerate error:', regenErr);
        return res.render('login', { error: 'Login failed.', values });
      }
      req.session.userId = user.id;
      req.session.username = user.username;
      req.session.save(saveErr => {
        if (saveErr) {
          console.error('Login session save error:', saveErr);
          return res.render('login', { error: 'Login failed.', values });
        }
        res.redirect('/lobby');
      });
    });
  } catch (err) {
    console.error('Login error:', err);
    res.render('login', { error: 'Login failed.', values });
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
