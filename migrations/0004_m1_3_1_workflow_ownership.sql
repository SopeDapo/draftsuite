BEGIN;

CREATE TABLE IF NOT EXISTS accounts (
  id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id varchar NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL DEFAULT 'My Business', status text NOT NULL DEFAULT 'active',
  created_at timestamp NOT NULL DEFAULT now(), updated_at timestamp NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS accounts_owner_user_unique ON accounts(owner_user_id);
INSERT INTO accounts (owner_user_id, name)
SELECT id, COALESCE(NULLIF(display_name, ''), 'My Business') FROM users ON CONFLICT (owner_user_id) DO NOTHING;

ALTER TABLE clients ADD COLUMN IF NOT EXISTS account_id varchar REFERENCES accounts(id) ON DELETE CASCADE;
ALTER TABLE tracked_documents ADD COLUMN IF NOT EXISTS account_id varchar REFERENCES accounts(id) ON DELETE CASCADE;
ALTER TABLE tracked_documents ADD COLUMN IF NOT EXISTS content_schema_version integer NOT NULL DEFAULT 1;
ALTER TABLE tracked_documents ADD COLUMN IF NOT EXISTS amount_minor bigint;
ALTER TABLE tracked_documents ADD COLUMN IF NOT EXISTS currency text;
ALTER TABLE billing_number_counters ADD COLUMN IF NOT EXISTS account_id varchar REFERENCES accounts(id) ON DELETE CASCADE;
ALTER TABLE document_requests ADD COLUMN IF NOT EXISTS account_id varchar REFERENCES accounts(id) ON DELETE CASCADE;
ALTER TABLE business_profiles ADD COLUMN IF NOT EXISTS account_id varchar REFERENCES accounts(id) ON DELETE CASCADE;
ALTER TABLE reminders ADD COLUMN IF NOT EXISTS account_id varchar REFERENCES accounts(id) ON DELETE CASCADE;
ALTER TABLE document_request_items ADD COLUMN IF NOT EXISTS storage_provider text;
ALTER TABLE document_request_items ADD COLUMN IF NOT EXISTS storage_deleted_at timestamp;

UPDATE clients t SET account_id=a.id FROM accounts a WHERE t.user_id=a.owner_user_id AND t.account_id IS NULL;
UPDATE tracked_documents t SET account_id=a.id FROM accounts a WHERE t.user_id=a.owner_user_id AND t.account_id IS NULL;
UPDATE billing_number_counters t SET account_id=a.id FROM accounts a WHERE t.user_id=a.owner_user_id AND t.account_id IS NULL;
UPDATE document_requests t SET account_id=a.id FROM accounts a WHERE t.user_id=a.owner_user_id AND t.account_id IS NULL;
UPDATE business_profiles t SET account_id=a.id FROM accounts a WHERE t.user_id=a.owner_user_id AND t.account_id IS NULL;
UPDATE reminders t SET account_id=a.id FROM accounts a WHERE t.user_id=a.owner_user_id AND t.account_id IS NULL;
UPDATE document_request_items SET storage_provider='local-private' WHERE storage_key IS NOT NULL AND storage_provider IS NULL;

ALTER TABLE clients ALTER COLUMN account_id SET NOT NULL;
ALTER TABLE tracked_documents ALTER COLUMN account_id SET NOT NULL;
ALTER TABLE billing_number_counters ALTER COLUMN account_id SET NOT NULL;
ALTER TABLE document_requests ALTER COLUMN account_id SET NOT NULL;
ALTER TABLE business_profiles ALTER COLUMN account_id SET NOT NULL;
ALTER TABLE reminders ALTER COLUMN account_id SET NOT NULL;

DROP INDEX IF EXISTS tracked_documents_user_type_number_unique;
DROP INDEX IF EXISTS tracked_documents_source_type_unique;
CREATE INDEX IF NOT EXISTS tracked_documents_account_updated_idx ON tracked_documents(account_id, updated_at);
CREATE UNIQUE INDEX IF NOT EXISTS tracked_documents_account_type_number_unique ON tracked_documents(account_id, template_type, document_number);
CREATE UNIQUE INDEX IF NOT EXISTS tracked_documents_source_type_unique ON tracked_documents(account_id, source_document_id, template_type) WHERE source_document_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS document_requests_account_updated_idx ON document_requests(account_id, updated_at);
DROP INDEX IF EXISTS business_profiles_user_unique;
CREATE UNIQUE INDEX IF NOT EXISTS business_profiles_account_unique ON business_profiles(account_id);

DO $$ BEGIN
  ALTER TABLE tracked_documents ADD CONSTRAINT tracked_documents_source_fk FOREIGN KEY (source_document_id) REFERENCES tracked_documents(id) ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE tracked_documents ADD CONSTRAINT tracked_documents_amount_minor_nonnegative CHECK (amount_minor IS NULL OR amount_minor >= 0);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS background_jobs (
  id varchar PRIMARY KEY DEFAULT gen_random_uuid(), account_id varchar NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  job_type text NOT NULL, entity_type text NOT NULL, entity_id varchar NOT NULL, payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending', run_at timestamp NOT NULL DEFAULT now(), attempts integer NOT NULL DEFAULT 0,
  locked_at timestamp, lease_expires_at timestamp, idempotency_key text NOT NULL UNIQUE, last_error text, completed_at timestamp,
  created_at timestamp NOT NULL DEFAULT now(), updated_at timestamp NOT NULL DEFAULT now(),
  CONSTRAINT background_jobs_status_check CHECK (status IN ('pending','processing','completed','failed'))
);
CREATE INDEX IF NOT EXISTS background_jobs_due_idx ON background_jobs(status, run_at);

CREATE TABLE IF NOT EXISTS business_events (
  id varchar PRIMARY KEY DEFAULT gen_random_uuid(), account_id varchar NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  actor_type text NOT NULL, actor_id varchar, entity_type text NOT NULL, entity_id varchar NOT NULL, event_name text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb, correlation_id varchar, occurred_at timestamp NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS business_events_entity_idx ON business_events(account_id, entity_type, entity_id, occurred_at);

ALTER TABLE billing_number_counters DROP CONSTRAINT IF EXISTS billing_number_counters_pkey;
ALTER TABLE billing_number_counters ADD CONSTRAINT billing_number_counters_pkey PRIMARY KEY (account_id, document_type);
DO $$ BEGIN
  ALTER TABLE document_requests ADD CONSTRAINT document_requests_status_check CHECK (status IN ('draft','sent','in_progress','complete','overdue','cancelled')) NOT VALID;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE document_request_items ADD CONSTRAINT document_request_items_response_type_check CHECK (response_type IN ('file','text','url')) NOT VALID;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE document_request_items ADD CONSTRAINT document_request_items_status_check CHECK (status IN ('missing','complete')) NOT VALID;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
COMMIT;

