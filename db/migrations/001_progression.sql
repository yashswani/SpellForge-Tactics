ALTER TABLE users
  ADD COLUMN IF NOT EXISTS trophies INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS best_trophies INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS gold INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_bot BOOLEAN NOT NULL DEFAULT FALSE;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'users_trophies_check'
      AND conrelid = 'users'::regclass
  ) THEN
    ALTER TABLE users ADD CONSTRAINT users_trophies_check CHECK (trophies >= 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'users_gold_check'
      AND conrelid = 'users'::regclass
  ) THEN
    ALTER TABLE users ADD CONSTRAINT users_gold_check CHECK (gold >= 0);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS user_cards (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  card_id INTEGER NOT NULL,
  level INTEGER NOT NULL DEFAULT 1 CHECK (level >= 1),
  copies INTEGER NOT NULL DEFAULT 0 CHECK (copies >= 0),
  in_deck BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (user_id, card_id)
);

ALTER TABLE match_history
  ADD COLUMN IF NOT EXISTS winner_trophy_change INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS loser_trophy_change INTEGER NOT NULL DEFAULT 0;
