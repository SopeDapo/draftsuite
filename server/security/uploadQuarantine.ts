import {scanWithClamd} from './clamd';
﻿import {spawn} from 'node:child_process';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {pool} from '../db';
import type {FileStorage} from '../documentRequests/fileStorage';
export type ScanVerdict='clean'|'infected';
export class QuarantineError extends Error {constructor(message:string,public status=503){super(message);}}
let scanning=0;
/** No archive extraction or shell; bounded local scanner stdin only. No external document transfer. */
export async function clamScan(bytes:Buffer):Promise<ScanVerdict>{
 if(process.env.CLAMD_SOCKET_PATH||process.env.CLAMD_PORT){if(scanning>=1)throw new QuarantineError('Scanner busy');scanning++;try{return await scanWithClamd(bytes);}finally{scanning--;}}
 const executable=process.env.CLAMSCAN_PATH;if(!executable||!path.isAbsolute(executable))throw new QuarantineError('Private scanning unavailable; file remains quarantined');
 if(bytes.length>8*1024*1024||scanning>=1)throw new QuarantineError('Scanner busy; retry later');scanning++;
 try{return await new Promise((resolve,reject)=>{const child=spawn(executable,['--no-summary','--scan-archive=no','--max-filesize=8M','--max-scansize=16M','--max-recursion=4','--max-files=100','--max-scantime=10000','-'],{stdio:['pipe','ignore','ignore'],windowsHide:true,shell:false});const timer=setTimeout(()=>{child.kill();reject(new QuarantineError('Scanner timed out; file remains quarantined'));},15000);child.once('error',()=>{clearTimeout(timer);reject(new QuarantineError('Scanner unavailable; file remains quarantined'));});child.once('close',code=>{clearTimeout(timer);if(code===0)resolve('clean');else if(code===1)resolve('infected');else reject(new QuarantineError('Scan failed; file remains quarantined'));});child.stdin.on('error',()=>{});child.stdin.end(bytes);});}finally{scanning--;}
}
export async function scanStored(storage:FileStorage,key:string,scanner=clamScan){
 const lease=randomUUID();const row=(await pool.query(`UPDATE private_upload_scans SET status='scanning',attempts=attempts+1,lease_token=$3,lease_until=now()+interval '1 minute' WHERE provider=$1 AND storage_key=$2 AND attempts<3 AND (status IN('pending','failed') OR (status='scanning' AND lease_until<now())) RETURNING *`,[storage.provider,key,lease])).rows[0];
 if(!row){const current=(await pool.query('SELECT status FROM private_upload_scans WHERE provider=$1 AND storage_key=$2',[storage.provider,key])).rows[0];return current?.status||'pending';}
 try{const bytes=await storage.get(key);if(!bytes.length||bytes.length>8*1024*1024)throw new QuarantineError('Invalid quarantine file size');const verdict=await scanner(bytes);await pool.query(`UPDATE private_upload_scans SET status=$4,sha256=$5,bytes=$6,scanned_at=now(),lease_token=NULL,lease_until=NULL,last_error=NULL WHERE provider=$1 AND storage_key=$2 AND lease_token=$3`,[storage.provider,key,lease,verdict,createHash('sha256').update(bytes).digest('hex'),bytes.length]);if(verdict==='infected')await storage.delete(key);return verdict;
 }catch{await pool.query(`UPDATE private_upload_scans SET status=CASE WHEN attempts>=3 THEN 'failed' ELSE 'pending' END,next_attempt_at=now()+interval '5 minutes',lease_token=NULL,lease_until=NULL,last_error='Scanner unavailable or scan failed; private file not released' WHERE provider=$1 AND storage_key=$2 AND lease_token=$3`,[storage.provider,key,lease]);return 'pending';}
}
const rawProviders=new Map<string,FileStorage>();
export function quarantinedStorage(storage:FileStorage):FileStorage{
 rawProviders.set(storage.provider,storage);
 return{provider:storage.provider,
 async put(bytes,scope){if(!scope?.accountId)throw new QuarantineError('Account scope required',400);const object=await storage.put(bytes,scope);try{await pool.query("INSERT INTO private_upload_scans(provider,storage_key,account_id,sha256,bytes,status) VALUES($1,$2,$3,$4,$5,'pending')",[object.provider,object.key,scope.accountId,createHash('sha256').update(bytes).digest('hex'),bytes.length]);}catch(e){await storage.delete(object.key);throw e;}
 const verdict=await scanStored(storage,object.key);if(verdict!=='clean')throw new QuarantineError(verdict==='infected'?'File rejected by malware scanner':'File quarantined; scanning unavailable. Retry the upload after service recovery.',verdict==='infected'?422:503);return object;},
 async get(key){const row=(await pool.query("SELECT status,sha256 FROM private_upload_scans WHERE provider=$1 AND storage_key=$2",[storage.provider,key])).rows[0];if(row?.status!=='clean')throw new QuarantineError('Private file is quarantined or not scanned',423);const bytes=await storage.get(key);if(createHash('sha256').update(bytes).digest('hex')!==row.sha256){await pool.query("UPDATE private_upload_scans SET status='pending',last_error='Content changed; rescan required' WHERE provider=$1 AND storage_key=$2",[storage.provider,key]);throw new QuarantineError('File integrity changed; quarantined',423);}return bytes;},
 delete:key=>storage.delete(key),exists:key=>storage.exists(key),keys:()=>storage.keys(),healthCheck:()=>storage.healthCheck?.()||Promise.resolve()};
}
export async function retryQuarantinedUploads(){const rows=(await pool.query("SELECT provider,storage_key,created_at FROM private_upload_scans WHERE (status='pending' OR (status='scanning' AND lease_until<now())) AND next_attempt_at<=now() AND attempts<3 ORDER BY created_at LIMIT 3")).rows;for(const row of rows){const storage=rawProviders.get(row.provider);if(storage)await scanStored(storage,row.storage_key);}
 // Existing allocation reconciliation owns expiry: it checks document/signature references.
 // Scan age alone must never destroy a referenced legacy file during scanner outages.
}

/** Ephemeral uploads (mail attachments and inline branding) are never persisted/released before verdict. */
export async function assertCleanEphemeral(bytes:Buffer){const verdict=await clamScan(bytes);if(verdict!=='clean')throw new QuarantineError('File rejected by malware scanner',422);}
