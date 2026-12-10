-- Whether someone uses KiwiTeach as a student or a teacher (the old sign-up
-- asked this). Empty until they choose; the app asks once.
ALTER TABLE users ADD COLUMN account_type TEXT
  CHECK (account_type IS NULL OR account_type IN ('student', 'teacher'));
