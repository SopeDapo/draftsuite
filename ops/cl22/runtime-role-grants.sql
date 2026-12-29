-- PREPARED ONLY. Requires owner approval. Run on the approved ClientDocs DB.
-- Roles must first be provisioned with private SCRAM passwords; none belong here.
-- Use this same grant set on the isolated validation database before production.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO clientdocs_runtime;
GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO clientdocs_runtime;
GRANT USAGE,SELECT ON ALL SEQUENCES IN SCHEMA public TO clientdocs_runtime;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO clientdocs_runtime;
-- Replay claims and business-event evidence are append-only for the runtime.
REVOKE UPDATE,DELETE,TRUNCATE ON subscription_payment_claims,business_events FROM clientdocs_runtime;
GRANT USAGE ON SCHEMA public TO clientdocs_backup;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO clientdocs_backup;
GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO clientdocs_backup;
-- Apply after migrations performed as SET ROLE clientdocs_owner.
ALTER DEFAULT PRIVILEGES FOR ROLE clientdocs_owner IN SCHEMA public GRANT SELECT,INSERT,UPDATE,DELETE ON TABLES TO clientdocs_runtime;
ALTER DEFAULT PRIVILEGES FOR ROLE clientdocs_owner IN SCHEMA public GRANT USAGE,SELECT ON SEQUENCES TO clientdocs_runtime;
ALTER DEFAULT PRIVILEGES FOR ROLE clientdocs_owner IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO clientdocs_runtime;
ALTER DEFAULT PRIVILEGES FOR ROLE clientdocs_owner IN SCHEMA public GRANT SELECT ON TABLES TO clientdocs_backup;
ALTER DEFAULT PRIVILEGES FOR ROLE clientdocs_owner IN SCHEMA public GRANT SELECT ON SEQUENCES TO clientdocs_backup;
COMMIT;
