const express = require('express');
const pool = require('../config/db');
const authCheck = require('../middleware/authCheck');
const { ALL_CARDS } = require('../game/cards');
const { validateDeckIds, resolveDeck, getAverageMana } = require('../game/deck');

const router = express.Router();

function parseSubmittedIds(body) {
  let raw = body ? body.cardIds : undefined;
  if (typeof raw === 'string') {
    raw = raw.split(',').map((s) => s.trim()).filter(Boolean);
  }
  if (!Array.isArray(raw)) {
    return null;
  }
  const parsed = [];
  for (const item of raw) {
    if (typeof item === 'number') {
      if (!Number.isInteger(item)) return null;
      parsed.push(item);
    } else if (typeof item === 'string' && /^\d+$/.test(item.trim())) {
      parsed.push(Number(item.trim()));
    } else {
      return null;
    }
  }
  return parsed;
}

async function loadDeckPageData(userId) {
  const userResult = await pool.query(
    'SELECT username, trophies, best_trophies, gold FROM users WHERE id = $1',
    [userId]
  );
  if (userResult.rowCount === 0) {
    return null;
  }
  const user = userResult.rows[0];
  const savedResult = await pool.query(
    'SELECT card_id FROM user_cards WHERE user_id = $1 AND in_deck = TRUE ORDER BY card_id',
    [userId]
  );
  const savedIds = savedResult.rows.map((row) => Number(row.card_id));
  const bestTrophies = Number(user.best_trophies) || 0;
  const deck = resolveDeck(savedIds, bestTrophies);

  return {
    user,
    bestTrophies,
    deck,
    selectedIds: deck.map((card) => card.id),
    avgMana: getAverageMana(deck)
  };
}

router.get('/', authCheck, async (req, res) => {
  try {
    const data = await loadDeckPageData(req.session.userId);
    if (!data) {
      return res.redirect('/login');
    }
    res.render('deck', {
      username: data.user.username,
      trophies: Number(data.user.trophies) || 0,
      bestTrophies: data.bestTrophies,
      gold: Number(data.user.gold) || 0,
      allCards: ALL_CARDS,
      selectedIds: data.selectedIds,
      avgMana: data.avgMana,
      error: null,
      saved: req.query.saved === '1'
    });
  } catch (err) {
    console.error('Deck GET error:', err);
    res.redirect('/lobby');
  }
});

router.post('/', authCheck, async (req, res) => {
  const wantsJson = Boolean(req.is('application/json') || (req.headers.accept && req.headers.accept.includes('application/json')));
  const userId = req.session.userId;
  const cardIds = parseSubmittedIds(req.body);

  let client;
  let inTransaction = false;

  try {
    const userResult = await pool.query(
      'SELECT username, trophies, best_trophies, gold FROM users WHERE id = $1',
      [userId]
    );
    if (userResult.rowCount === 0) {
      if (wantsJson) return res.status(401).json({ ok: false, error: 'Please log in again.' });
      return res.redirect('/login');
    }

    const user = userResult.rows[0];
    const bestTrophies = Number(user.best_trophies) || 0;
    const validation = cardIds === null
      ? { ok: false, error: 'Please select exactly 8 valid cards.' }
      : validateDeckIds(cardIds, bestTrophies);

    if (!validation.ok) {
      if (wantsJson) {
        return res.status(400).json({ ok: false, error: validation.error });
      }
      const fallbackDeck = resolveDeck(null, bestTrophies);
      return res.status(400).render('deck', {
        username: user.username,
        trophies: Number(user.trophies) || 0,
        bestTrophies,
        gold: Number(user.gold) || 0,
        allCards: ALL_CARDS,
        selectedIds: fallbackDeck.map((card) => card.id),
        avgMana: getAverageMana(fallbackDeck),
        error: validation.error,
        saved: false
      });
    }

    client = await pool.connect();
    await client.query('BEGIN');
    inTransaction = true;

    await client.query(
      'UPDATE user_cards SET in_deck = FALSE WHERE user_id = $1 AND in_deck = TRUE',
      [userId]
    );
    for (const cardId of cardIds) {
      await client.query(
        `INSERT INTO user_cards (user_id, card_id, in_deck)
         VALUES ($1, $2, TRUE)
         ON CONFLICT (user_id, card_id) DO UPDATE SET in_deck = TRUE`,
        [userId, cardId]
      );
    }

    await client.query('COMMIT');
    inTransaction = false;

    if (wantsJson) {
      return res.json({
        ok: true,
        cardIds,
        avgMana: getAverageMana(validation.cards)
      });
    }
    return res.redirect('/deck?saved=1');
  } catch (err) {
    if (inTransaction && client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackErr) {
        console.error('Deck rollback error:', rollbackErr);
      }
    }
    console.error('Deck POST error:', err);
    if (wantsJson) {
      return res.status(500).json({ ok: false, error: 'Failed to save deck. Please try again.' });
    }
    return res.redirect('/deck');
  } finally {
    if (client) {
      client.release();
    }
  }
});

module.exports = router;
