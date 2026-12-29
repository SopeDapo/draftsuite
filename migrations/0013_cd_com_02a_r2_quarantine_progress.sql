BEGIN;
SET LOCAL lock_timeout='5s';
-- Existing files remain private while backfill scanning runs; record identities/content are preserved.
UPDATE document_requests r SET status='sent',completed_at=NULL
 WHERE r.status='complete' AND EXISTS(
 SELECT 1 FROM document_request_items i LEFT JOIN private_upload_scans s
 ON s.storage_key=i.storage_key AND s.provider=CASE WHEN coalesce(i.storage_provider,'local-private')='local' THEN 'local-private' ELSE coalesce(i.storage_provider,'local-private') END
 WHERE i.request_id=r.id AND i.storage_key IS NOT NULL AND i.storage_deleted_at IS NULL AND coalesce(s.status,'pending')<>'clean');
COMMIT;
