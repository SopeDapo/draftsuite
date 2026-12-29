BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE IF NOT EXISTS user_mfa (
 user_id varchar PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 secret_encrypted text, pending_encrypted text, pending_expires timestamptz,
 enabled boolean NOT NULL DEFAULT false, last_counter bigint NOT NULL DEFAULT -1,
 recovery_hashes jsonb NOT NULL DEFAULT '[]', failed_attempts integer NOT NULL DEFAULT 0,
 blocked_until timestamptz, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS private_upload_scans (
 provider text NOT NULL, storage_key text NOT NULL, account_id varchar NOT NULL,
 sha256 text NOT NULL, bytes bigint NOT NULL CHECK(bytes>0),
 status text NOT NULL CHECK(status IN ('pending','scanning','clean','infected','failed')),
 attempts integer NOT NULL DEFAULT 0, next_attempt_at timestamptz NOT NULL DEFAULT now(),
 lease_token uuid, lease_until timestamptz, last_error text,
 created_at timestamptz NOT NULL DEFAULT now(), scanned_at timestamptz,
 PRIMARY KEY(provider,storage_key)
);
CREATE INDEX IF NOT EXISTS private_upload_scans_due_idx ON private_upload_scans(status,next_attempt_at);
CREATE INDEX IF NOT EXISTS private_upload_scans_account_idx ON private_upload_scans(account_id,created_at);
CREATE TABLE IF NOT EXISTS security_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id varchar REFERENCES users(id) ON DELETE SET NULL,
 event_name text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
-- Existing private objects are not implicitly trusted. Backfill metadata only; scanning is a separate approved operation.
INSERT INTO private_upload_scans(provider,storage_key,account_id,sha256,bytes,status)
 SELECT provider,storage_key,account_id,'',greatest(coalesce(bytes,1),1),'pending' FROM account_storage_objects WHERE state IN('stored','uncertain')
 ON CONFLICT(provider,storage_key) DO NOTHING;
COMMIT;
