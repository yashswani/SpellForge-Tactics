const express = require('express');
const pool = require('../config/db');
const authCheck = require('../middleware/authCheck');
const { ALL_CARDS, isChestOnlyCard, isCardOwned } = require('../game/cards');
const { validateDeckIds, resolveDeck, getAverageMana } = require('../game/deck');
const {
  MAX_CARD_LEVEL,
  UPGRADE_COSTS,
  isUpgradableCard,
  clampCardLevel,
  getScaledValue,
  getUpgradeCost
} = require('../game/progression');

const router = express.Router();
const CARD_BY_ID = new Map(ALL_CARDS.map((card) => [card.id, card]));
const CHEST_ONLY_IDS = ALL_CARDS.filter(isChestOnlyCard).map((card) => card.id);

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

function parseCardId(raw) {
  if (typeof raw === 'number' && Number.isInteger(raw)) return raw;
  if (typeof raw === 'string' && /^\d+$/.test(raw.trim())) return Number(raw.trim());
  return null;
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
  const rowsResult = await pool.query(
    'SELECT card_id, level, copies, in_deck, unlocked FROM user_cards WHERE user_id = $1 ORDER BY card_id',
    [userId]
  );
  const savedIds = [];
  const unlockedIds = [];
  const levelsByCardId = {};
  const cardProgress = {};

  for (const row of rowsResult.rows) {
    const id = Number(row.card_id);
    const level = clampCardLevel(row.level);
    const copies = Math.max(0, Number(row.copies) || 0);
    levelsByCardId[id] = level;
    cardProgress[id] = { level, copies };
    if (row.unlocked) {
      unlockedIds.push(id);
    }
    if (row.in_deck) {
      savedIds.push(id);
    }
  }

  const bestTrophies = Number(user.best_trophies) || 0;
  const deck = resolveDeck(savedIds, bestTrophies, levelsByCardId, unlockedIds);

  return {
    user,
    bestTrophies,
    deck,
    selectedIds: deck.map((card) => card.id),
    unlockedIds,
    cardProgress,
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
      unlockedIds: data.unlockedIds,
      chestOnlyIds: CHEST_ONLY_IDS,
      cardProgress: data.cardProgress,
      upgradeCosts: UPGRADE_COSTS,
      maxCardLevel: MAX_CARD_LEVEL,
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
    const unlockedRes = await pool.query(
      'SELECT card_id FROM user_cards WHERE user_id = $1 AND unlocked = TRUE',
      [userId]
    );
    const unlockedIds = unlockedRes.rows.map((r) => Number(r.card_id));
    const validation = cardIds === null
      ? { ok: false, error: 'Please select exactly 8 valid cards.' }
      : validateDeckIds(cardIds, bestTrophies, unlockedIds);

    if (!validation.ok) {
      if (wantsJson) {
        return res.status(400).json({ ok: false, error: validation.error });
      }
      const data = await loadDeckPageData(userId);
      return res.status(400).render('deck', {
        username: user.username,
        trophies: Number(user.trophies) || 0,
        bestTrophies,
        gold: Number(user.gold) || 0,
        allCards: ALL_CARDS,
        selectedIds: data ? data.selectedIds : resolveDeck(null, bestTrophies).map((c) => c.id),
        unlockedIds: data ? data.unlockedIds : unlockedIds,
        chestOnlyIds: CHEST_ONLY_IDS,
        cardProgress: data ? data.cardProgress : {},
        upgradeCosts: UPGRADE_COSTS,
        maxCardLevel: MAX_CARD_LEVEL,
        avgMana: data ? data.avgMana : getAverageMana(resolveDeck(null, bestTrophies)),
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

router.post('/upgrade', authCheck, async (req, res) => {
  const userId = req.session.userId;
  const cardId = parseCardId(req.body && req.body.cardId);

  if (cardId === null) {
    return res.status(400).json({ ok: false, error: 'Invalid card ID.' });
  }

  const card = CARD_BY_ID.get(cardId);
  if (!card) {
    return res.status(404).json({ ok: false, error: 'Card not found.' });
  }
  if (!isUpgradableCard(card)) {
    return res.status(400).json({ ok: false, error: `${card.name} cannot be upgraded.` });
  }

  let client;
  let inTransaction = false;

  try {
    client = await pool.connect();
    await client.query('BEGIN');
    inTransaction = true;

    const userResult = await client.query(
      'SELECT id, gold, best_trophies FROM users WHERE id = $1 FOR UPDATE',
      [userId]
    );
    if (userResult.rowCount === 0) {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(401).json({ ok: false, error: 'Please log in again.' });
    }

    const user = userResult.rows[0];
    const bestTrophies = Number(user.best_trophies) || 0;
    const gold = Number(user.gold) || 0;

    await client.query(
      `INSERT INTO user_cards (user_id, card_id, level, copies, in_deck)
       VALUES ($1, $2, 1, 0, FALSE)
       ON CONFLICT (user_id, card_id) DO NOTHING`,
      [userId, cardId]
    );

    const cardRowResult = await client.query(
      'SELECT level, copies, unlocked FROM user_cards WHERE user_id = $1 AND card_id = $2 FOR UPDATE',
      [userId, cardId]
    );
    const cardRow = cardRowResult.rows[0];
    const ownedUnlockedIds = cardRow.unlocked ? [cardId] : [];
    if (!isCardOwned(card, bestTrophies, ownedUnlockedIds)) {
      await client.query('ROLLBACK');
      inTransaction = false;
      const errMsg = isChestOnlyCard(card) && card.unlockTrophies <= bestTrophies
        ? `${card.name} is found in chests.`
        : `${card.name} requires ${card.unlockTrophies} best sigils.`;
      return res.status(400).json({ ok: false, error: errMsg });
    }
    const currentLevel = clampCardLevel(cardRow.level);
    const currentCopies = Math.max(0, Number(cardRow.copies) || 0);

    if (currentLevel >= MAX_CARD_LEVEL) {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(400).json({ ok: false, error: `${card.name} is already max level.` });
    }

    const cost = getUpgradeCost(currentLevel);
    if (!cost || currentCopies < cost.copies) {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(400).json({
        ok: false,
        error: `Need ${cost.copies} copies to reach level ${currentLevel + 1}.`
      });
    }
    if (gold < cost.gold) {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(400).json({
        ok: false,
        error: `Need ${cost.gold} gold to reach level ${currentLevel + 1}.`
      });
    }

    const nextLevel = currentLevel + 1;
    const userUpdate = await client.query(
      'UPDATE users SET gold = gold - $2 WHERE id = $1 RETURNING gold',
      [userId, cost.gold]
    );
    const cardUpdate = await client.query(
      'UPDATE user_cards SET level = $3, copies = copies - $4 WHERE user_id = $1 AND card_id = $2 RETURNING level, copies',
      [userId, cardId, nextLevel, cost.copies]
    );

    await client.query('COMMIT');
    inTransaction = false;

    const updatedGold = Number(userUpdate.rows[0].gold) || 0;
    const updatedLevel = clampCardLevel(cardUpdate.rows[0].level);
    const updatedCopies = Math.max(0, Number(cardUpdate.rows[0].copies) || 0);

    return res.json({
      ok: true,
      cardId,
      level: updatedLevel,
      copies: updatedCopies,
      gold: updatedGold,
      value: getScaledValue(card.value, updatedLevel, card.effectType),
      nextCost: getUpgradeCost(updatedLevel),
      nextValue: updatedLevel < MAX_CARD_LEVEL
        ? getScaledValue(card.value, updatedLevel + 1, card.effectType)
        : null
    });
  } catch (err) {
    if (inTransaction && client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackErr) {
        console.error('Upgrade rollback error:', rollbackErr);
      }
    }
    console.error('Card upgrade error:', err);
    return res.status(500).json({ ok: false, error: 'Failed to upgrade card.' });
  } finally {
    if (client) {
      client.release();
    }
  }
});

module.exports = router;
