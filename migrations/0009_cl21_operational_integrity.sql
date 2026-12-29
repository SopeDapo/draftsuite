BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
CREATE TABLE IF NOT EXISTS account_storage_objects (
 id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
 account_id varchar NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 provider text NOT NULL, storage_key text NOT NULL,
 bytes bigint CHECK(bytes IS NULL OR bytes>=0),
 state text NOT NULL DEFAULT 'stored' CHECK(state IN ('reserved','stored','uncertain')),
 expires_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(provider,storage_key)
);
CREATE INDEX IF NOT EXISTS account_storage_account_idx ON account_storage_objects(account_id);
INSERT INTO account_storage_objects(account_id,provider,storage_key,bytes)
 SELECT r.account_id,CASE WHEN i.storage_provider IS NULL OR i.storage_provider='local' THEN 'local-private' ELSE i.storage_provider END,i.storage_key,i.file_size
 FROM document_request_items i JOIN document_requests r ON r.id=i.request_id
 WHERE i.storage_key IS NOT NULL AND i.storage_deleted_at IS NULL
 ON CONFLICT(provider,storage_key) DO NOTHING;
-- Unknown historical sizes block new uploads until measured; they never count as zero.
INSERT INTO account_storage_objects(account_id,provider,storage_key,bytes)
 SELECT r.account_id,CASE WHEN s.provider='local' THEN 'local-private' ELSE s.provider END,s.storage_key,NULL FROM esign_sources s JOIN esign_requests r ON r.id=s.request_id
 ON CONFLICT(provider,storage_key) DO NOTHING;
INSERT INTO account_storage_objects(account_id,provider,storage_key,bytes)
 SELECT r.account_id,CASE WHEN s.provider='local' THEN 'local-private' ELSE s.provider END,s.storage_key,NULL FROM esign_completed s JOIN esign_requests r ON r.id=s.request_id
 ON CONFLICT(provider,storage_key) DO NOTHING;
INSERT INTO account_storage_objects(account_id,provider,storage_key,bytes)
 SELECT r.account_id,CASE WHEN s.certificate_provider='local' THEN 'local-private' ELSE s.certificate_provider END,s.certificate_key,NULL FROM esign_completed s JOIN esign_requests r ON r.id=s.request_id
 ON CONFLICT(provider,storage_key) DO NOTHING;
CREATE TABLE IF NOT EXISTS subscription_notification_preferences (
 user_id varchar PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 enabled boolean NOT NULL DEFAULT true, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS subscription_notice_deliveries (
 idempotency_key text PRIMARY KEY,
 status text NOT NULL CHECK(status IN ('sending','sent','uncertain')),
 sent_at timestamptz, last_error text, updated_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
