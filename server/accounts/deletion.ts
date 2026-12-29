import { pool } from '../db';
import { withAccountFileLock } from '../security/accountFileLock';
import { deletePrivateFile } from '../documentRequests/fileStorage';
import { randomUUID } from 'node:crypto';
import { retryDelayMs } from '../jobs/domain';

export function accountObjectKey(accountId: string, provider: string, key: string) {
  return ['local', 'local-private'].includes(provider)
    ? /^[0-9a-f-]{36}$/i.test(key)
    : provider === 'r2' && key.startsWith(`accounts/${accountId}/requests/`) && !key.includes('..');
}

/** Save every private object reference and delete records in one transaction; no cascading FK on cleanup. */
export async function deleteAccountWithCleanup(userId: string, accountId: string) {
  return withAccountFileLock(accountId, () => deleteAccountRecords(pool, userId, accountId));
}

export async function deleteAccountRecords(database: typeof pool, userId: string, accountId: string) {
    const c = await database.connect();
    try {
      await c.query('BEGIN');
      const owned = await c.query('SELECT id FROM accounts WHERE id=$1 AND owner_user_id=$2 FOR UPDATE', [accountId, userId]);
      if (!owned.rowCount) throw new Error('Account not found');
      const objects = (await c.query(`SELECT provider,storage_key FROM account_storage_objects WHERE account_id=$1
        UNION SELECT coalesce(i.storage_provider,'local-private'),i.storage_key FROM document_request_items i JOIN document_requests r ON r.id=i.request_id WHERE r.account_id=$1 AND i.storage_key IS NOT NULL AND i.storage_deleted_at IS NULL
        UNION SELECT s.provider,s.storage_key FROM esign_sources s JOIN esign_requests r ON r.id=s.request_id WHERE r.account_id=$1
        UNION SELECT s.provider,s.storage_key FROM esign_completed s JOIN esign_requests r ON r.id=s.request_id WHERE r.account_id=$1
        UNION SELECT s.certificate_provider,s.certificate_key FROM esign_completed s JOIN esign_requests r ON r.id=s.request_id WHERE r.account_id=$1
        UNION SELECT payload->>'provider',payload->>'key' FROM background_jobs WHERE account_id=$1 AND job_type='file.delete'`, [accountId])).rows;
      for (const object of objects) {
        if (!accountObjectKey(accountId, object.provider, object.storage_key)) throw new Error('Unrecognized private object scope; deletion retained for review');
        await c.query(`INSERT INTO private_object_cleanup(account_id,provider,storage_key) VALUES($1,$2,$3)
          ON CONFLICT(provider,storage_key) DO NOTHING`, [accountId, object.provider, object.storage_key]);
      }
      await c.query(`DELETE FROM session WHERE sess->'passport'->>'user'=$1 OR sess->'passport'->'user'->>'id'=$1`, [userId]);
      await c.query('DELETE FROM private_upload_scans WHERE account_id=$1',[accountId]);
      await c.query('DELETE FROM users WHERE id=$1', [userId]);
      await c.query('COMMIT');
      return objects.length;
    } catch (error) { await c.query('ROLLBACK'); throw error; }
    finally { c.release(); }
}

/** At-least-once deletion of immutable private keys; missing objects are success. Lease-fenced completion. */
export async function runPrivateObjectCleanup(limit = 10, database = pool, remove = deletePrivateFile) {
  const token = randomUUID();
  const claimed = (await database.query(`WITH due AS (
      SELECT id FROM private_object_cleanup WHERE (status='pending' AND run_at<=now()) OR
        (status='processing' AND lease_expires_at<=now()) ORDER BY run_at FOR UPDATE SKIP LOCKED LIMIT $1
    ) UPDATE private_object_cleanup q SET status='processing',attempts=q.attempts+1,lease_token=$2,
      lease_expires_at=now()+interval '5 minutes' FROM due WHERE q.id=due.id RETURNING q.*`, [limit, token])).rows;
  for (const job of claimed) {
    try {
      if (!accountObjectKey(job.account_id, job.provider, job.storage_key)) throw new Error('Invalid private object scope');
      await remove(job.storage_key, job.provider);
      await database.query(`UPDATE private_object_cleanup SET status='completed',completed_at=now(),lease_token=NULL,
        lease_expires_at=NULL,last_error=NULL WHERE id=$1 AND lease_token=$2`, [job.id, token]);
    } catch {
      await database.query(`UPDATE private_object_cleanup SET status=$3,run_at=$4,lease_token=NULL,lease_expires_at=NULL,
        last_error='Private object cleanup failed; retry or operator review required' WHERE id=$1 AND lease_token=$2`,
      [job.id, token, job.attempts >= 5 ? 'failed' : 'pending', new Date(Date.now() + retryDelayMs(job.attempts))]);
    }
  }
  // Only completed cleanup metadata is aged out; pending/failed evidence is never purged automatically.
  await database.query("DELETE FROM private_object_cleanup WHERE status='completed' AND completed_at<now()-interval '30 days'");
  return claimed.length;
}
