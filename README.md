# SpellForge Tactics

A real-time, mobile-first 1v1 elemental card duel game built with Node.js, Express, Socket.io, EJS, and PostgreSQL. Two mages battle across 5 themed arenas using customizable 8-card decks drawn from 80 elemental spells.

## Tech Stack

- **Backend:** Node.js, Express.js (`^4.18.2`), Socket.io (`^4.7.2`)
- **Database:** PostgreSQL (`pg` + `connect-pg-simple` session store)
- **Auth:** `express-session`, `bcryptjs` (login by username or email)
- **Frontend:** EJS templates, vanilla JS, inline SVG art and spell animations
- **Testing & Dev:** Node built-in test runner (`node --test`), `nodemon`
- **Deployment:** Render

## Features

- **Accounts & sessions:** Register with username (3–50 chars, no `@`), unique email (stored lowercased), and password (8 chars min, 72 bytes max). Log in with either email or username. Sessions are stored in PostgreSQL (`session` table) with a 30-day rolling cookie (`httpOnly`, `sameSite: 'lax'`, `secure` in production).
- **Server-authoritative combat:** All card validation, mana, shields, burn, sudden death, turn timers, Rune Clash toss, and win checks run on the server.
- **80 elemental cards:** 20 each of Fire, Water, Earth, and Air. Ids 1–8 are always owned (`DEFAULT_DECK`). In each tier of 6 (100–1,200 best sigils, `best_trophies` column), the first 3 unlock automatically and the last 3 enter the chest/shop pool and are saved permanently as `user_cards.unlocked` once obtained. Losing never re-locks cards.
- **Deck builder (`/deck`, Spellbook):** Two-page Spellbook with a 4×2 battle deck, average mana, mana curve, element balance, swap-on-full-deck, unsaved-change warnings, search, sort (cost/level/name), Owned & Upgradable filters, animated element scrollbar, and Lv 1–5 card upgrades.
- **Card levels & upgrades:** Levels 1–5 add 8% of base value per level (rounded) for `DAMAGE`, `HEAL`, `SHIELD`, `PIERCE`, `DRAIN`, and `BURN` (`DRAW` and `MANA` cannot be upgraded). Costs to reach Lv 2/3/4/5: 2/4/10/20 copies and 50/150/400/1000 gold.
- **Sigil-based matchmaking:** Pairs humans within 100 sigils, widening by 100 every 3 seconds, with a Cancel button (`LEAVE_QUEUE`).
- **Ranked bot fallback & practice mode:** After 10 seconds with no human opponent, ranked matchmaking pairs you against a computer-controlled player from the database (`is_bot = TRUE`, chosen among closest sigils) with an ordinary gamer username, saved deck, and sigil-scaled card levels. Ranked bot turns take 0.9–2.5 seconds. These matches count as real ranked duels (sigils, gold, card copies, chests, and match history). Practice mode (`Practice vs Bot`) pits you against one of 4 named bots (`Yashswani`, `Aggressor`, `Guardian`, `Healer`, 900 ms turn delay) with no rating or database changes.
- **Training Arena (guided tutorial):** 3 scripted lessons against `Training Dummy` (Mana & Casting; Shields & Healing; Burn, Pierce & Draw) with the player moving first, no Rune Clash, no turn timer, a 20 HP safety floor, a non-blocking coach panel, and an always-visible Skip button. Completing all 3 lessons awards 100 gold exactly once (tracked via `users.training_step`); skipping or replaying awards nothing.
- **Rune Clash first-turn toss:** 5 runes (`FIRE`, `AIR`, `EARTH`, `WATER`, `AETHER`), each beating the next two cyclically; ties break by higher sigils, then randomly. Missing picks auto-pick randomly after 10 seconds; reveal lasts 2.5 seconds.
- **30-second turn timer:** Human turns (outside Training) have a 30-second countdown (red warning phase in the last 10 seconds). Three consecutive timeouts by one player forfeit the match.
- **Sudden death:** Starting at turn 40, the player starting a turn takes 5 shield-ignoring damage, increasing by 5 every 2 turns.
- **5 sigil arenas & Arena Road (`/arena/road`):** Ember Hollow (0), Tidal Citadel (200), Emerald Ruins (500), Crimson Forge (800), and Astral Sanctum (1100), each with its own full-screen illustrated SVG scenery in combat (embers, tides, ruins, forge, stars). Matches use the arena theme of the higher-sigil player. Tap the lobby arena bar to view Arena Road.
- **Timed reward chests:** Ranked wins drop a chest into one of 4 slots (`user_chests`), with only one unlocking at a time. Opening and unlocking are validated server-side with row locks and server timestamps.
- **Leaderboard & player profiles:** Centred top 50 leaderboard (`/leaderboard`) with a top-three podium, rank titles (`Apprentice` 0, `Adept` 200, `Spellbinder` 400, `Battlemage` 700, `Archmage` 1000, `Grand Arcane` 1200), win rates, viewer highlight, pinned rank row outside top 50, and player profiles (`/player/:id`) showing stats, battle deck, avatar, and last 20 matches.
- **Avatar editor (`/avatar`):** Customize robe, hat, staff, and aura (5 starter, 3 chest, and 6 shop-exclusive items per slot across `common`, `rare`, and `epic` — 56 total) with live inline SVG preview, locked chest/shop previews, and server-side ownership checks. Displayed in the lobby, arena, profile, and live spectating.
- **Arcane Market (`/shop`):** Full-catalog fitting room selling all 36 chest/shop avatar items (`common` 200, `rare` 500, `epic` 1200 gold) and all 36 chest-only cards (`200 + 50 × tier` gold; cards above `best_trophies` are locked until reached). Up to 8 unowned avatar items (at least one per slot when available) and up to 4 eligible cards are featured each UTC day as **Daily Deals at 20% off** (`shop_offers`); everything else is full price. Includes category tabs, rarity filters, a Hide owned toggle, and transactional row-locked purchases.
- **Live spectating (`/watch`, `/watch/:roomId`):** Logged-in players can browse ongoing ranked matches sorted highest sigils first and watch live in a separate Socket.io room (`spectate:<roomId>`) capped at 50 viewers per match. Spectators receive a strict allow-listed view (names, avatars, sigils, HP, shield, burn, mana, hand count, arena, sudden death damage, viewer count, revealed toss results, played card animations, timeouts, and winner) — never hands, decks, discard piles, socket IDs, rewards, gold, bot flags, or unrevealed rune picks. Practice and training duels are never listed or watchable.
- **Rate limiting:** In-memory limits protect login (10 failed attempts / 15 min per IP + identifier, 50 / 15 min per IP; successful login clears the identifier count), registration (5 attempts / hour per IP), and Socket.io game events (20 events / 5 sec per user).
- **Battle log, custom scrollbars & VFX:** Original inline SVG art for all 80 cards, animated spell effects, burn ticks, floating numbers, element-themed draggable scrollbar on the deck card list, thin static arcane scrollbars elsewhere, `prefers-reduced-motion` support, custom SVG favicon, and a History drawer showing recent cards plus a 50-entry battle log.

## Reward Chests & Drop Odds

| Chest | Drop Weight | Unlock Time | Gold Range | Card Copies (Stacks) | New Card Chance | Avatar Item Chance (Rarities) |
| --- | --- | --- | --- | --- | --- | --- |
| Wooden | 60% | 15 min | 25–45 | 3 (2 stacks) | 25% | 15% (`common`) |
| Silver | 25% | 1 hr | 60–100 | 6 (2 stacks) | 50% | 30% (`common`, `rare`) |
| Golden | 12% | 3 hr | 150–240 | 12 (3 stacks) | 100% | 60% (`rare`, `epic`) |
| Magic | 3% | 8 hr | 350–520 | 24 (4 stacks) | 100% | 100% (`epic`) |

New cards come only from unowned chest-pool cards in tiers at or below `best_trophies`. Avatar items come only from unowned `chest`-source items of the chest's allowed rarities (shop-exclusive items never drop from chests). Card copies go to owned upgradable cards.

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
- Decks contain 8 unique owned cards, doubled and shuffled to 16 at match start. Empty decks reshuffle the discard pile without doubling.
- Ranked wins award +30 sigils, 50 gold, 4 card copies (split over 2 random owned upgradable cards), and a reward chest if one of the 4 slots is free. Ranked losses deduct up to 20 sigils (never below 0).
- Auto-pass advances the turn if a player has no playable card (capped at 2 consecutive skips).
- Ranked bot matches note: ranked matchmaking may pair you against computer-controlled players that use ordinary gamer usernames. Disconnecting from a ranked match (including against a ranked bot) forfeits after a 5-second grace period.

## Project Structure

```text
config/         PostgreSQL connection pool (db.js)
db/             Base schema (schema.sql) and additive migrations (001–009)
game/           Pure game rules: arenas, avatar, bots, botSeed, cards, chests, deck,
                engine, matchmaking, progression, ranking, shop, spectate, toss,
                training, turnTimer
middleware/     Express auth guard (authCheck.js) and in-memory rate limiter (rateLimit.js)
public/         favicon.svg, CSS (arena, cards, deckbook, lobby, menu, shop, watch),
                and client JS (arena-effects, avatar, card-art, chests, deck,
                scrollbar, shop, spell-effects, toss, tutorial, watch)
routes/         Express routes: arena, auth, avatar, chest, deck, leaderboard,
                lobby, player, shop, watch
scripts/        migrate.js, seed-bots.js, rename-bots.js
sockets/        Socket.io auth, matchmaking, timers, spectating, and duel lifecycle (gameSocket.js)
test/           Unit tests run with node:test (16 test files)
views/          EJS templates: splash, login, register, lobby, arena, arenas,
                avatar, deck, leaderboard, player, shop, watch, watchMatch
server.js       App entry point
```

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your values (never commit `.env`).
3. On a new PostgreSQL database, apply the base schema:
   ```bash
   psql "$DATABASE_URL" -f db/schema.sql
   ```
4. Apply additive migrations:
   ```bash
   npm run migrate
   ```
5. Seed 40 ranked bot players (preview first without `--apply`; does nothing if any `is_bot = TRUE` row already exists):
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

### Environment Variables

All variables listed in `.env.example` and read by the server:

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string (SSL enabled in `config/db.js`) |
| `SESSION_SECRET` | Strong random secret (required when `NODE_ENV=production`) |
| `PORT` | HTTP port (defaults to `3000`) |
| `NODE_ENV` | `development` or `production` (`production` enables `trust proxy` and `secure` cookies) |

### npm Scripts

| Script | Command | Purpose |
| --- | --- | --- |
| `npm start` | `node server.js` | Start the production server |
| `npm run dev` | `nodemon server.js` | Start with auto-restart in development |
| `npm test` | `node --test` | Run unit tests in `test/` |
| `npm run migrate` | `node scripts/migrate.js` | Run additive SQL migrations in order inside one transaction |
| `npm run seed:bots` | `node scripts/seed-bots.js` | Preview 40 ranked bot players (pass `-- --apply` to insert) |
| `npm run rename:bots` | `node scripts/rename-bots.js` | Preview renaming `is_bot = TRUE` users to casual handles (pass `-- --apply` to update) |

## Database Migrations

Run `npm run migrate` after applying `db/schema.sql` on a fresh database. All migrations execute in filename order inside a single transaction and are safe to re-run:

- `001_progression.sql` — adds `trophies`, `best_trophies`, `gold`, and `is_bot` to `users`, sigil-change columns to `match_history`, and creates `user_cards`.
- `002_sessions.sql` — creates the PostgreSQL `session` table used by `connect-pg-simple` (30-day rolling sessions).
- `003_email.sql` — adds nullable `users.email` with a case-insensitive unique index.
- `004_chests.sql` — creates `user_chests` for the 4 timed reward chest slots.
- `005_card_unlocks.sql` — adds `user_cards.unlocked` and backfills existing users once (skipped on re-runs).
- `006_avatar.sql` — adds nullable `users.avatar` JSONB for customized mage looks.
- `007_items.sql` — creates `user_items` for permanently unlocked chest/shop avatar items.
- `008_shop.sql` — creates `shop_offers` for per-user daily UTC shop deals.
- `009_training.sql` — adds `users.training_step` (`0..3`) and sets existing accounts to `3` only on first run.

## Render Deployment

Configure your Render Web Service as follows:

- **Build Command:** `npm install`
- **Start Command:** `npm start`
- **Instances:** Run a **single instance**. Active duels, matchmaking queues, timers, spectator lists, and rate limiters live in process memory.
- **Restarts:** Any ongoing matches and queues are lost when the server restarts. User accounts, sessions, cards, items, chests, daily deals, and match history persist in PostgreSQL.

Environment variables:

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
- Draft mode
- 2v2 battles
- Tournaments
- Smarter bot strategy
- Match replays

### Progression
- Daily quests
- Achievements
- Seasonal rankings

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
