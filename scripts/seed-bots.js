require('dotenv').config();

const pool = require('../config/db');
const {
  BACKUP_USERNAMES,
  createSeededRng,
  isValidBotUsername,
  generateRankedBots,
  summarizeSpread
} = require('../game/botSeed');

const applyChanges = process.argv.includes('--apply');

function avgLevel(cards) {
  if (!cards || cards.length === 0) return '1.0';
  const sum = cards.reduce((acc, c) => acc + c.level, 0);
  return (sum / cards.length).toFixed(1);
}

function assignSafeUsernames(bots, takenLowerSet) {
  const used = new Set(takenLowerSet);
  const backups = BACKUP_USERNAMES.filter(isValidBotUsername);
  let backupIdx = 0;

  for (const bot of bots) {
    let candidate = bot.username;
    if (used.has(candidate.toLowerCase())) {
      candidate = null;
      while (backupIdx < backups.length) {
        const next = backups[backupIdx++];
        if (!used.has(next.toLowerCase())) {
          candidate = next;
          break;
        }
      }
      if (!candidate) {
        let suffix = 2;
        while (!candidate) {
          const base = bot.username.slice(0, 17);
          const numbered = `${base}_${suffix++}`;
          if (isValidBotUsername(numbered) && !used.has(numbered.toLowerCase())) {
            candidate = numbered;
          }
        }
      }
      bot.username = candidate;
    }
    used.add(bot.username.toLowerCase());
  }
}

function printPreview(bots, matches) {
  const sorted = bots.slice().sort((a, b) => b.trophies - a.trophies || b.wins - a.wins || a.username.localeCompare(b.username));
  const minTrophies = sorted[sorted.length - 1].trophies;
  const maxTrophies = sorted[0].trophies;

  console.log(`Generated ${bots.length} ranked bots and ${matches.length} chronological matches.`);
  console.log(`Trophy range: ${minTrophies} - ${maxTrophies}`);
  console.log(`Date range: ${matches[0].played_at} -> ${matches[matches.length - 1].played_at}`);
  console.log('\nTop 10 Bots:');
  for (let i = 0; i < Math.min(10, sorted.length); i++) {
    const b = sorted[i];
    console.log(
      `${String(i + 1).padStart(2, ' ')}. ${b.username.padEnd(14, ' ')} ` +
      `trophies=${String(b.trophies).padStart(4, ' ')} best=${String(b.best_trophies).padStart(4, ' ')} ` +
      `W/L=${String(b.wins).padStart(2, ' ')}/${String(b.losses).padStart(2, ' ')} avgLv=${avgLevel(b.cards)}`
    );
  }
  console.log('\nTrophy Spread:');
  for (const bucket of summarizeSpread(bots)) {
    const bar = '#'.repeat(bucket.count);
    console.log(`  ${bucket.label.padEnd(10, ' ')} ${String(bucket.count).padStart(2, ' ')} ${bar}`);
  }
}

async function run() {
  const rng = createSeededRng(20261230);
  const { bots, matches } = generateRankedBots({ rng });

  if (!applyChanges) {
    printPreview(bots, matches);
    console.log('\nPreview mode only. No database changes made. Pass --apply to seed.');
    await pool.end();
    return;
  }

  let client;
  let inTransaction = false;

  try {
    client = await pool.connect();

    const existingBots = await client.query('SELECT 1 FROM users WHERE is_bot = TRUE LIMIT 1');
    if (existingBots.rowCount > 0) {
      console.log('Bot players already exist (is_bot = TRUE). Doing nothing.');
      return;
    }

    const existingUsers = await client.query('SELECT LOWER(username) AS uname FROM users');
    const takenNames = new Set(existingUsers.rows.map((r) => r.uname));
    assignSafeUsernames(bots, takenNames);

    await client.query('BEGIN');
    inTransaction = true;

    const insertedIds = [];
    for (const bot of bots) {
      const result = await client.query(
        `INSERT INTO users (username, email, password_hash, trophies, best_trophies, wins, losses, gold, is_bot)
         VALUES ($1, NULL, '!', $2, $3, $4, $5, $6, TRUE)
         RETURNING id`,
        [bot.username, bot.trophies, bot.best_trophies, bot.wins, bot.losses, bot.gold]
      );
      const userId = result.rows[0].id;
      insertedIds[bot.index] = userId;

      for (const card of bot.cards) {
        await client.query(
          `INSERT INTO user_cards (user_id, card_id, level, copies, in_deck, unlocked)
           VALUES ($1, $2, $3, $4, TRUE, TRUE)`,
          [userId, card.card_id, card.level, card.copies]
        );
      }
    }

    for (const match of matches) {
      await client.query(
        `INSERT INTO match_history (winner_id, loser_id, turns_played, winner_trophy_change, loser_trophy_change, played_at)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          insertedIds[match.winnerIndex],
          insertedIds[match.loserIndex],
          match.turns_played,
          match.winner_trophy_change,
          match.loser_trophy_change,
          match.played_at
        ]
      );
    }

    await client.query('COMMIT');
    inTransaction = false;
    console.log(`Seeded ${bots.length} ranked bots and ${matches.length} matches.`);
    printPreview(bots, matches);
  } catch (err) {
    if (inTransaction && client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackErr) {
        console.error('Seed rollback error:', rollbackErr);
      }
    }
    console.error('Failed to seed ranked bots:', err);
    process.exitCode = 1;
  } finally {
    if (client) {
      client.release();
    }
    await pool.end();
  }
}

run();
