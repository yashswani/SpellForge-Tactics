const express = require('express');
const pool = require('../config/db');
const authCheck = require('../middleware/authCheck');
const { getShopItems, resolveAvatar } = require('../game/avatar');
const { getChestEligibleUnownedCards } = require('../game/cards');
const {
  getItemPrice,
  getCardPrice,
  getUtcDayString,
  getSecondsUntilUtcReset,
  generateDailyOffers,
  findOffer,
  getCatalogItem,
  getCatalogChestCard
} = require('../game/shop');

const router = express.Router();

function enrichOffers(offers, ownedItemSet, unlockedCardSet) {
  const rawItems = offers && Array.isArray(offers.items) ? offers.items : [];
  const rawCards = offers && Array.isArray(offers.cards) ? offers.cards : [];

  const itemOffers = rawItems
    .map((entry) => {
      const cat = getCatalogItem(entry && entry.id);
      if (!cat) return null;
      return {
        type: 'item',
        id: cat.id,
        slot: cat.slot,
        name: cat.name,
        rarity: cat.rarity,
        source: cat.source,
        color: cat.color,
        price: getItemPrice(cat.rarity),
        owned: ownedItemSet.has(cat.id)
      };
    })
    .filter(Boolean);

  const cardOffers = rawCards
    .map((entry) => {
      const cat = getCatalogChestCard(entry && entry.id);
      if (!cat) return null;
      return {
        type: 'card',
        id: cat.id,
        name: cat.name,
        element: cat.element,
        manaCost: cat.manaCost,
        effectType: cat.effectType,
        value: cat.value,
        unlockTrophies: cat.unlockTrophies,
        price: getCardPrice(cat),
        owned: unlockedCardSet.has(cat.id)
      };
    })
    .filter(Boolean);

  return { itemOffers, cardOffers };
}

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
    const ownedItemSet = new Set(ownedItemIds);
    const unlockedCardSet = new Set(unlockedCardIds);

    let offers = offersRes.rowCount > 0 ? offersRes.rows[0].offers : null;
    if (!offers) {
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
      offers = reread.rowCount > 0 ? reread.rows[0].offers : generated;
    }

    const { itemOffers, cardOffers } = enrichOffers(offers, ownedItemSet, unlockedCardSet);
    const hasUnownedItems = getShopItems().some((item) => !ownedItemSet.has(item.id));
    const hasEligibleCards = getChestEligibleUnownedCards(bestTrophies, unlockedCardIds).length > 0;

    res.render('shop', {
      username: user.username,
      gold,
      avatar: resolveAvatar(user.avatar),
      day,
      resetInSeconds: getSecondsUntilUtcReset(now),
      serverNow: now.getTime(),
      itemOffers,
      cardOffers,
      emptyItemsReason: hasUnownedItems
        ? 'No item offers available today. Check back after the daily reset.'
        : 'You own every shop and chest avatar item! Visit the avatar editor to equip them.',
      emptyCardsReason: bestTrophies < 100
        ? 'Reach 100 Sigils to unlock chest-only card offers in the shop.'
        : (hasEligibleCards
          ? 'No card offers available today. Check back after the daily reset.'
          : 'You own all chest-only cards from your reached Sigil tiers. Climb higher to unlock more!')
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
      'SELECT id, gold FROM users WHERE id = $1 FOR UPDATE',
      [userId]
    );
    if (userRes.rowCount === 0) {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(401).json({ ok: false, error: 'Please log in again.' });
    }
    const gold = Number(userRes.rows[0].gold) || 0;

    const offersRes = await client.query(
      'SELECT offers FROM shop_offers WHERE user_id = $1 AND day = $2',
      [userId, day]
    );
    if (offersRes.rowCount === 0) {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(404).json({ ok: false, error: 'Daily offers expired. Refresh the shop.' });
    }

    const offer = findOffer(offersRes.rows[0].offers, type, rawId);
    if (!offer) {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(404).json({ ok: false, error: 'Offer is not available today.' });
    }

    if (type === 'item') {
      const cat = getCatalogItem(offer.id);
      if (!cat) {
        await client.query('ROLLBACK');
        inTransaction = false;
        return res.status(404).json({ ok: false, error: 'Item not found.' });
      }
      const price = getItemPrice(cat.rarity);

      const ownedRes = await client.query(
        'SELECT 1 FROM user_items WHERE user_id = $1 AND item_id = $2 FOR UPDATE',
        [userId, cat.id]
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
        [userId, cat.id]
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
        id: cat.id,
        name: cat.name,
        price,
        gold: Number(goldUpdate.rows[0].gold) || 0
      });
    }

    const catCard = getCatalogChestCard(offer.id);
    if (!catCard) {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(404).json({ ok: false, error: 'Card not found.' });
    }
    const price = getCardPrice(catCard);

    const cardRowRes = await client.query(
      'SELECT unlocked FROM user_cards WHERE user_id = $1 AND card_id = $2 FOR UPDATE',
      [userId, catCard.id]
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
      [userId, catCard.id]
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
      id: catCard.id,
      name: catCard.name,
      price,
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
