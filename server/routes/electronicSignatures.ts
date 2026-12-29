import { checkSubscription, requireProTier } from "../middleware/checkSubscription";
import express, { type Express, type RequestHandler } from 'express';
import { z } from 'zod';
import { pool } from '../db';
import { requireAuth } from '../middleware/requireAuth';
import { accountContext } from '../accounts/context';
import { createRateLimit } from '../middleware/security';
import { storageFor } from '../documentRequests/fileStorage';
import { transaction, owned, createSignature, saveDraft, send, guest, complete, event, business, SigningError, hashPdf } from '../signatures/service';
const route=(fn:RequestHandler):RequestHandler=>async(req,res,next)=>{try{await fn(req,res,next);}catch(e){if(e instanceof SigningError)return res.status(e.status).json({error:e.message});if(e instanceof z.ZodError)return res.status(400).json({error:'Invalid signature request or field values'});next(e);}};
const safeRequest=(r:any)=>({...r,status:['sent','in_progress','draft'].includes(r.status)&&new Date(r.expires_at)<=new Date()?'expired':r.status});
export function registerElectronicSignatureRoutes(app:Express) {
 app.use(['/api/signatures','/api/signature-link'],(_req,res,next)=>{res.setHeader('Cache-Control','private, no-store');res.setHeader('Referrer-Policy','no-referrer');next();});
 app.use('/api/signature-link',createRateLimit(60_000,90));
 app.get('/api/signature-sources',requireAuth,route(async(req,res)=>{
  const {accountId}=await accountContext(req);
  res.json((await pool.query("SELECT i.id,r.title,i.original_filename AS filename FROM document_request_items i JOIN document_requests r ON r.id=i.request_id WHERE r.account_id=$1 AND i.mime_type='application/pdf' AND i.storage_key IS NOT NULL AND i.storage_deleted_at IS NULL ORDER BY i.submitted_at DESC",[accountId])).rows);
 }));
 app.post('/api/signature-sources/:id',requireAuth,route(async(req,res)=>{
  const {accountId,userId}=await accountContext(req);
  const input=z.object({title:z.string().max(200)}).strict().parse(req.body);
  const source=(await pool.query("SELECT i.*,r.title FROM document_request_items i JOIN document_requests r ON r.id=i.request_id WHERE r.account_id=$1 AND i.id=$2 AND i.mime_type='application/pdf' AND i.storage_key IS NOT NULL AND i.storage_deleted_at IS NULL",[accountId,String(req.params.id)])).rows[0];
  if(!source)throw new SigningError('PDF not found',404);
  res.status(201).json(await createSignature(accountId,userId,input.title||source.title,await storageFor(source.storage_provider).get(source.storage_key)));
 }));
 app.get('/api/signatures',requireAuth,route(async(req,res)=>{
  const {accountId}=await accountContext(req);
  res.json((await pool.query('SELECT * FROM esign_requests WHERE account_id=$1 AND ($2::varchar IS NULL OR client_id=$2) ORDER BY created_at DESC',[accountId,req.query.clientId?String(req.query.clientId):null])).rows.map(safeRequest));
 }));
 app.post('/api/signatures',requireAuth,express.raw({type:'application/octet-stream',limit:'8mb'}),route(async(req,res)=>{
  if(!Buffer.isBuffer(req.body))throw new SigningError('Upload a PDF as application/octet-stream');
  const {accountId,userId}=await accountContext(req);
  res.status(201).json(await createSignature(accountId,userId,decodeURIComponent(String(req.headers['x-document-title']||'Signature request')),req.body));
 }));
 app.get('/api/signatures/:id',requireAuth,route(async(req,res)=>{
  const {accountId}=await accountContext(req);
  res.json(await transaction(async c=>{
   // A coherent read-only snapshot must not queue behind finalization's row lock.
   // Mutations continue to use owned() and its FOR UPDATE lock.
   await c.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
   const r=(await c.query('SELECT * FROM esign_requests WHERE id=$1 AND account_id=$2',[String(req.params.id),accountId])).rows[0];
   if(!r)throw new SigningError('Signature request not found',404);
   const recipients=(await c.query('SELECT id,name,email,is_sender,status,viewed_at,consented_at,completed_at,queued_at,delivery_version FROM esign_recipients WHERE request_id=$1 ORDER BY id',[r.id])).rows;
   const fields=(await c.query('SELECT definition FROM esign_fields WHERE request_id=$1 ORDER BY id',[r.id])).rows.map(x=>x.definition);
   const source=(await c.query('SELECT id,source_hash,pages FROM esign_sources WHERE request_id=$1',[r.id])).rows[0];
   const completed=(await c.query('SELECT source_hash,final_hash,finalized_at FROM esign_completed WHERE request_id=$1',[r.id])).rows[0];
   const events=(await c.query('SELECT event_name,recipient_id,evidence,occurred_at FROM esign_events WHERE request_id=$1 ORDER BY id',[r.id])).rows;
   const delivery=(await c.query("SELECT id,status,attempts,job_type,payload,last_error,updated_at FROM background_jobs WHERE entity_type='signature_request' AND entity_id=$1 AND account_id=$2 ORDER BY created_at DESC",[r.id,accountId])).rows;
   return {...safeRequest(r),recipients,fields,source,completed,events,delivery};
  }));
 }));
 app.put('/api/signatures/:id',requireAuth,route(async(req,res)=>{const {accountId}=await accountContext(req);await transaction(async c=>saveDraft(c,await owned(c,String(req.params.id),accountId),req.body));res.json({saved:true});}));
 app.post('/api/signatures/:id/send',requireAuth,checkSubscription,requireProTier,route(async(req,res)=>{const {accountId}=await accountContext(req);await transaction(async c=>send(c,await owned(c,String(req.params.id),accountId)));res.status(202).json({queued:true});}));
 app.post('/api/signatures/:id/recipients/:recipientId/resend',requireAuth,checkSubscription,requireProTier,route(async(req,res)=>{const {accountId}=await accountContext(req);await transaction(async c=>send(c,await owned(c,String(req.params.id),accountId),String(req.params.recipientId)));res.status(202).json({queued:true});}));
 app.post('/api/signatures/:id/cancel',requireAuth,route(async(req,res)=>{const {accountId}=await accountContext(req);await transaction(async c=>{
  const r=await owned(c,String(req.params.id),accountId);if(r.status==='completed')throw new SigningError('Completed requests cannot change',409);
  if(r.status==='cancelled')return;
  await c.query("UPDATE esign_requests SET status='cancelled' WHERE id=$1",[r.id]);await c.query('UPDATE esign_recipients SET token_expires_at=now() WHERE request_id=$1',[r.id]);await event(c,r.id,'cancelled');await business(c,r,'cancelled');
 });res.json({cancelled:true});}));
 async function download(c:any,r:any,kind:string,recipientId:string|null,res:any) {
  if(!['source','completed','certificate'].includes(kind))throw new SigningError('File not found',404);
  const object=(await c.query(kind==='source'?'SELECT * FROM esign_sources WHERE request_id=$1':'SELECT * FROM esign_completed WHERE request_id=$1',[r.id])).rows[0];
  if(!object)throw new SigningError('File not ready',404);
  const bytes=await storageFor(kind==='certificate'?object.certificate_provider:object.provider).get(kind==='certificate'?object.certificate_key:object.storage_key);
  if(kind!=='certificate'&&hashPdf(bytes)!==(kind==='completed'?object.final_hash:object.source_hash))throw new SigningError('Document integrity check failed',409);
  await event(c,r.id,'download',recipientId,{kind});
  res.type('application/pdf').set('Content-Disposition',(kind==='source'?'inline':'attachment')+'; filename="'+kind+'.pdf"').send(bytes);
 }
 app.get('/api/signatures/:id/files/:kind',requireAuth,route(async(req,res)=>{const {accountId}=await accountContext(req);await transaction(async c=>download(c,await owned(c,String(req.params.id),accountId),String(req.params.kind),null,res));}));
 app.get('/api/signature-link/:token',route(async(req,res)=>{res.json(await transaction(async c=>{
  // Status polling must not wait behind PDF finalization after view evidence exists.
  // First-view writes revalidate under the original mutation lock.
  let {r,recipient}=await guest(c,String(req.params.token),true,false);
  if(!recipient.viewed_at){({r,recipient}=await guest(c,String(req.params.token)));if(!recipient.viewed_at){await c.query('UPDATE esign_recipients SET viewed_at=now() WHERE id=$1',[recipient.id]);await event(c,r.id,'viewed',recipient.id);}}
  const business=(await c.query('SELECT business_name,logo FROM business_profiles WHERE account_id=$1',[r.account_id])).rows[0];
  const fields=(await c.query('SELECT definition FROM esign_fields WHERE request_id=$1 AND recipient_id=$2 ORDER BY id',[r.id,recipient.id])).rows.map(x=>x.definition);
  return {id:r.id,title:r.title,status:r.status,business,recipient:{id:recipient.id,name:recipient.name,status:recipient.status},fields,expiresAt:r.expires_at};
 }));}));
 app.post('/api/signature-link/:token/complete',route(async(req,res)=>{res.json(await transaction(async c=>{const {r,recipient}=await guest(c,String(req.params.token));return complete(c,r,recipient,req.body);}));}));
 app.get('/api/signature-link/:token/files/:kind',route(async(req,res)=>{await transaction(async c=>{const {r,recipient}=await guest(c,String(req.params.token));await download(c,r,String(req.params.kind),recipient.id,res);});}));
}
