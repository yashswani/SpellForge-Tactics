CREATE TABLE IF NOT EXISTS user_chests (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slot INTEGER NOT NULL CHECK (slot >= 0 AND slot <= 3),
  chest_type VARCHAR(20) NOT NULL CHECK (chest_type IN ('WOODEN', 'SILVER', 'GOLDEN', 'MAGIC')),
  unlock_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, slot)
);
