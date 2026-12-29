-- Resolve legacy duplicate claims/subscriptions before applying. No records are deleted.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
ALTER TABLE pending_payments ALTER COLUMN transaction_hash DROP NOT NULL;
ALTER TABLE pending_payments ADD COLUMN IF NOT EXISTS method text;
ALTER TABLE pending_payments ADD COLUMN IF NOT EXISTS recipient text;
ALTER TABLE pending_payments ADD COLUMN IF NOT EXISTS expires_at timestamp;
ALTER TABLE pending_payments ADD COLUMN IF NOT EXISTS verification jsonb;
ALTER TABLE pending_payments ADD COLUMN IF NOT EXISTS history jsonb NOT NULL DEFAULT '[]';
CREATE UNIQUE INDEX IF NOT EXISTS cl2_transaction_unique ON pending_payments(lower(transaction_hash)) WHERE transaction_hash IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS cl2_subscription_user_unique ON subscriptions(user_id);
CREATE TABLE IF NOT EXISTS subscription_payment_claims(reference text PRIMARY KEY);
INSERT INTO subscription_payment_claims(reference) SELECT lower(transaction_hash) FROM pending_payments WHERE transaction_hash IS NOT NULL ON CONFLICT DO NOTHING;
-- Existing published limits; no new client/request/storage allocations are introduced.
CREATE OR REPLACE FUNCTION cl2_enforce_free_limits() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 PERFORM 1 FROM users WHERE id=NEW.user_id FOR UPDATE;
 IF NOT EXISTS(SELECT 1 FROM subscriptions WHERE user_id=NEW.user_id
  AND tier IN ('pro_monthly','pro_yearly') AND status IN ('active','cancelled') AND current_period_end>now()) THEN
  IF TG_TABLE_NAME='tracked_documents' THEN
   IF (SELECT count(*) FROM tracked_documents WHERE user_id=NEW.user_id)>=10 THEN
    RAISE EXCEPTION 'Free plan allows ten tracked documents; existing records remain accessible.' USING ERRCODE='P0001';
   END IF;
  ELSE
   IF NEW.is_completed=false AND (SELECT count(*) FROM reminders WHERE user_id=NEW.user_id AND is_completed=false AND id<>NEW.id)>=5 THEN
    RAISE EXCEPTION 'Free plan allows five active reminders.' USING ERRCODE='P0001';
   END IF;
  END IF;
 END IF;
 RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS cl2_document_limit ON tracked_documents;
CREATE TRIGGER cl2_document_limit BEFORE INSERT ON tracked_documents FOR EACH ROW EXECUTE FUNCTION cl2_enforce_free_limits();
DROP TRIGGER IF EXISTS cl2_reminder_limit ON reminders;
CREATE TRIGGER cl2_reminder_limit BEFORE INSERT OR UPDATE OF is_completed ON reminders FOR EACH ROW EXECUTE FUNCTION cl2_enforce_free_limits();
COMMIT;
