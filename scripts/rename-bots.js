require('dotenv').config();

const pool = require('../config/db');
const {
  BOT_USERNAMES,
  BACKUP_USERNAMES,
  isValidBotUsername
} = require('../game/botSeed');

const applyChanges = process.argv.includes('--apply');
const CANDIDATE_NAMES = [...BOT_USERNAMES, ...BACKUP_USERNAMES].filter(isValidBotUsername);
const CANDIDATE_LOWER = new Set(CANDIDATE_NAMES.map((n) => n.toLowerCase()));

function planRenames(botRows, nonBotLowerSet) {
  const usedLower = new Set(nonBotLowerSet);
  const assignments = new Map();

  for (const bot of botRows) {
    const lower = String(bot.username || '').toLowerCase();
    if (CANDIDATE_LOWER.has(lower) && isValidBotUsername(bot.username) && !usedLower.has(lower)) {
      assignments.set(bot.id, bot.username);
      usedLower.add(lower);
    }
  }

  let candidateIdx = 0;
  for (const bot of botRows) {
    if (assignments.has(bot.id)) continue;

    let chosen = null;
    while (candidateIdx < CANDIDATE_NAMES.length) {
      const next = CANDIDATE_NAMES[candidateIdx++];
      if (!usedLower.has(next.toLowerCase())) {
        chosen = next;
        break;
      }
    }

    if (!chosen) {
      const base = String(bot.username || 'player').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 16) || 'player';
      let suffix = 2;
      while (!chosen) {
        const numbered = `${base}_${suffix++}`;
        if (isValidBotUsername(numbered) && !usedLower.has(numbered.toLowerCase())) {
          chosen = numbered;
        }
      }
    }

    assignments.set(bot.id, chosen);
    usedLower.add(chosen.toLowerCase());
  }

  return botRows
    .map((bot) => ({
      id: bot.id,
      oldUsername: bot.username,
      newUsername: assignments.get(bot.id)
    }))
    .filter((entry) => entry.oldUsername !== entry.newUsername);
}

async function run() {
  let client;
  let inTransaction = false;

  try {
    client = await pool.connect();

    if (applyChanges) {
      await client.query('BEGIN');
      inTransaction = true;
    }

    const botRes = await client.query(
      applyChanges
        ? 'SELECT id, username FROM users WHERE is_bot = TRUE ORDER BY id ASC FOR UPDATE'
        : 'SELECT id, username FROM users WHERE is_bot = TRUE ORDER BY id ASC'
    );
    const humanRes = await client.query(
      'SELECT LOWER(username) AS uname FROM users WHERE is_bot = FALSE'
    );

    const nonBotLower = new Set(humanRes.rows.map((r) => String(r.uname)));
    const changes = planRenames(botRes.rows, nonBotLower);

    if (changes.length === 0) {
      console.log(`Checked ${botRes.rowCount} ranked bot(s). No username changes needed.`);
      if (inTransaction) {
        await client.query('COMMIT');
        inTransaction = false;
      }
      return;
    }

    console.log(`${applyChanges ? 'Renaming' : 'Previewing'} ${changes.length} ranked bot(s):`);
    for (const entry of changes) {
      console.log(`  ${entry.oldUsername} -> ${entry.newUsername}`);
    }

    if (!applyChanges) {
      console.log('\nPreview mode only. No database changes made. Pass --apply to rename.');
      return;
    }

    for (const entry of changes) {
      await client.query(
        'UPDATE users SET username = $2 WHERE id = $1 AND is_bot = TRUE',
        [entry.id, entry.newUsername]
      );
    }

    await client.query('COMMIT');
    inTransaction = false;
    console.log(`\nSuccessfully renamed ${changes.length} ranked bot(s).`);
  } catch (err) {
    if (inTransaction && client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackErr) {
        console.error('Rename rollback error:', rollbackErr);
      }
    }
    console.error('Failed to rename ranked bots:', err);
    process.exitCode = 1;
  } finally {
    if (client) {
      client.release();
    }
    await pool.end();
  }
}

run();
