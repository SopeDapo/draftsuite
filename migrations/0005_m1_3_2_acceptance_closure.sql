ALTER TABLE document_requests
  ADD COLUMN IF NOT EXISTS delivery_version integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_delivery_queued_at timestamp;

CREATE INDEX IF NOT EXISTS document_requests_account_delivery_idx
  ON document_requests(account_id, id, delivery_version);

-- Legacy actor ownership must agree with the one-owner account during migration.
CREATE OR REPLACE FUNCTION clientdocs_enforce_account_owner() RETURNS trigger AS $$
BEGIN
  IF NEW.user_id IS DISTINCT FROM (SELECT owner_user_id FROM accounts WHERE id = NEW.account_id) THEN
    RAISE EXCEPTION 'user_id/account_id ownership divergence';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['clients','tracked_documents','business_profiles','document_requests','reminders','billing_number_counters'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS enforce_account_owner ON %I', table_name);
    EXECUTE format('CREATE TRIGGER enforce_account_owner BEFORE INSERT OR UPDATE OF user_id, account_id ON %I FOR EACH ROW EXECUTE FUNCTION clientdocs_enforce_account_owner()', table_name);
  END LOOP;
END $$;
