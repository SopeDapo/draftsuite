-- PREPARED ONLY. Reviewed ClientDocs public schema only; administration executes.
-- Never run against another application's database or an unreviewed schema.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
DO $$ DECLARE r record; BEGIN
 IF current_database() NOT IN ('draftsuite','clientdocs_cl21_validation_20261128') THEN
  RAISE EXCEPTION 'Unapproved database for ClientDocs ownership transfer';
 END IF;
 FOR r IN SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relkind IN ('r','p') LOOP
  EXECUTE format('ALTER TABLE public.%I OWNER TO clientdocs_owner',r.relname);
 END LOOP;
 FOR r IN SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relkind='S' LOOP
  EXECUTE format('ALTER SEQUENCE public.%I OWNER TO clientdocs_owner',r.relname);
 END LOOP;
 FOR r IN SELECT p.proname,pg_get_function_identity_arguments(p.oid) AS args FROM pg_proc p
  JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.prokind='f' LOOP
  EXECUTE format('ALTER FUNCTION public.%I(%s) OWNER TO clientdocs_owner',r.proname,r.args);
 END LOOP;
END $$;
ALTER SCHEMA public OWNER TO clientdocs_owner;
COMMIT;
