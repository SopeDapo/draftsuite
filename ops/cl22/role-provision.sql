-- PREPARED ONLY: cluster role creation requires explicit owner approval.
-- These statements contain no passwords. Set private SCRAM passwords separately.
-- New names must be absent before execution; never overwrite existing roles.
\set ON_ERROR_STOP on
BEGIN;
CREATE ROLE clientdocs_owner NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
CREATE ROLE clientdocs_migrator LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
CREATE ROLE clientdocs_runtime LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS CONNECTION LIMIT 45;
CREATE ROLE clientdocs_backup LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS CONNECTION LIMIT 2;
GRANT clientdocs_owner TO clientdocs_migrator;
COMMIT;
-- Grant CONNECT only on the approved database(s); role grants belong in those DBs.
-- Transfer ownership only of the reviewed ClientDocs public objects/schema to
-- clientdocs_owner after snapshot/rehearsal. No shared role is changed or rotated.
