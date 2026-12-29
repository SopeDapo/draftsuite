import {withAccountFileLock} from '../security/accountFileLock';
import {deliverOnce} from '../jobs/notificationDelivery';
import crypto from "node:crypto";
import type { PoolClient } from "pg";
import { pool } from "../db";
import { privateFileStorage, storageFor } from "../documentRequests/fileStorage";
import { createGuestToken, encryptGuestToken, hashGuestToken, decryptGuestToken } from "../documentRequests/domain";
import { draftSchema, submissionSchema, validateFields, validateValues, type SignatureField } from "../../shared/signatures";
import { processSigningPdf } from "./pdfProcessing";
import { completionCertificate } from './certificate';

export class SigningError extends Error { constructor(message: string, public status=400) { super(message); } }
export const hashPdf = (data: Uint8Array) => crypto.createHash('sha256').update(data).digest('hex');
export async function transaction<T>(fn: (c: PoolClient)=>Promise<T>): Promise<T> {
 const c=await pool.connect(); try { await c.query('BEGIN'); const result=await fn(c); await c.query('COMMIT'); return result; } catch(e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
}
export async function event(c: PoolClient, id:string, name:string, recipient:string|null=null, evidence:object={}) {
 await c.query('INSERT INTO esign_events(request_id,recipient_id,event_name,evidence) VALUES($1,$2,$3,$4)',[id,recipient,name,JSON.stringify(evidence)]);
}
export async function business(c:PoolClient,r:any,name:string) {
 await c.query("INSERT INTO business_events(account_id,actor_type,entity_type,entity_id,event_name,metadata) VALUES($1,'system','signature_request',$2,$3,'{}')",[r.account_id,r.id,`signature.${name}`]);
}
export async function expireSignatures() {
 await transaction(async c=>{const rows=(await c.query("SELECT * FROM esign_requests WHERE status IN ('draft','sent','in_progress') AND expires_at<=now() AND (status='draft' OR EXISTS(SELECT 1 FROM esign_recipients p WHERE p.request_id=esign_requests.id AND p.status<>'completed')) FOR UPDATE SKIP LOCKED")).rows;for(const r of rows){await c.query("UPDATE esign_requests SET status='expired' WHERE id=$1",[r.id]);await event(c,r.id,'expired');await business(c,r,'expired');}});
}
export async function owned(c:PoolClient,id:string,accountId:string) {
 const r=(await c.query('SELECT * FROM esign_requests WHERE id=$1 AND account_id=$2 FOR UPDATE',[id,accountId])).rows[0];
 if(!r) throw new SigningError('Signature request not found',404); return r;
}
async function createSignatureUnlocked(accountId:string,userId:string,title:string,bytes:Buffer) {
 if(bytes.length>8*1024*1024) throw new SigningError('PDF must be no larger than 8 MB',413);
 let pages: {width:number;height:number}[];
 try { pages=await processSigningPdf("inspect",bytes); } catch(e) { throw new SigningError((e as Error).message); }
 const id=crypto.randomUUID(),version=crypto.randomUUID();
 let object: {provider:string;key:string}|undefined;
 try { await transaction(async c=>{
  await c.query("SELECT pg_advisory_xact_lock(741235910)");
  object=await privateFileStorage.put(bytes,{accountId,requestId:id});
  await c.query('INSERT INTO esign_requests(id,account_id,created_by,title) VALUES($1,$2,$3,$4)',[id,accountId,userId,title.slice(0,200)||'Signature request']);
  await c.query('INSERT INTO esign_sources(id,request_id,provider,storage_key,source_hash,pages) VALUES($1,$2,$3,$4,$5,$6)',[version,id,object.provider,object.key,hashPdf(bytes),JSON.stringify(pages)]);
  await event(c,id,'created',null,{sourceVersion:version,sourceHash:hashPdf(bytes)}); await business(c,{id,account_id:accountId},'created');
 }); } catch(e) { if(object)await storageFor(object.provider).delete(object.key); throw e; }
 return {id};
}
export async function saveDraft(c:PoolClient,r:any,input:unknown) {
 if(r.status!=='draft') throw new SigningError('Only drafts can be edited',409);
 const data=draftSchema.parse(input),source=(await c.query('SELECT pages FROM esign_sources WHERE request_id=$1',[r.id])).rows[0];
 try { validateFields(data.fields,data.recipients,source.pages); } catch(e) { throw new SigningError((e as Error).message); }
 if(new Set(data.recipients.map(x=>x.email.toLowerCase())).size!==data.recipients.length) throw new SigningError('Recipient emails must be unique');
 if(data.clientId && !(await c.query('SELECT id FROM clients WHERE id=$1 AND account_id=$2',[data.clientId,r.account_id])).rowCount) throw new SigningError('Client not found',404);
 const sender=(await c.query('SELECT email FROM users WHERE id=$1',[r.created_by])).rows[0];
 if(data.recipients.some(x=>x.isSender && x.email.toLowerCase()!==sender.email.toLowerCase())) throw new SigningError('Sender email must match your account');
 await c.query('DELETE FROM esign_fields WHERE request_id=$1',[r.id]); await c.query('DELETE FROM esign_recipients WHERE request_id=$1',[r.id]);
 for(const x of data.recipients) await c.query('INSERT INTO esign_recipients(id,request_id,name,email,is_sender) VALUES($1,$2,$3,$4,$5)',[x.id,r.id,x.name,x.email,x.isSender]);
 for(const f of data.fields) await c.query('INSERT INTO esign_fields(id,request_id,recipient_id,definition) VALUES($1,$2,$3,$4)',[f.id,r.id,f.recipientId,JSON.stringify(f)]);
 await c.query('UPDATE esign_requests SET title=$2,client_id=$3 WHERE id=$1',[r.id,data.title,data.clientId]);
}
async function queue(c:PoolClient,r:any,type:string,entityId:string,key:string,payload:object={}) {
 await c.query("INSERT INTO background_jobs(account_id,job_type,entity_type,entity_id,idempotency_key,payload) VALUES($1,$2,'signature_request',$3,$4,$5) ON CONFLICT(idempotency_key) DO NOTHING",[r.account_id,type,entityId,key,JSON.stringify(payload)]);
}
export async function send(c:PoolClient,r:any,recipientId?:string) {
 if(!['draft','sent','in_progress'].includes(r.status)||new Date(r.expires_at)<=new Date()) throw new SigningError('This request cannot be sent',409);
 if(!recipientId && r.status!=='draft') return;
 const recipients=(await c.query('SELECT * FROM esign_recipients WHERE request_id=$1 ORDER BY id',[r.id])).rows;
 const fields=(await c.query('SELECT definition FROM esign_fields WHERE request_id=$1',[r.id])).rows.map(x=>x.definition);
 if(!recipients.length||recipients.some(x=>!fields.some(f=>f.recipientId===x.id&&f.required))) throw new SigningError('Add recipients and required fields first');
 if(recipientId&&!recipients.some(x=>x.id===recipientId)) throw new SigningError('Recipient not found',404);
 for(const recipient of recipients.filter(x=>!recipientId||x.id===recipientId)) {
  if(recipient.status==='completed') throw new SigningError('Recipient already completed',409);
  if(recipient.queued_at&&Date.now()-new Date(recipient.queued_at).getTime()<60_000) continue;
  const token=createGuestToken(),v=recipient.delivery_version+1;
  await c.query('UPDATE esign_recipients SET token_hash=$2,token_encrypted=$3,token_expires_at=$4,delivery_version=$5,queued_at=now() WHERE id=$1',[recipient.id,token.hash,encryptGuestToken(token.token),r.expires_at,v]);
  await queue(c,r,'signature.delivery',r.id,`signature:${recipient.id}:delivery:${v}`,{recipientId:recipient.id,version:v});
  await event(c,r.id,recipientId?'token_superseded':'sent',recipient.id,{deliveryVersion:v});
 }
 await c.query("UPDATE esign_requests SET status=CASE WHEN status='draft' THEN 'sent' ELSE status END,sent_at=COALESCE(sent_at,now()) WHERE id=$1",[r.id]);
 await business(c,r,recipientId?'resent':'sent');
}
export async function guest(c:PoolClient,token:string,allowCompleted=true,lock=true) {
 if(!/^[A-Za-z0-9_-]{43}$/.test(token)) throw new SigningError('Link invalid or expired',404);
 const found=(await c.query('SELECT request_id FROM esign_recipients WHERE token_hash=$1',[hashGuestToken(token)])).rows[0];
 if(!found) throw new SigningError('Link invalid or expired',404);
 const r=(await c.query('SELECT * FROM esign_requests WHERE id=$1'+(lock?' FOR UPDATE':''),[found.request_id])).rows[0];
 if(!r)throw new SigningError('Link invalid or expired',404);
 const recipient=(await c.query('SELECT * FROM esign_recipients WHERE request_id=$1 AND token_hash=$2',[r.id,hashGuestToken(token)])).rows[0];
 if(!recipient||new Date(recipient.token_expires_at)<=new Date()||new Date(r.expires_at)<=new Date()||!['sent','in_progress',...(allowCompleted?['completed']:[])].includes(r.status)) throw new SigningError('Link invalid or expired',404);
 return {r,recipient};
}
export async function complete(c:PoolClient,r:any,recipient:any,input:unknown) {
 const data=submissionSchema.parse(input);
 const fields:SignatureField[]=(await c.query('SELECT definition FROM esign_fields WHERE request_id=$1',[r.id])).rows.map(x=>x.definition);
 try { validateValues(fields,recipient.id,data.values); } catch(e) { throw new SigningError((e as Error).message); }
 if(recipient.status==='completed') return {completed:true};
 if(!['sent','in_progress'].includes(r.status)) throw new SigningError('Request cannot be signed',409);
 await event(c,r.id,'consented',recipient.id,{text:'I agree to use electronic records and signatures for this document.',version:1});
 for(const [id,value] of Object.entries(data.values)) {
  await c.query('INSERT INTO esign_values(request_id,recipient_id,field_id,value) VALUES($1,$2,$3,$4)',[r.id,recipient.id,id,JSON.stringify(value)]);
  await event(c,r.id,'field_submitted',recipient.id,{fieldId:id});
 }
 await c.query("UPDATE esign_recipients SET status='completed',consented_at=now(),completed_at=now() WHERE id=$1",[recipient.id]);
 await c.query("UPDATE esign_requests SET status='in_progress' WHERE id=$1",[r.id]);
 await event(c,r.id,'recipient_completed',recipient.id); await business(c,r,'recipient_completed');
 const pending=(await c.query("SELECT id FROM esign_recipients WHERE request_id=$1 AND status<>'completed'",[r.id])).rowCount;
 if(!pending) await queue(c,r,'signature.finalize',r.id,`signature:${r.id}:finalize`);
 return {completed:true};
}
export async function certificate(r:any,sourceHash:string,finalHash:string,recipients:any[],at:Date) {
 return completionCertificate(r,sourceHash,finalHash,recipients,at);
}
async function finalizeUnlocked(id:string,accountId:string) {
 return transaction(async c=>{
  await c.query("SELECT pg_advisory_xact_lock(741235910)");
  const r=await owned(c,id,accountId);
  if(r.status==='completed'||r.status==='cancelled'||r.status==='expired') return;
  const recipients=(await c.query('SELECT * FROM esign_recipients WHERE request_id=$1 ORDER BY id',[id])).rows;
  if(!recipients.length||recipients.some(x=>x.status!=='completed')) throw new SigningError('Signers are not complete');
  const source=(await c.query('SELECT * FROM esign_sources WHERE request_id=$1',[id])).rows[0];
  const bytes=await storageFor(source.provider).get(source.storage_key);
  if(hashPdf(bytes)!==source.source_hash) throw new SigningError('Source integrity check failed');
  const fields=(await c.query('SELECT definition FROM esign_fields WHERE request_id=$1 ORDER BY id',[id])).rows.map(x=>x.definition);
  const values=Object.fromEntries((await c.query('SELECT field_id,value FROM esign_values WHERE request_id=$1',[id])).rows.map(x=>[x.field_id,x.value]));
  const result=await processSigningPdf("flatten",bytes,fields,values),finalHash=hashPdf(result),at=new Date();
  const stored=await privateFileStorage.put(Buffer.from(result),{accountId,requestId:id});
  let evidence:{provider:string;key:string}|undefined;
  try {
   evidence=await privateFileStorage.put(Buffer.from(await certificate(r,source.source_hash,finalHash,recipients,at)),{accountId,requestId:id});
   await c.query('INSERT INTO esign_completed(request_id,provider,storage_key,certificate_provider,certificate_key,source_hash,final_hash,finalized_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',[id,stored.provider,stored.key,evidence.provider,evidence.key,source.source_hash,finalHash,at]);
   await c.query("UPDATE esign_requests SET status='completed',completed_at=$2 WHERE id=$1",[id,at]);
   await event(c,id,'request_completed',null,{sourceHash:source.source_hash,finalHash}); await business(c,r,'completed');
   for(const target of ['sender',...recipients.map(x=>x.id)]) await queue(c,r,'signature.completed',id,`signature:${id}:completed:${target}`,{recipientId:target});
  } catch(e) { await storageFor(stored.provider).delete(stored.key); if(evidence)await storageFor(evidence.provider).delete(evidence.key); throw e; }
 });
}
export async function executeSignatureJob(job:any,deliver:(to:string,subject:string,text:string,messageId:string)=>Promise<void>) {
 if(job.jobType==='signature.finalize') return finalize(job.entityId,job.accountId);
 await transaction(async c=>{
  // Request lock serializes send/resend/cancel with delivery, including overlapping worker leases.
  const r=await owned(c,job.entityId,job.accountId);
  const actual=(await c.query('SELECT status FROM background_jobs WHERE id=$1',[job.id])).rows[0];
  if(actual?.status==='completed')return;
  if(job.jobType==='signature.delivery') {
   const p=job.payload,recipient=(await c.query('SELECT * FROM esign_recipients WHERE id=$1 AND request_id=$2',[p.recipientId,r.id])).rows[0];
   if(recipient&&recipient.delivery_version===p.version&&recipient.status!=='completed'&&['sent','in_progress'].includes(r.status)&&new Date(r.expires_at)>new Date()) {
    const link=`${process.env.FRONTEND_URL||'http://localhost:8847'}/signature-link/${decryptGuestToken(recipient.token_encrypted)}`;
    await deliverOnce(`signature:${job.id}`,()=>deliver(recipient.email,`Please sign: ${r.title}`,`Hello ${recipient.name},\n\nPlease review and sign ${r.title}:\n${link}\n\nThis link expires ${new Date(r.expires_at).toISOString()}.`,job.id));
    await event(c,r.id,'delivered',recipient.id);
   }
  } else if(job.jobType==='signature.completed'&&r.status==='completed') {
   const sender=(await c.query('SELECT email FROM users WHERE id=$1',[r.created_by])).rows[0];
   const recipients=(await c.query('SELECT * FROM esign_recipients WHERE request_id=$1',[r.id])).rows;
   for(const recipient of [{email:sender.email,id:'sender'},...recipients].filter(x=>x.id===job.payload.recipientId)) {
    const key=`notification:${recipient.id}`;
    if((await c.query('SELECT id FROM esign_events WHERE request_id=$1 AND event_name=$2',[r.id,key])).rowCount)continue;
    const link=recipient.id==='sender'?`/signatures/${r.id}`:`/signature-link/${decryptGuestToken(recipient.token_encrypted)}`;
    await deliverOnce(`signature:${job.id}:${recipient.id}`,()=>deliver(recipient.email,`Completed: ${r.title}`,`All recipients have signed ${r.title}. Download your copy securely:\n${process.env.FRONTEND_URL||'http://localhost:8847'}${link}`,`${job.id}-${recipient.id}`));
    await event(c,r.id,key);
   }
  }
  await c.query("UPDATE background_jobs SET status='completed',completed_at=now() WHERE id=$1",[job.id]);
 });
}

export async function createSignature(accountId:string,userId:string,title:string,bytes:Buffer){return withAccountFileLock(accountId,()=>createSignatureUnlocked(accountId,userId,title,bytes));}
export async function finalize(id:string,accountId:string){return withAccountFileLock(accountId,()=>finalizeUnlocked(id,accountId));}
