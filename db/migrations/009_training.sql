DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'users'
      AND column_name = 'training_step'
  ) THEN
    ALTER TABLE users
      ADD COLUMN training_step INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE users
      ADD CONSTRAINT users_training_step_check
      CHECK (training_step >= 0 AND training_step <= 3);
    UPDATE users SET training_step = 3;
  END IF;
END $$;
