-- Bounded UTC comparison repair; no timestamp storage redesign.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE OR REPLACE FUNCTION cl2_enforce_free_limits() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 PERFORM 1 FROM users WHERE id=NEW.user_id FOR UPDATE;
 IF NOT EXISTS(SELECT 1 FROM subscriptions WHERE user_id=NEW.user_id
  AND tier IN ('pro_monthly','pro_yearly') AND status IN ('active','cancelled') AND current_period_end>(now() AT TIME ZONE 'UTC')) THEN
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

COMMIT;
