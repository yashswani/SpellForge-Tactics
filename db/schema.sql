CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  arcane_rating INTEGER DEFAULT 1000 CHECK (arcane_rating >= 0),
  wins INTEGER DEFAULT 0,
  losses INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS match_history (
  id SERIAL PRIMARY KEY,
  winner_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  loser_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  turns_played INTEGER NOT NULL,
  played_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS spell_cards (
  id SERIAL PRIMARY KEY,
  name VARCHAR(50) NOT NULL,
  element VARCHAR(20) CHECK (element IN ('FIRE', 'WATER', 'EARTH', 'AIR')),
  mana_cost INTEGER NOT NULL CHECK (mana_cost >= 1 AND mana_cost <= 10),
  effect_type VARCHAR(20) CHECK (effect_type IN ('DAMAGE', 'HEAL', 'SHIELD', 'DRAIN')),
  effect_value INTEGER NOT NULL,
  description TEXT NOT NULL
);
