const express = require('express');
const pool = require('../config/db');
const authCheck = require('../middleware/authCheck');
const { getShopItems, resolveAvatar } = require('../game/avatar');
const {
  getUtcDayString,
  getSecondsUntilUtcReset,
  generateDailyOffers,
  getCatalogPrice,
  getFullCatalogEntries
} = require('../game/shop');

const router = express.Router();

router.get('/', authCheck, async (req, res) => {
  const userId = req.session.userId;
  const now = new Date();
  const day = getUtcDayString(now);

  try {
    const [userRes, itemsRes, cardsRes, offersRes] = await Promise.all([
      pool.query('SELECT username, gold, best_trophies, avatar FROM users WHERE id = $1', [userId]),
      pool.query('SELECT item_id FROM user_items WHERE user_id = $1', [userId]),
      pool.query('SELECT card_id FROM user_cards WHERE user_id = $1 AND unlocked = TRUE', [userId]),
      pool.query('SELECT offers FROM shop_offers WHERE user_id = $1 AND day = $2', [userId, day])
    ]);

    if (userRes.rowCount === 0) {
      return res.redirect('/login');
    }

    const user = userRes.rows[0];
    const bestTrophies = Number(user.best_trophies) || 0;
    const gold = Number(user.gold) || 0;
    const ownedItemIds = itemsRes.rows.map((r) => String(r.item_id));
    const unlockedCardIds = cardsRes.rows.map((r) => Number(r.card_id));

    let dailyOffers = offersRes.rowCount > 0 ? offersRes.rows[0].offers : null;
    if (!dailyOffers) {
      const generated = generateDailyOffers({
        bestTrophies,
        ownedItemIds,
        unlockedCardIds,
        allShopItems: getShopItems()
      });
      await pool.query(
        `INSERT INTO shop_offers (user_id, day, offers)
         VALUES ($1, $2, $3::jsonb)
         ON CONFLICT (user_id, day) DO NOTHING`,
        [userId, day, JSON.stringify(generated)]
      );
      const reread = await pool.query(
        'SELECT offers FROM shop_offers WHERE user_id = $1 AND day = $2',
        [userId, day]
      );
      dailyOffers = reread.rowCount > 0 ? reread.rows[0].offers : generated;
    }

    const { items: catalogItems, cards: catalogCards } = getFullCatalogEntries({
      bestTrophies,
      ownedItemIds,
      unlockedCardIds,
      dailyOffers
    });

    res.render('shop', {
      username: user.username,
      gold,
      bestTrophies,
      avatar: resolveAvatar(user.avatar),
      day,
      resetInSeconds: getSecondsUntilUtcReset(now),
      serverNow: now.getTime(),
      catalogItems,
      catalogCards
    });
  } catch (err) {
    console.error('Shop GET error:', err);
    res.redirect('/lobby');
  }
});

router.post('/buy', authCheck, async (req, res) => {
  const userId = req.session.userId;
  const type = req.body && req.body.type;
  const rawId = req.body && req.body.id;

  if (type !== 'item' && type !== 'card') {
    return res.status(400).json({ ok: false, error: 'Invalid offer type.' });
  }

  const day = getUtcDayString(new Date());
  let client;
  let inTransaction = false;

  try {
    client = await pool.connect();
    await client.query('BEGIN');
    inTransaction = true;

    const userRes = await client.query(
      'SELECT id, gold, best_trophies FROM users WHERE id = $1 FOR UPDATE',
      [userId]
    );
    if (userRes.rowCount === 0) {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(401).json({ ok: false, error: 'Please log in again.' });
    }
    const gold = Number(userRes.rows[0].gold) || 0;
    const bestTrophies = Number(userRes.rows[0].best_trophies) || 0;

    const offersRes = await client.query(
      'SELECT offers FROM shop_offers WHERE user_id = $1 AND day = $2',
      [userId, day]
    );
    const dailyOffers = offersRes.rowCount > 0 ? offersRes.rows[0].offers : null;

    const resolved = getCatalogPrice({ type, id: rawId, dailyOffers });
    if (!resolved) {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(404).json({ ok: false, error: 'Item is not available in the market.' });
    }

    const { entry, price, isDeal } = resolved;

    if (type === 'item') {
      const ownedRes = await client.query(
        'SELECT 1 FROM user_items WHERE user_id = $1 AND item_id = $2 FOR UPDATE',
        [userId, entry.id]
      );
      if (ownedRes.rowCount > 0) {
        await client.query('ROLLBACK');
        inTransaction = false;
        return res.status(409).json({ ok: false, error: 'You already own this item.' });
      }

      if (gold < price) {
        await client.query('ROLLBACK');
        inTransaction = false;
        return res.status(400).json({ ok: false, error: 'Not enough gold.' });
      }

      const inserted = await client.query(
        `INSERT INTO user_items (user_id, item_id)
         VALUES ($1, $2)
         ON CONFLICT (user_id, item_id) DO NOTHING`,
        [userId, entry.id]
      );
      if (inserted.rowCount === 0) {
        await client.query('ROLLBACK');
        inTransaction = false;
        return res.status(409).json({ ok: false, error: 'You already own this item.' });
      }

      const goldUpdate = await client.query(
        'UPDATE users SET gold = gold - $2 WHERE id = $1 RETURNING gold',
        [userId, price]
      );

      await client.query('COMMIT');
      inTransaction = false;
      return res.json({
        ok: true,
        type: 'item',
        id: entry.id,
        name: entry.name,
        price,
        isDeal,
        gold: Number(goldUpdate.rows[0].gold) || 0
      });
    }

    if (bestTrophies < entry.unlockTrophies) {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(403).json({
        ok: false,
        error: `Reach ${entry.unlockTrophies} Sigils to unlock ${entry.name}.`
      });
    }

    const cardRowRes = await client.query(
      'SELECT unlocked FROM user_cards WHERE user_id = $1 AND card_id = $2 FOR UPDATE',
      [userId, entry.id]
    );
    if (cardRowRes.rowCount > 0 && cardRowRes.rows[0].unlocked) {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(409).json({ ok: false, error: 'You already own this card.' });
    }

    if (gold < price) {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(400).json({ ok: false, error: 'Not enough gold.' });
    }

    await client.query(
      `INSERT INTO user_cards (user_id, card_id, level, copies, in_deck, unlocked)
       VALUES ($1, $2, 1, 0, FALSE, TRUE)
       ON CONFLICT (user_id, card_id)
       DO UPDATE SET unlocked = TRUE`,
      [userId, entry.id]
    );

    const goldUpdate = await client.query(
      'UPDATE users SET gold = gold - $2 WHERE id = $1 RETURNING gold',
      [userId, price]
    );

    await client.query('COMMIT');
    inTransaction = false;
    return res.json({
      ok: true,
      type: 'card',
      id: entry.id,
      name: entry.name,
      price,
      isDeal,
      gold: Number(goldUpdate.rows[0].gold) || 0
    });
  } catch (err) {
    if (inTransaction && client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackErr) {
        console.error('Shop buy rollback error:', rollbackErr);
      }
    }
    console.error('Shop buy error:', err);
    return res.status(500).json({ ok: false, error: 'Could not complete purchase.' });
  } finally {
    if (client) {
      client.release();
    }
  }
});

module.exports = router;
