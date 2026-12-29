import { withAccountFileLock } from "../security/accountFileLock";
import { randomUUID } from 'node:crypto';
import { pool } from '../db';
import type { FileStorage, StorageScope } from '../documentRequests/fileStorage';

export const STORAGE_ALLOCATIONS = { free: 100_000_000, pro: 5_000_000_000 } as const;
export class StorageAllocationError extends Error { status = 413; }

export async function reserveStorage(accountId:string, provider:string, key:string, bytes:number, database=pool) {
 if(!Number.isSafeInteger(bytes)||bytes<=0)throw new StorageAllocationError('Invalid upload size');
 const c=await database.connect();
 try {
  await c.query('BEGIN'); await c.query("SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='15s'");
  const account=(await c.query('SELECT owner_user_id FROM accounts WHERE id=$1 FOR UPDATE',[accountId])).rows[0];
  if(!account)throw new StorageAllocationError('Storage account not found');
  const pro=(await c.query("SELECT 1 FROM subscriptions WHERE user_id=$1 AND tier IN ('pro_monthly','pro_yearly') AND status IN ('active','cancelled') AND current_period_end>(now() AT TIME ZONE 'UTC')",[account.owner_user_id])).rowCount;
  const usage=(await c.query('SELECT coalesce(sum(bytes),0)::text AS bytes,count(*) FILTER(WHERE bytes IS NULL)::int AS unknown FROM account_storage_objects WHERE account_id=$1',[accountId])).rows[0];
  if(usage.unknown)throw new StorageAllocationError('Existing file sizes need reconciliation. Downloads remain available. Contact support.');
  const limit=pro?STORAGE_ALLOCATIONS.pro:STORAGE_ALLOCATIONS.free;
  if(BigInt(usage.bytes)+BigInt(bytes)>BigInt(limit))throw new StorageAllocationError('Account storage allocation reached. Existing documents remain available; remove files or renew/upgrade before uploading.');
  const id=randomUUID();await c.query("INSERT INTO account_storage_objects(id,account_id,provider,storage_key,bytes,state,expires_at) VALUES($1,$2,$3,$4,$5,'reserved',now()+interval '24 hours')",[id,accountId,provider,key,bytes]);
  await c.query('COMMIT');return id;
 } catch(e){await c.query('ROLLBACK');throw e;} finally{c.release();}
}

export function allocatedStorage(raw:FileStorage):FileStorage {
 return {
  provider:raw.provider,
  async put(data,scope){
   if(!scope?.accountId)throw new StorageAllocationError('Account scope is required for stored uploads');
   return withAccountFileLock(scope.accountId, async () => {
   const objectId=randomUUID();const key=raw.provider==='r2'?`accounts/${scope.accountId}/requests/${scope.requestId}/${objectId}`:objectId;
   const id=await reserveStorage(scope.accountId,raw.provider,key,data.length);
   try {const object=await raw.put(data,{...scope,objectId} as StorageScope);
    if(object.key!==key)throw new Error('Storage provider did not honor the reserved key');
    await pool.query("UPDATE account_storage_objects SET state='stored' WHERE id=$1",[id]);return object;
   }catch(e){try{await raw.delete(key);await pool.query('DELETE FROM account_storage_objects WHERE id=$1',[id]);}catch{await pool.query("UPDATE account_storage_objects SET state='uncertain' WHERE id=$1",[id]).catch(()=>{});}throw e;}
   });
  },
  get:key=>raw.get(key),exists:key=>raw.exists(key),keys:()=>raw.keys(),healthCheck:()=>raw.healthCheck?.()||Promise.resolve(),
  async delete(key){await raw.delete(key);await pool.query('DELETE FROM account_storage_objects WHERE provider=$1 AND storage_key=$2',[raw.provider,key]);}
 };
}

// Called by the existing job scheduler. Never releases uncertain bytes before physical cleanup.
export async function reconcileAbandonedStorage(storageFor:(provider:string)=>FileStorage) {
 const {rows}=await pool.query("SELECT * FROM account_storage_objects WHERE expires_at<now() ORDER BY expires_at LIMIT 10");
 for(const row of rows){
  const referenced=(await pool.query(`SELECT 1 FROM document_request_items WHERE storage_key=$1 AND coalesce(storage_provider,'local-private')=$2 AND storage_deleted_at IS NULL
   UNION ALL SELECT 1 FROM esign_sources WHERE storage_key=$1 AND provider=$2
   UNION ALL SELECT 1 FROM esign_completed WHERE (storage_key=$1 AND provider=$2) OR (certificate_key=$1 AND certificate_provider=$2) LIMIT 1`,[row.storage_key,row.provider])).rowCount;
  if(referenced)await pool.query('UPDATE account_storage_objects SET expires_at=NULL WHERE id=$1',[row.id]);
  else await storageFor(row.provider).delete(row.storage_key);
 }
}
