const express = require('express');
const pool = require('../config/db');
const authCheck = require('../middleware/authCheck');
const { getOwnedCards, getChestEligibleUnownedCards } = require('../game/cards');
const { getChestItems, resolveAvatar } = require('../game/avatar');
const {
  CHEST_TYPES,
  getUnlockAt,
  isChestReady,
  getChestRemainingSeconds,
  rollChestRewards
} = require('../game/chests');

const router = express.Router();

function parsePositiveId(raw) {
  if (typeof raw === 'number' && Number.isSafeInteger(raw) && raw > 0) return raw;
  if (typeof raw === 'string' && /^\d+$/.test(raw.trim())) {
    const n = Number(raw.trim());
    if (Number.isSafeInteger(n) && n > 0) return n;
  }
  return null;
}

router.post('/start', authCheck, async (req, res) => {
  const userId = req.session.userId;
  const chestId = parsePositiveId(req.body && req.body.chestId);
  if (chestId === null) {
    return res.status(400).json({ ok: false, error: 'Invalid chest ID.' });
  }

  let client;
  let inTransaction = false;

  try {
    client = await pool.connect();
    await client.query('BEGIN');
    inTransaction = true;

    await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [userId]);

    const chestsResult = await client.query(
      'SELECT id, slot, chest_type, unlock_at FROM user_chests WHERE user_id = $1 FOR UPDATE',
      [userId]
    );

    const target = chestsResult.rows.find((row) => Number(row.id) === chestId);
    if (!target) {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(404).json({ ok: false, error: 'Chest not found.' });
    }

    if (target.unlock_at) {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(400).json({ ok: false, error: 'Chest is already unlocking.' });
    }

    const anotherUnlocking = chestsResult.rows.some((row) => Number(row.id) !== chestId && row.unlock_at !== null);
    if (anotherUnlocking) {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(400).json({ ok: false, error: 'Only one chest can unlock at a time.' });
    }

    if (!CHEST_TYPES[target.chest_type]) {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(400).json({ ok: false, error: 'Unknown chest type.' });
    }

    const now = Date.now();
    const unlockAt = getUnlockAt(target.chest_type, now);

    const updateResult = await client.query(
      'UPDATE user_chests SET unlock_at = $2 WHERE id = $1 AND user_id = $3 RETURNING id, slot, chest_type, unlock_at',
      [chestId, unlockAt.toISOString(), userId]
    );

    await client.query('COMMIT');
    inTransaction = false;

    const updated = updateResult.rows[0];
    return res.json({
      ok: true,
      chest: {
        id: Number(updated.id),
        slot: Number(updated.slot),
        chest_type: updated.chest_type,
        unlock_at: updated.unlock_at
      },
      serverNow: now
    });
  } catch (err) {
    if (inTransaction && client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackErr) {
        console.error('Chest start rollback error:', rollbackErr);
      }
    }
    console.error('Chest start error:', err);
    return res.status(500).json({ ok: false, error: 'Could not start chest unlock.' });
  } finally {
    if (client) {
      client.release();
    }
  }
});

router.post('/open', authCheck, async (req, res) => {
  const userId = req.session.userId;
  const chestId = parsePositiveId(req.body && req.body.chestId);
  if (chestId === null) {
    return res.status(400).json({ ok: false, error: 'Invalid chest ID.' });
  }

  let client;
  let inTransaction = false;

  try {
    client = await pool.connect();
    await client.query('BEGIN');
    inTransaction = true;

    const userResult = await client.query(
      'SELECT id, best_trophies, gold, avatar FROM users WHERE id = $1 FOR UPDATE',
      [userId]
    );
    if (userResult.rowCount === 0) {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(401).json({ ok: false, error: 'Please log in again.' });
    }
    const user = userResult.rows[0];

    const chestResult = await client.query(
      'SELECT id, slot, chest_type, unlock_at FROM user_chests WHERE id = $1 AND user_id = $2 FOR UPDATE',
      [chestId, userId]
    );
    if (chestResult.rowCount === 0) {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(404).json({ ok: false, error: 'Chest not found.' });
    }

    const chest = chestResult.rows[0];
    const now = Date.now();
    if (!chest.unlock_at) {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(400).json({ ok: false, error: 'Start unlocking this chest first.' });
    }
    if (!isChestReady(chest, now)) {
      const remaining = getChestRemainingSeconds(chest.unlock_at, now);
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(400).json({
        ok: false,
        error: 'Chest is not ready yet.',
        remainingSeconds: remaining
      });
    }

    const deleted = await client.query(
      'DELETE FROM user_chests WHERE id = $1 AND user_id = $2 RETURNING id',
      [chestId, userId]
    );
    if (deleted.rowCount === 0) {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(404).json({ ok: false, error: 'Chest already opened.' });
    }

    const bestTrophies = Number(user.best_trophies) || 0;
    const unlockedRes = await client.query(
      'SELECT card_id FROM user_cards WHERE user_id = $1 AND unlocked = TRUE FOR UPDATE',
      [userId]
    );
    const unlockedIds = unlockedRes.rows.map((r) => Number(r.card_id));
    const ownedCards = getOwnedCards(bestTrophies, unlockedIds);
    const eligibleUnowned = getChestEligibleUnownedCards(bestTrophies, unlockedIds);

    const ownedItemsRes = await client.query(
      'SELECT item_id FROM user_items WHERE user_id = $1 FOR UPDATE',
      [userId]
    );
    const ownedItemIds = ownedItemsRes.rows.map((r) => String(r.item_id));
    const rewards = rollChestRewards(
      chest.chest_type,
      ownedCards,
      Math.random,
      eligibleUnowned,
      getChestItems(),
      ownedItemIds
    );

    const goldUpdate = await client.query(
      'UPDATE users SET gold = gold + $2 WHERE id = $1 RETURNING gold',
      [userId, rewards.gold]
    );
    if (rewards.newCard) {
      await client.query(
        `INSERT INTO user_cards (user_id, card_id, level, copies, in_deck, unlocked)
         VALUES ($1, $2, 1, 0, FALSE, TRUE)
         ON CONFLICT (user_id, card_id)
         DO UPDATE SET unlocked = TRUE`,
        [userId, rewards.newCard.cardId]
      );
    }
    if (rewards.newItem) {
      await client.query(
        `INSERT INTO user_items (user_id, item_id)
         VALUES ($1, $2)
         ON CONFLICT (user_id, item_id) DO NOTHING`,
        [userId, rewards.newItem.itemId]
      );
    }
    for (const copyReward of rewards.cardCopies) {
      await client.query(
        `INSERT INTO user_cards (user_id, card_id, level, copies, in_deck)
         VALUES ($1, $2, 1, $3, FALSE)
         ON CONFLICT (user_id, card_id)
         DO UPDATE SET copies = user_cards.copies + EXCLUDED.copies`,
        [userId, copyReward.cardId, copyReward.copies]
      );
    }

    await client.query('COMMIT');
    inTransaction = false;

    const meta = CHEST_TYPES[chest.chest_type] || CHEST_TYPES.WOODEN;
    return res.json({
      ok: true,
      chestId,
      slot: Number(chest.slot),
      chestType: chest.chest_type,
      chestName: meta.name,
      gold: Number(goldUpdate.rows[0].gold) || 0,
      avatar: resolveAvatar(user.avatar),
      rewards,
      serverNow: now
    });
  } catch (err) {
    if (inTransaction && client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackErr) {
        console.error('Chest open rollback error:', rollbackErr);
      }
    }
    console.error('Chest open error:', err);
    return res.status(500).json({ ok: false, error: 'Could not open chest.' });
  } finally {
    if (client) {
      client.release();
    }
  }
});

module.exports = router;
