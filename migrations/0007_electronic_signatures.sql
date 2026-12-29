BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
CREATE TABLE IF NOT EXISTS esign_requests (
 id varchar PRIMARY KEY, account_id varchar NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 created_by varchar NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 client_id varchar REFERENCES clients(id) ON DELETE SET NULL,
 title varchar(200) NOT NULL, status varchar NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','sent','in_progress','completed','cancelled','expired')),
 created_at timestamptz NOT NULL DEFAULT now(), sent_at timestamptz, completed_at timestamptz, expires_at timestamptz NOT NULL DEFAULT now()+interval '30 days'
);
CREATE INDEX IF NOT EXISTS esign_account_idx ON esign_requests(account_id,created_at);
CREATE TABLE IF NOT EXISTS esign_sources (
 id varchar PRIMARY KEY, request_id varchar UNIQUE NOT NULL REFERENCES esign_requests(id) ON DELETE CASCADE,
 provider varchar NOT NULL, storage_key varchar NOT NULL, source_hash varchar(64) NOT NULL, pages jsonb NOT NULL
);
CREATE TABLE IF NOT EXISTS esign_recipients (
 id varchar PRIMARY KEY, request_id varchar NOT NULL REFERENCES esign_requests(id) ON DELETE CASCADE,
 name varchar(120) NOT NULL,email varchar(254) NOT NULL,is_sender boolean NOT NULL DEFAULT false,
 status varchar NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','completed')),
 token_hash varchar(64) UNIQUE, token_encrypted text, token_expires_at timestamptz,
 delivery_version integer NOT NULL DEFAULT 0, queued_at timestamptz, viewed_at timestamptz, consented_at timestamptz, completed_at timestamptz,
 UNIQUE(request_id,id)
);
CREATE TABLE IF NOT EXISTS esign_fields (
 id varchar PRIMARY KEY, request_id varchar NOT NULL REFERENCES esign_requests(id) ON DELETE CASCADE,
 recipient_id varchar NOT NULL, definition jsonb NOT NULL,
 FOREIGN KEY(request_id,recipient_id) REFERENCES esign_recipients(request_id,id) ON DELETE CASCADE,
 UNIQUE(request_id,recipient_id,id)
);
CREATE TABLE IF NOT EXISTS esign_values (
 request_id varchar NOT NULL, recipient_id varchar NOT NULL, field_id varchar PRIMARY KEY,
 value jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(request_id,recipient_id,field_id) REFERENCES esign_fields(request_id,recipient_id,id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS esign_completed (
 request_id varchar PRIMARY KEY REFERENCES esign_requests(id) ON DELETE CASCADE,
 provider varchar NOT NULL, storage_key varchar NOT NULL, certificate_provider varchar NOT NULL, certificate_key varchar NOT NULL,
 source_hash varchar(64) NOT NULL, final_hash varchar(64) NOT NULL, finalized_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS esign_events (
 id bigserial PRIMARY KEY, request_id varchar NOT NULL REFERENCES esign_requests(id) ON DELETE CASCADE,
 recipient_id varchar, event_name varchar NOT NULL, evidence jsonb NOT NULL DEFAULT '{}', occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE OR REPLACE FUNCTION esign_deny_update() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Signature evidence is immutable'; END $$;
DROP TRIGGER IF EXISTS esign_source_immutable ON esign_sources;
CREATE TRIGGER esign_source_immutable BEFORE UPDATE ON esign_sources FOR EACH ROW EXECUTE FUNCTION esign_deny_update();
DROP TRIGGER IF EXISTS esign_completed_immutable ON esign_completed;
CREATE TRIGGER esign_completed_immutable BEFORE UPDATE ON esign_completed FOR EACH ROW EXECUTE FUNCTION esign_deny_update();
DROP TRIGGER IF EXISTS esign_event_immutable ON esign_events;
CREATE TRIGGER esign_event_immutable BEFORE UPDATE ON esign_events FOR EACH ROW EXECUTE FUNCTION esign_deny_update();
DROP TRIGGER IF EXISTS esign_value_immutable ON esign_values;
CREATE TRIGGER esign_value_immutable BEFORE UPDATE ON esign_values FOR EACH ROW EXECUTE FUNCTION esign_deny_update();

CREATE OR REPLACE FUNCTION esign_frozen_fields() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE state varchar; rid varchar;
BEGIN
 rid := CASE WHEN TG_OP='DELETE' THEN OLD.request_id ELSE NEW.request_id END;
 SELECT status INTO state FROM esign_requests WHERE id=rid;
 IF state IS NOT NULL AND state<>'draft' THEN RAISE EXCEPTION 'Sent signature fields are immutable'; END IF;
 RETURN CASE WHEN TG_OP='DELETE' THEN OLD ELSE NEW END;
END $$;
DROP TRIGGER IF EXISTS esign_fields_frozen ON esign_fields;
CREATE TRIGGER esign_fields_frozen BEFORE INSERT OR UPDATE OR DELETE ON esign_fields FOR EACH ROW EXECUTE FUNCTION esign_frozen_fields();
CREATE OR REPLACE FUNCTION esign_evidence_delete() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM esign_requests WHERE id=OLD.request_id) THEN RAISE EXCEPTION 'Signature evidence is append-only'; END IF;
 RETURN OLD;
END $$;
DROP TRIGGER IF EXISTS esign_events_append_only ON esign_events;
CREATE TRIGGER esign_events_append_only BEFORE DELETE ON esign_events FOR EACH ROW EXECUTE FUNCTION esign_evidence_delete();
DROP TRIGGER IF EXISTS esign_completed_no_delete ON esign_completed;
CREATE TRIGGER esign_completed_no_delete BEFORE DELETE ON esign_completed FOR EACH ROW EXECUTE FUNCTION esign_evidence_delete();
DROP TRIGGER IF EXISTS esign_source_no_delete ON esign_sources;
CREATE TRIGGER esign_source_no_delete BEFORE DELETE ON esign_sources FOR EACH ROW EXECUTE FUNCTION esign_evidence_delete();

COMMIT;
