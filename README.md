# SpellForge Tactics

A real-time, mobile-first 1v1 elemental card duel game built with Node.js, Express, Socket.io, EJS, and PostgreSQL. Two mages battle across 5 themed arenas using customizable 8-card decks drawn from 80 elemental spells.

## Tech Stack

- **Backend:** Node.js, Express.js, Socket.io
- **Database:** PostgreSQL (`pg` + `connect-pg-simple` session store)
- **Auth:** `express-session`, `bcryptjs` (login by username or email)
- **Frontend:** EJS templates, vanilla JS, inline SVG art and spell animations
- **Deployment:** Render

## Features

- **Server-authoritative combat:** All card validation, mana, shields, burn, sudden death, turn timers, Rune Clash toss, and win checks run on the server.
- **80 elemental cards:** 20 each of Fire, Water, Earth, and Air. Ids 1–8 are always owned. In each tier of 6 (100–1,200 best sigils, `best_trophies` column), the first 3 unlock automatically and the last 3 enter the chest pool and are stored permanently as `user_cards.unlocked` once found. Losing never re-locks cards.
- **Deck builder (`/deck`, Spellbook):** Two-page Spellbook with a 4×2 battle deck, average mana, mana curve, element balance, swap-on-full-deck, unsaved-change warnings, search, sort (cost/level/name), Owned & Upgradable filters, animated element scrollbar, and Lv 1–5 card upgrades.
- **Card levels & upgrades:** Levels 1–5 add 8% of base value per level for `DAMAGE`, `HEAL`, `SHIELD`, `PIERCE`, `DRAIN`, and `BURN` (`DRAW` and `MANA` cannot be upgraded). Costs to reach Lv 2/3/4/5: 2/4/10/20 copies and 50/150/400/1000 gold.
- **Sigil-based matchmaking:** Pairs humans within 100 sigils, widening by 100 every 3 seconds, with a Cancel button (`LEAVE_QUEUE`).
- **Ranked bot fallback & practice mode:** After 10 seconds with no human opponent, ranked matchmaking pairs you against a computer-controlled player from the database (`is_bot = TRUE`) with an ordinary gamer username, saved deck, and sigil-scaled card levels. These matches count as real ranked duels (sigils, gold, card copies, chests, and match history). Practice mode (`Practice vs Bot`) pits you against one of 4 named bots (`Yashswani`, `Aggressor`, `Guardian`, `Healer`) with no rating or database changes.
- **Training Arena (guided tutorial):** 3 scripted lessons against `Training Dummy` (Mana & Casting; Shields & Healing; Burn, Pierce & Draw) with no Rune Clash, no turn timer, a non-blocking coach panel, and an always-visible Skip button. Completing all 3 lessons awards 100 gold exactly once (tracked via `users.training_step`); skipping or replaying awards nothing.
- **Rune Clash first-turn toss:** 5 runes (`FIRE`, `AIR`, `EARTH`, `WATER`, `AETHER`), each beating the next two cyclically; ties break by higher sigils, then randomly.
- **30-second turn timer:** Human turns have a 30-second countdown (red in the last 10 seconds). Three consecutive timeouts by one player forfeit the match.
- **Sudden death:** Starting at turn 40, the player starting a turn takes 5 shield-ignoring damage, increasing by 5 every 2 turns.
- **5 sigil arenas & Arena Road (`/arena/road`):** Ember Hollow (0), Tidal Citadel (200), Emerald Ruins (500), Crimson Forge (800), and Astral Sanctum (1100), each with its own full-screen illustrated SVG scenery in combat (embers, tides, ruins, forge, stars). Matches use the arena theme of the higher-sigil player. Tap the lobby arena bar to view the Arena Road.
- **Timed reward chests:** Ranked wins drop a chest into one of 4 slots (`Wooden` 60% / 15m, `Silver` 25% / 1h, `Golden` 12% / 3h, `Magic` 3% / 8h). New card drop chance per chest: Wooden 25%, Silver 50%, Golden 100%, Magic 100% (from eligible unowned chest-pool cards). Avatar item drop chance per chest: Wooden 15% (common), Silver 30% (common/rare), Golden 60% (rare/epic), Magic 100% (epic). Only one chest unlocks at a time; unlocking and opening are validated server-side with row locks and server timestamps.
- **Leaderboard & player profiles:** Centred top 50 leaderboard (`/leaderboard`) with a top-three podium, rank titles, win rates, viewer highlight, pinned rank row outside top 50, and player profiles (`/player/:id`) showing stats, battle deck, and last 20 matches.
- **Live spectating (`/watch`):** Logged-in players can browse live ongoing ranked matches sorted highest Sigils first and watch `/watch/:roomId` with a strict allow-listed view (names, avatars, Sigils, HP, shield, burn, mana, hand count, arena, played card animations, and winner — never hands, decks, rewards, or bot markers). Practice and training duels are never watchable. Separate Socket.io rooms, rate-limited events, and a 50-viewer cap per match.
- **Avatar editor (`/avatar`):** Customize robe, hat, staff, and aura (5 starter, 3 chest, and 6 shop-exclusive items per slot across common, rare, and epic) with live inline SVG preview, locked chest/shop previews, and server-side ownership checks. Displayed in the lobby, arena, and profile.
- **Arcane Market (`/shop`):** Full-catalog fitting room selling all 36 chest/shop avatar items and all 36 chest-only cards for gold (cards above `best_trophies` are locked until reached). Today's saved offers appear as **Daily Deals at 20% off**; everything else is full price. Includes category tabs, rarity filters, a Hide owned toggle, and transactional row-locked purchases.
- **Rate limiting:** In-memory limits protect login (10 failed attempts / 15m per IP + identifier, 50 per IP; cleared on successful login for that identifier), registration (5 attempts / hour per IP), and Socket.io game events (20 events / 5s per user).
- **Battle log, custom scrollbars & VFX:** Original inline SVG art for all 80 cards, animated spell effects, burn ticks, floating numbers, element-themed draggable scrollbar on the deck card list, thin static arcane scrollbars elsewhere, `prefers-reduced-motion` support, and a History drawer showing recent cards plus a 50-entry battle log.

## Card Effects

| Effect | Description | Upgradable |
| --- | --- | --- |
| `DAMAGE` | Deals damage absorbed by shield before HP. | Yes |
| `HEAL` | Restores HP up to `maxHp` (100). | Yes |
| `SHIELD` | Adds shield points that absorb incoming `DAMAGE`, `DRAIN`, and `BURN`. | Yes |
| `PIERCE` | Deals damage directly to HP, ignoring shields. | Yes |
| `DRAIN` | Deals damage (blocked by shield), then heals by the HP actually removed. | Yes |
| `BURN` | Deals damage at the start of the target's next 3 turns (absorbed by shield); re-applying keeps the higher damage and resets to 3 turns. | Yes |
| `DRAW` | Draws cards up to the hand limit of 5. | No |
| `MANA` | Gains bonus mana this turn (max 10; limit 1 `MANA` card per turn). | No |

## Game Rules

- Starting HP: 100, starting mana: 1 (grows by +1 per turn up to 10), starting hand: 3 cards (hand limit 5).
- Decks contain 8 unique unlocked cards, doubled and shuffled to 16 at match start. Empty decks reshuffle the discard pile without doubling.
- Ranked wins award +30 sigils, 50 gold, 4 card copies (split over 2 random unlocked upgradable cards), and a reward chest if a slot is free. Ranked losses deduct up to 20 sigils (never below 0).
- Auto-pass advances the turn if a player has no playable card (capped at 2 consecutive skips).
- Ranked bot matches note: ranked matchmaking may pair you against computer-controlled players that use ordinary gamer usernames. Disconnecting from a ranked match (including against a ranked bot) forfeits after a 5-second grace period.

## Project Structure

```text
config/         PostgreSQL connection pool (db.js)
db/             Base schema (schema.sql) and additive migrations:
                001_progression.sql, 002_sessions.sql, 003_email.sql, 004_chests.sql
game/           Pure game rules: cards, engine, bots, toss, deck, progression,
                arenas, chests, matchmaking, ranking, turnTimer, botSeed
middleware/     Express auth middleware (authCheck.js)
public/         CSS (arena, cards, menu) and client JS (card-art, spell-effects,
                arena-effects, toss, deck, chests, scrollbar)
routes/         Express routes: auth, lobby, arena, deck, chests, leaderboard, player
scripts/        Database migration (migrate.js) and ranked bot seeder (seed-bots.js)
sockets/        Socket.io auth, matchmaking, timers, and duel lifecycle (gameSocket.js)
test/           Unit tests run with node:test
views/          EJS templates (splash, login, register, lobby, arena, deck, leaderboard, player)
server.js       App entry point
```

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your values (never commit `.env`).
3. On a new PostgreSQL database, run the base schema:
   ```bash
   psql "$DATABASE_URL" -f db/schema.sql
   ```
4. Apply additive migrations:
   ```bash
   npm run migrate
   ```
5. Optionally seed 40 ranked bot players (preview first without `--apply`):
   ```bash
   npm run seed:bots
   npm run seed:bots -- --apply
   ```
6. Start the server (or use `npm run dev` for nodemon auto-restart):
   ```bash
   npm start
   ```
7. Run the test suite:
   ```bash
   npm test
   ```

### npm Scripts

| Script | Command | Purpose |
| --- | --- | --- |
| `npm start` | `node server.js` | Start the production server |
| `npm run dev` | `nodemon server.js` | Start with auto-restart in development |
| `npm test` | `node --test` | Run unit tests in `test/` |
| `npm run migrate` | `node scripts/migrate.js` | Run additive SQL migrations in order inside one transaction |
| `npm run seed:bots` | `node scripts/seed-bots.js` | Preview 40 ranked bot players (pass `-- --apply` to insert) |

## Database Migrations

Run `npm run migrate` after applying `db/schema.sql` on a fresh database. All migrations are additive and safe to re-run:

- `001_progression.sql` — adds `trophies`, `best_trophies`, `gold`, and `is_bot` to `users`, sigil-change columns to `match_history`, and creates `user_cards`.
- `002_sessions.sql` — creates the PostgreSQL `session` table used by `connect-pg-simple` (30-day rolling sessions).
- `003_email.sql` — adds nullable `users.email` with a case-insensitive unique index.
- `004_chests.sql` — creates `user_chests` for the 4 timed reward chest slots.
- `005_card_unlocks.sql` — adds `user_cards.unlocked` and backfills existing users once (skipped on re-runs).
- `006_avatar.sql` — adds nullable `users.avatar` JSONB for customized mage looks.
- `007_items.sql` — creates `user_items` for permanently unlocked chest avatar items.
- `008_shop.sql` — creates `shop_offers` for per-user daily UTC shop offers.
- `009_training.sql` — adds `users.training_step` (`0..3`) and sets existing accounts to `3` only on first run.

## Render Deployment

Set these environment variables in your Render Web Service:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string (SSL enabled) |
| `SESSION_SECRET` | Strong random secret (required in production) |
| `NODE_ENV` | `production` (enables `trust proxy` and `secure` session cookies) |
| `PORT` | Assigned automatically by Render (defaults to `3000` locally) |

## Future Scope

The following are planned ideas and are not yet built:

### Accounts
- Password reset
- Email verification
- Google sign-in
- Account settings and username change

### Social
- Friends list
- Private rooms with invite codes
- Rematch button
- In-match emotes
- Clans

### Gameplay
- Tutorial for new players
- Draft mode
- 2v2 battles
- Tournaments
- Smarter bot strategy
- Match replays

### Progression
- Daily quests
- Achievements
- Seasonal rankings
- Card shop

### Experience
- Sound effects and music
- Installable mobile app (PWA)
- Hindi and other languages

### Engineering
- Shared state (Redis) so matches survive restarts and the server can scale

## Author

Built by **Yashswani Soni**

## License

MIT © 2026 Yashswani Soni
