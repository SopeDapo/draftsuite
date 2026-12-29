-- Additive local candidate migration. Not authorized for production execution by CD-COM-02A.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
ALTER TABLE users ADD COLUMN IF NOT EXISTS auth_version integer NOT NULL DEFAULT 0;
-- Outstanding pre-release plaintext reset links are deliberately invalidated on migration.
UPDATE users SET reset_password_token=NULL, reset_password_expires=NULL
 WHERE reset_password_token IS NOT NULL AND reset_password_token NOT LIKE 'sha256:%';
-- Deliberately no FK to accounts/users: cleanup must survive deletion/cascades.
CREATE TABLE IF NOT EXISTS private_object_cleanup (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), account_id varchar NOT NULL,
 provider text NOT NULL CHECK(provider IN ('r2','local-private','local')),
 storage_key text NOT NULL, status text NOT NULL DEFAULT 'pending'
   CHECK(status IN ('pending','processing','completed','failed')),
 attempts integer NOT NULL DEFAULT 0, run_at timestamptz NOT NULL DEFAULT now(),
 lease_token uuid, lease_expires_at timestamptz, last_error text,
 created_at timestamptz NOT NULL DEFAULT now(), completed_at timestamptz,
 CONSTRAINT private_object_cleanup_object_unique UNIQUE(provider,storage_key)
);
CREATE INDEX IF NOT EXISTS private_object_cleanup_due_idx ON private_object_cleanup(status,run_at);
CREATE TABLE IF NOT EXISTS request_email_deliveries (
 idempotency_key text PRIMARY KEY,
 status text NOT NULL CHECK(status IN ('sending','sent','uncertain')),
 updated_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
