BEGIN;

-- Extend the existing role constraint so vendor accounts are supported.
DO $$
DECLARE
    constraint_record RECORD;
BEGIN
    FOR constraint_record IN
        SELECT conname
        FROM pg_constraint
        WHERE conrelid = 'users'::regclass
          AND contype = 'c'
          AND pg_get_constraintdef(oid) ILIKE '%role%'
    LOOP
        EXECUTE format('ALTER TABLE users DROP CONSTRAINT %I', constraint_record.conname);
    END LOOP;

    ALTER TABLE users
    ADD CONSTRAINT users_role_check
    CHECK (role IN ('admin', 'resident', 'vendor'));
EXCEPTION
    WHEN duplicate_object THEN NULL;
END
$$;

ALTER TABLE publications
ADD COLUMN IF NOT EXISTS vendor_id INTEGER;

ALTER TABLE publications
ADD COLUMN IF NOT EXISTS description TEXT;

ALTER TABLE publications
ADD COLUMN IF NOT EXISTS language VARCHAR(100) NOT NULL DEFAULT 'English';

ALTER TABLE publications
ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'publications_vendor_id_fkey'
    ) THEN
        ALTER TABLE publications
        ADD CONSTRAINT publications_vendor_id_fkey
        FOREIGN KEY (vendor_id) REFERENCES users(id) ON DELETE SET NULL;
    END IF;
END
$$;

CREATE INDEX IF NOT EXISTS publications_vendor_id_idx
ON publications(vendor_id);

CREATE INDEX IF NOT EXISTS subscriptions_publication_active_idx
ON subscriptions(publication_id, active);

COMMIT;
