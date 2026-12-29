import { AsyncLocalStorage } from 'node:async_hooks';
import { pool } from '../db';
import type { PoolClient } from 'pg';

const context = new AsyncLocalStorage<string>();
let activeLocks = 0;
/** Serializes account deletion against private writes, including writes awaiting reference commit. */
export async function withAccountFileLock<T>(accountId: string, work: () => Promise<T>): Promise<T> {
  if (context.getStore() === accountId) return work();
  // Lock holders perform ordinary queries through the existing pool. Reserve pool headroom,
  // rather than let queued lock waiters occupy every connection and starve the holder.
  if (activeLocks >= 8) throw Object.assign(new Error('Private file operations busy; retry'), {status:503});
  activeLocks++;
  let client: PoolClient | undefined;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    await client.query("SET LOCAL lock_timeout='30s'; SET LOCAL statement_timeout='35s'");
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [accountId]);
    const result = await context.run(accountId, work);
    await client.query('COMMIT');
    return result;
  } catch (error) { if(client)await client.query('ROLLBACK');if(['55P03','57014'].includes((error as any)?.code))throw Object.assign(new Error('Private file operation busy; retry'),{status:503});throw error; }
  finally { client?.release(); activeLocks--; }
}
