# SpellForge Tactics

A real-time 1v1 elemental card duel game. Two mages face off, casting Fire, Water, Earth, and Air spells to manage mana, shields, and HP until one is defeated.

## Tech Stack

- **Backend:** Node.js, Express.js
- **Real-time:** Socket.io
- **Database:** PostgreSQL (hosted on Neon.tech)
- **Auth:** express-session, bcryptjs
- **Views:** EJS + Tailwind CSS (via CDN)
- **Deployment:** Render

## Features

- User registration/login with hashed passwords and session-based auth
- Real-time matchmaking queue that pairs two players into a private duel room
- Server-authoritative turn-based combat engine (mana, HP, shields, card draw, win detection — all validated server-side to prevent cheating)
- A discard-and-reshuffle deck system so matches can run indefinitely without running out of cards
- Live-updating Arcane Rating leaderboard, backed by PostgreSQL
- Persistent match history and win/loss/rating tracking per user
- Dark arcane visual theme with element-coded card styling (Fire, Water, Earth, Air)

## Project Structure

```
config/ - PostgreSQL connection pool
middleware/ - Auth-check middleware for protected routes
routes/ - Express route handlers (auth, lobby, arena, leaderboard)
sockets/ - Socket.io matchmaking + game engine (server-authoritative)
views/ - EJS templates (login, register, lobby, arena, leaderboard, splash)
server.js - App entry point, mounts routes + initializes sockets
schema.sql - Database schema (not committed here, run manually in Neon)
```

## Setup

1. Clone the repo and run `npm install`
2. Create a `.env` file based on `.env.example` with your own `DATABASE_URL`, `SESSION_SECRET`, and `PORT`
3. Run the database schema (users, spell_cards, match_history tables) against your PostgreSQL instance
4. Run `npm start` (or `npm run dev` for auto-restart during development)

## Bugs Encountered During Development (and How They Were Fixed)

Building this surfaced several real bugs worth documenting, since they're common pitfalls in real-time multiplayer apps:

**1. Socket room membership lost on page navigation**
When a player moved from the Lobby page to the Arena page, the browser created a brand new Socket.io connection, which was never added to the private game room created during matchmaking. This meant the new socket never received game state broadcasts. Fixed by adding a `REJOIN_ROOM` event: when the Arena page loads, it sends its userId and roomId to the server, which re-joins that socket to the correct room and immediately sends back the current game state.

**2. False "opponent disconnected" on every match**
Because of the socket-per-page-navigation behavior above, the *old* Lobby socket would fire a `disconnect` event right after matchmaking (since the player was just switching pages, not actually leaving). The server was treating any disconnect from a matched player's userId as a real disconnect, instantly ending every match. Fixed by tracking the *current active socketId* per player inside the duel state, only treating a disconnect as real if it came from that exact socket, and adding a 5-second grace period with `REJOIN_ROOM` cancelling the pending disconnect if the player reconnects in time.

**3. Empty hands despite available mana**
Each player's deck only contained 8 unique cards, with 3 dealt to the starting hand and no way to replenish beyond the remaining 5. In longer matches, hands would go empty even with mana to spare. Fixed by doubling the deck to 16 cards at the start of a match.

**4. Cards vanishing entirely over long matches**
Even after fix #3, very long matches still saw hands empty out and never recover, despite deck-refill logic being in place. Diagnostic logging (tracking hand + deck + discard pile count, which should always sum to 16) revealed the discard pile was permanently stuck at 0 — the line that pushes a played card into the discard pile had been shown in a code review but never actually written to the real file on disk. Verified directly via `Get-Content | Select-String` and re-added the missing line, permanently fixing the deck depletion bug.

**5. Discard pile reshuffle silently doubling deck size**
While fixing the discard pile, the reshuffle function reused the same `shuffleDeck()` helper used for building the initial 16-card deck — which doubles whatever it's given. Reshuffling an already-played discard pile through it caused the deck silently grow larger every time it emptied and reshuffled. Fixed by creating a separate `shuffleArray()` helper that shuffles without doubling, used specifically for discard pile reshuffles.

**6. Players stuck with unplayable hands**
If a player had cards in hand but couldn't afford any of them with current mana, they had no choice but to manually click End Turn every time. Fixed by adding an automatic turn-pass check after every card play and turn end: if the active player has zero affordable cards, their turn passes automatically (capped at 2 auto-skips to prevent any theoretical infinite loop).

**7. Server file/folder sync issues during development**
Several times during development, AI-assisted file generation wrote files into an internal tool cache folder instead of the actual project directory, or showed code in chat that didn't match what was actually saved to disk. This was caught by periodically running direct filesystem verification commands (`Get-Content`, `Select-String`, directory listings) instead of trusting summaries alone — a useful lesson in always verifying against the real file state during AI-assisted development.

**8. EADDRINUSE port conflicts**
Multiple background server processes from earlier test runs were left running while new ones were started, causing "port already in use" errors. Resolved by identifying and killing stale processes via `netstat` and `taskkill` before each fresh start during development.

## Author

Built by **Yashswani Soni**

## How to Play

1. **Register / Login** – Create an account or log in using the forms on the `/register` and `/login` pages.
2. **Enter Lobby** – After authentication you are taken to the lobby where you can see your Arcane Rating, wins, losses and a *Play* button.
3. **Matchmaking** – Click **Play** to join the matchmaking queue. When another player is waiting, the server creates a private duel room and redirects both players to the arena.
4. **Arena Gameplay** – Each turn you have a hand of up to 5 cards. You gain 1 mana (up to a max of 10) each turn, then draw a card. Play any card whose `manaCost` ≤ your current mana. Cards can:
   - Deal damage to the opponent (`DAMAGE`)
   - Heal yourself (`HEAL`)
   - Grant a shield (`SHIELD`)
5. **Turn End** – After playing a card you may end your turn manually or the engine will auto‑pass if you have no affordable cards. The opponent then receives a turn.
6. **Victory** – The duel ends when a player’s HP drops to 0. The winner gains +25 Arcane Rating, the loser loses no rating, and both win/loss counters are updated in the database.
7. **Leaderboard** – Return to the lobby to see the updated ranking of the top 50 players.

## Folder Structure Rules

- **config/** – Holds the PostgreSQL connection pool (`db.js`). Do not place view templates here.
- **middleware/** – Contains middleware such as `authCheck.js`. All middleware must export a function `(req, res, next)`.
- **routes/** – Express routers for each feature (`authRoutes.js`, `lobbyRoutes.js`, `arenaRoutes.js`, `leaderboardRoutes.js`). Each router should be mounted in `server.js` with a base path matching its name (e.g., `/leaderboard`).
- **sockets/** – All Socket.io logic lives here (`gameSocket.js`). The file must export `initGameSockets` and any helper functions used by the server.
- **views/** – EJS templates. Every template must use the shared dark theme and include the Tailwind CDN. Templates should not contain inline JavaScript that manipulates the DOM; all real‑time updates are pushed via Socket.io.
- **server.js** – Entry point. Responsible for initializing Express, sessions, mounting routes, and initializing the game sockets.
- **schema.sql** – Database schema. Run this once against your Neon PostgreSQL instance before starting the app.
- **README.md** – Documentation (this file). Keep it up‑to‑date with any new routes or features.

## Contributing

- Fork the repository and create a feature branch.
- Follow the folder‑structure rules above.
- Run `npm test` (if tests are added) before committing.
- Submit a pull request with a clear description of the change.

## License

MIT © 2026 Yashswani Soni
