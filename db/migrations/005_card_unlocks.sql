DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'user_cards'
      AND column_name = 'unlocked'
  ) THEN
    ALTER TABLE user_cards
      ADD COLUMN unlocked BOOLEAN NOT NULL DEFAULT FALSE;

    INSERT INTO user_cards (user_id, card_id, level, copies, in_deck, unlocked)
    SELECT
      u.id,
      c.card_id,
      1,
      0,
      FALSE,
      TRUE
    FROM users u
    CROSS JOIN generate_series(9, 80) AS c(card_id)
    WHERE (((c.card_id - 9) / 6) + 1) * 100 <= u.best_trophies
    ON CONFLICT (user_id, card_id)
    DO UPDATE SET unlocked = TRUE;
  END IF;
END
$$;
