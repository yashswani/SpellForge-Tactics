const express = require('express');
const pool = require('../config/db');
const authCheck = require('../middleware/authCheck');
const { AVATAR_SLOTS, AVATAR_CATALOG, validateAvatar, resolveAvatar } = require('../game/avatar');

const router = express.Router();

async function getOwnedItemIds(userId) {
  const result = await pool.query('SELECT item_id FROM user_items WHERE user_id = $1', [userId]);
  return result.rows.map((r) => String(r.item_id));
}

router.get('/', authCheck, async (req, res) => {
  try {
    const [result, ownedItemIds] = await Promise.all([
      pool.query('SELECT username, avatar FROM users WHERE id = $1', [req.session.userId]),
      getOwnedItemIds(req.session.userId)
    ]);
    if (result.rowCount === 0) {
      return res.redirect('/login');
    }
    const user = result.rows[0];
    res.render('avatar', {
      username: user.username,
      avatar: resolveAvatar(user.avatar),
      ownedItemIds,
      slots: AVATAR_SLOTS,
      catalog: AVATAR_CATALOG,
      saved: req.query.saved === '1',
      error: null
    });
  } catch (err) {
    console.error('Avatar GET error:', err);
    res.redirect('/lobby');
  }
});

router.post('/', authCheck, async (req, res) => {
  const wantsJson = Boolean(req.is('application/json') || (req.headers.accept && req.headers.accept.includes('application/json')));

  try {
    const ownedItemIds = await getOwnedItemIds(req.session.userId);
    const validation = validateAvatar(req.body, ownedItemIds);
    if (!validation.ok) {
      if (wantsJson) {
        return res.status(400).json({ ok: false, error: validation.error });
      }
      const userResult = await pool.query('SELECT username, avatar FROM users WHERE id = $1', [req.session.userId]);
      if (userResult.rowCount === 0) {
        return res.redirect('/login');
      }
      const user = userResult.rows[0];
      return res.status(400).render('avatar', {
        username: user.username,
        avatar: resolveAvatar(user.avatar),
        ownedItemIds,
        slots: AVATAR_SLOTS,
        catalog: AVATAR_CATALOG,
        saved: false,
        error: validation.error
      });
    }

    await pool.query(
      'UPDATE users SET avatar = $2::jsonb WHERE id = $1',
      [req.session.userId, JSON.stringify(validation.avatar)]
    );
    if (wantsJson) {
      return res.json({ ok: true, avatar: validation.avatar });
    }
    return res.redirect('/avatar?saved=1');
  } catch (err) {
    console.error('Avatar POST error:', err);
    if (wantsJson) {
      return res.status(500).json({ ok: false, error: 'Failed to save avatar.' });
    }
    return res.redirect('/avatar');
  }
});

module.exports = router;
