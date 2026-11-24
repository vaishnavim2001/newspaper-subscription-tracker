BEGIN;

-- Add an approval status to user accounts.
-- Existing users are approved so current accounts continue working.
ALTER TABLE users
ADD COLUMN IF NOT EXISTS approval_status VARCHAR(20) NOT NULL DEFAULT 'approved';

-- Restrict approval status to the three supported values.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'users_approval_status_check'
    ) THEN
        ALTER TABLE users
        ADD CONSTRAINT users_approval_status_check
        CHECK (approval_status IN ('pending', 'approved', 'rejected'));
    END IF;
END
$$;

-- Prevent duplicate email addresses, regardless of case or surrounding spaces.
CREATE UNIQUE INDEX IF NOT EXISTS users_email_normalized_unique
ON users (LOWER(TRIM(email)))
WHERE email IS NOT NULL;

COMMIT;
