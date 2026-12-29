import 'dotenv/config';
import pg from 'pg';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { readFile,writeFile } from 'node:fs/promises';
import { PDFDocument } from 'pdf-lib';
import express from 'express';

const schema='esign_test_'+crypto.randomBytes(8).toString('hex');
if(!/^esign_test_[0-9a-f]{16}$/.test(schema))throw Error('Unsafe disposable schema');
if(!process.env.DATABASE_URL)throw Error('DATABASE_URL is required');
const originalUrl=process.env.DATABASE_URL;
const admin=new pg.Client({connectionString:originalUrl,ssl:false});
await admin.connect();
let testPool:pg.Pool|undefined,server:any,storage:any,objects:{provider:string;key:string}[]=[];
const evidence:Record<string,unknown>={schemaIsolated:true,realEmailSent:false};
try {
 await admin.query('CREATE SCHEMA "'+schema+'"');
 for(const table of ['users','accounts','clients','business_profiles','background_jobs','business_events','document_requests','document_request_items','reminders','tracked_documents'])await admin.query('CREATE TABLE "'+schema+'"."'+table+'" (LIKE public."'+table+'" INCLUDING ALL)');
 const url=new URL(originalUrl);url.searchParams.set('options','-c search_path='+schema+',public');
 process.env.DATABASE_URL=url.toString();process.env.FILE_STORAGE_PROVIDER='r2';process.env.NODE_ENV='development';
 const {pool}=await import('../server/db');testPool=pool;
 const migration=await readFile(new URL('../migrations/0007_electronic_signatures.sql',import.meta.url),'utf8');
 await pool.query(migration);await pool.query(migration);evidence.migrationIdempotent=true;
 const service=await import('../server/signatures/service');
 const {registerElectronicSignatureRoutes}=await import('../server/routes/electronicSignatures');
 const {decryptGuestToken}=await import('../server/documentRequests/domain');
 storage=await import('../server/documentRequests/fileStorage');
 assert.equal(storage.privateFileStorage.provider,'r2');
 const originalPut=storage.privateFileStorage.put.bind(storage.privateFileStorage);
 storage.privateFileStorage.put=async(...args:any[])=>{const object=await originalPut(...args);objects.push(object);return object;};
 const a=crypto.randomUUID(),b=crypto.randomUUID(),u=crypto.randomUUID(),v=crypto.randomUUID(),client=crypto.randomUUID();
 await pool.query("INSERT INTO users(id,email,display_name) VALUES($1,'sender@example.invalid','Sender'),($2,'other@example.invalid','Other')",[u,v]);
 await pool.query('INSERT INTO accounts(id,owner_user_id) VALUES($1,$2),($3,$4)',[a,u,b,v]);
 await pool.query("INSERT INTO clients(id,user_id,account_id,name,email) VALUES($1,$2,$3,'Test Client','client@example.invalid')",[client,u,a]);
 const app=express();app.use(express.json({limit:'1mb'}));app.use((req:any,_res,next)=>{const id=req.get('x-test-user');req.user=id?{id}:undefined;req.isAuthenticated=()=>Boolean(id);next();});registerElectronicSignatureRoutes(app);
 app.use((e:any,_req:any,res:any,_next:any)=>{res.status(e.status||500).json({error:e.message});});
 server=await new Promise<any>(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
 const base='http://127.0.0.1:'+server.address().port;
 async function api(path:string,method='GET',body?:any,user:string|undefined=u,status=200){
  const headers:Record<string,string>={};if(user)headers['x-test-user']=user;if(body!==undefined)headers['Content-Type']=Buffer.isBuffer(body)?'application/octet-stream':'application/json';
  const r=await fetch(base+path,{method,headers,body:body===undefined?undefined:Buffer.isBuffer(body)?body:JSON.stringify(body)});
  const data=await r.json().catch(()=>null);assert.equal(r.status,status,'Unexpected HTTP status for '+path.replace(/signature-link\/[^/]+/,'signature-link/[redacted]')+': '+JSON.stringify(data));return data;
 }
 const pdf=await PDFDocument.create();pdf.addPage([612,792]).drawText('Disposable signing fixture');pdf.addPage([842,595]).drawText('Second page');const source=Buffer.from(await pdf.save());
 const created=await api('/api/signatures','POST',source,u,201),id=created.id;
 evidence.privateSourceR2=(await pool.query('SELECT provider FROM esign_sources WHERE request_id=$1',[id])).rows[0].provider==='r2';
 await api('/api/signatures/'+id,'GET',undefined,v,404);await api('/api/signatures','GET',undefined,'',401);evidence.accountIsolation=true;
 const p1=crypto.randomUUID(),p2=crypto.randomUUID(),f1=crypto.randomUUID(),f2=crypto.randomUUID();
 const fields=[{id:f1,recipientId:p1,type:'signature',page:1,x:30,y:50,width:150,height:40,required:true},{id:f2,recipientId:p2,type:'text',page:2,x:80,y:100,width:180,height:35,required:true}];
 const draft={title:'Parallel signing fixture',clientId:client,recipients:[{id:p1,name:'Sender',email:'sender@example.invalid',isSender:true},{id:p2,name:'Second',email:'second@example.invalid',isSender:false}],fields};
 await api('/api/signatures/'+id,'PUT',draft);
 await Promise.all([api('/api/signatures/'+id+'/send','POST',undefined,u,202),api('/api/signatures/'+id+'/send','POST',undefined,u,202)]);
 assert.equal((await pool.query("SELECT count(*)::int n FROM background_jobs WHERE entity_id=$1 AND job_type='signature.delivery'",[id])).rows[0].n,2);evidence.concurrentSendIdempotent=true;
 await api('/api/signatures/'+id,'PUT',draft,u,409);
 await assert.rejects(pool.query("UPDATE esign_fields SET definition='{}' WHERE request_id=$1",[id]),/immutable/);
 await assert.rejects(pool.query("UPDATE esign_sources SET source_hash='forged' WHERE request_id=$1",[id]),/immutable/);
 const tokens=async()=>Object.fromEntries((await pool.query('SELECT id,token_encrypted FROM esign_recipients WHERE request_id=$1',[id])).rows.map(x=>[x.id,decryptGuestToken(x.token_encrypted)]));
 const old=await tokens();
 await api('/api/signature-link/'+old[p1],'GET',undefined,'');
 await api('/api/signature-link/'+'x'.repeat(43),'GET',undefined,'',404);
 await pool.query('UPDATE esign_recipients SET queued_at=NULL WHERE id=$1',[p1]);
 await Promise.all([api('/api/signatures/'+id+'/recipients/'+p1+'/resend','POST',undefined,u,202),api('/api/signatures/'+id+'/recipients/'+p1+'/resend','POST',undefined,u,202)]);
 const current=await tokens();assert.notEqual(current[p1],old[p1]);await api('/api/signature-link/'+old[p1],'GET',undefined,'',404);
 assert.equal((await pool.query('SELECT delivery_version FROM esign_recipients WHERE id=$1',[p1])).rows[0].delivery_version,2);evidence.resendSupersedesOnce=true;
 await pool.query("UPDATE esign_recipients SET token_expires_at=now()-interval '1 minute' WHERE id=$1",[p2]);await api('/api/signature-link/'+current[p2],'GET',undefined,'',404);await pool.query("UPDATE esign_recipients SET token_expires_at=now()+interval '1 day' WHERE id=$1",[p2]);evidence.expiredTokenDenied=true;
 let emails=0;
 const jobRows=(await pool.query("SELECT * FROM background_jobs WHERE entity_id=$1 AND job_type='signature.delivery' ORDER BY created_at",[id])).rows;
 const job=(row:any)=>({id:row.id,accountId:row.account_id,entityId:row.entity_id,jobType:row.job_type,payload:row.payload});
 await service.executeSignatureJob(job(jobRows[0]),async()=>{emails++;});
 // Exactly one job has been superseded; delivery of each current job is serialized.
 emails=0;const currentJob=jobRows.find(x=>x.payload.recipientId===p1&&x.payload.version===2)!;
 await assert.rejects(service.executeSignatureJob(job(currentJob),async()=>{throw Error('simulated SMTP failure');}));
 await Promise.all([service.executeSignatureJob(job(currentJob),async()=>{emails++;}),service.executeSignatureJob(job(currentJob),async()=>{emails++;})]);assert.equal(emails,1);evidence.concurrentDeliveryAndRetry=true;
 const path1='/api/signature-link/'+current[p1]+'/complete',path2='/api/signature-link/'+current[p2]+'/complete';
 await api(path1,'POST',{consent:false,values:{[f1]:'Sender'}},'',400);
 await api(path1,'POST',{consent:true,values:{}},'',400);
 await api(path1,'POST',{consent:true,values:{[f2]:'forged'}},'',400);
 await api(path1,'POST',{consent:true,values:{[crypto.randomUUID()]:'forged'}},'',400);
 await api(path1,'POST',{consent:true,values:{[f1]:'Sender'},signedDocumentData:source.toString('base64')},'',400);
 evidence.crossRecipientAndReplacementRejected=true;
 await Promise.all([api(path1,'POST',{consent:true,values:{[f1]:{strokes:[[[0,0],[1,1]]]}}},''),api(path2,'POST',{consent:true,values:{[f2]:'Accepted'}},'')]);
 await api(path1,'POST',{consent:true,values:{[f1]:'Changed retry'}},'');
 assert.equal((await pool.query('SELECT count(*)::int n FROM esign_values WHERE request_id=$1',[id])).rows[0].n,2);
 assert.equal((await pool.query("SELECT count(*)::int n FROM background_jobs WHERE entity_id=$1 AND job_type='signature.finalize'",[id])).rows[0].n,1);
 await Promise.all([service.finalize(id,a),service.finalize(id,a)]);
 const completed=(await pool.query('SELECT * FROM esign_completed WHERE request_id=$1',[id])).rows[0];
 const final=await storage.storageFor(completed.provider).get(completed.storage_key);
 assert.equal(service.hashPdf(source),completed.source_hash);assert.equal(service.hashPdf(final),completed.final_hash);assert.equal((await PDFDocument.load(final)).getPageCount(),2);
 await service.finalize(id,a);assert.equal((await pool.query('SELECT final_hash FROM esign_completed WHERE request_id=$1',[id])).rows[0].final_hash,completed.final_hash);
 await assert.rejects(pool.query("UPDATE esign_completed SET final_hash='forged' WHERE request_id=$1",[id]),/immutable/);
 await assert.rejects(pool.query('DELETE FROM esign_events WHERE request_id=$1',[id]),/append-only/);
 await api('/api/signatures/'+id+'/cancel','POST',undefined,u,409);
 const download=await fetch(base+'/api/signatures/'+id+'/files/completed',{headers:{'x-test-user':u}});assert.equal(download.status,200);assert.deepEqual(Buffer.from(await download.arrayBuffer()),final);
 assert.match(download.headers.get('cache-control')||'',/no-store/);
 const anonymous=await fetch(base+'/api/signatures/'+id+'/files/completed');assert.equal(anonymous.status,401);
 const cross=await fetch(base+'/api/signatures/'+id+'/files/completed',{headers:{'x-test-user':v}});assert.equal(cross.status,404);
 const cert=await fetch(base+'/api/signature-link/'+current[p2]+'/files/certificate');assert.equal(cert.status,200);assert.ok((await PDFDocument.load(await cert.arrayBuffer())).getPageCount()>0);
 const detail=await api('/api/signatures/'+id);assert.equal(detail.status,'completed');assert.ok(detail.recipients.every((r:any)=>r.consented_at&&r.completed_at));assert.equal(detail.events.filter((e:any)=>e.event_name==='recipient_completed').length,2);
 const serialized=JSON.stringify(detail);for(const raw of Object.values(current))assert.ok(!serialized.includes(raw));assert.ok(!serialized.includes(completed.storage_key));
 const business=(await pool.query('SELECT metadata FROM business_events WHERE account_id=$1',[a])).rows;assert.ok(business.every(x=>!JSON.stringify(x).match(/token|storage_key|strokes/)));
 const list=await api('/api/signatures?clientId='+client);assert.equal(list.length,1);
 evidence.parallelCompletionHashesCertificateImmutability=true;evidence.secureDownloadsAndSafeEvidence=true;evidence.clientIntegration=true;
 const cancelled=await api('/api/signatures','POST',source,u,201);
 const cp=crypto.randomUUID(),cf=crypto.randomUUID();
 await api('/api/signatures/'+cancelled.id,'PUT',{...draft,recipients:[{...draft.recipients[0],id:cp}],fields:[{...fields[0],id:cf,recipientId:cp}]});
 await api('/api/signatures/'+cancelled.id+'/send','POST',undefined,u,202);
 const ct=decryptGuestToken((await pool.query('SELECT token_encrypted FROM esign_recipients WHERE id=$1',[cp])).rows[0].token_encrypted);
 await api('/api/signatures/'+cancelled.id+'/cancel','POST');await api('/api/signature-link/'+ct,'GET',undefined,'',404);evidence.cancelInvalidatesLink=true;
 const {signingFiles,signingExport}=await import('../server/signatures/lifecycle');assert.equal((await signingFiles(a)).length,4);assert.equal((await signingExport(a)).requests.length,2);evidence.accountExportInventory=true;

 // Exercise the built application with real PostgreSQL-backed authentication. SMTP is disconnected.
 if(process.argv.includes('--production')){
  const {spawn}=await import('node:child_process'),{createServer}=await import('node:net'),bcrypt=await import('bcrypt');
  const probe=createServer();await new Promise<void>(resolve=>probe.listen(0,'127.0.0.1',resolve));const port=(probe.address() as any).port;await new Promise<void>(resolve=>probe.close(()=>resolve()));
  const password='Disposable-'+crypto.randomUUID();
  await pool.query('UPDATE users SET password=$2 WHERE id=$1',[u,await bcrypt.default.hash(password,10)]);
  await pool.query("UPDATE background_jobs SET status='completed'");
  const child=spawn(process.execPath,['dist/index.js'],{cwd:process.cwd(),env:{...process.env,NODE_ENV:'production',PORT:String(port),COOKIE_DOMAIN:'clientdocs.test',FRONTEND_URL:'http://127.0.0.1:'+port,SESSION_SECRET:crypto.randomBytes(48).toString('hex'),REQUEST_TOKEN_ENCRYPTION_KEY:crypto.randomBytes(48).toString('hex'),EMAIL_HOST:'127.0.0.1',EMAIL_PORT:'9',EMAIL_SECURE:'false',ENABLE_LEGACY_SIGNATURES:'true'},windowsHide:true,stdio:['ignore','pipe','pipe']});
  let ready=false;child.stdout.on('data',(chunk:Buffer)=>{if(chunk.toString().includes('ClientDocs server running'))ready=true;});child.stderr.on('data',()=>{});
  try {
   const deadline=Date.now()+30000;while(!ready&&Date.now()<deadline&&child.exitCode===null)await new Promise(r=>setTimeout(r,200));
   assert.ok(ready,'Production server did not start');
   const prod='http://127.0.0.1:'+port;
   const html=await fetch(prod+'/pdf/sign');assert.equal(html.status,200);assert.match(await html.text(),/Sign PDF Online Free/);
   const legacy=await fetch(prod+'/api/signature-requests');assert.equal(legacy.status,410);
   const legacyPost=await fetch(prod+'/api/signature-requests',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});assert.equal(legacyPost.status,503);
   const auth=await fetch(prod+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json','X-Forwarded-Proto':'https'},body:JSON.stringify({email:'sender@example.invalid',password})});
   assert.equal(auth.status,200);const cookie=auth.headers.get('set-cookie')?.split(';')[0];assert.ok(cookie);
   const uploaded=await fetch(prod+'/api/signatures',{method:'POST',headers:{'Content-Type':'application/octet-stream','X-Forwarded-Proto':'https',Cookie:cookie!},body:source});
   assert.equal(uploaded.status,201,'Production isolated PDF worker must create a request');
   const createdProd:any=await uploaded.json(),prodSource=(await pool.query('SELECT provider,storage_key FROM esign_sources WHERE request_id=$1',[createdProd.id])).rows[0];objects.push({provider:prodSource.provider,key:prodSource.storage_key});
   const protectedPage=await fetch(prod+'/signatures');assert.match(protectedPage.headers.get('x-robots-tag')||'',/noindex/);
   evidence.productionStartupAuthWorkerAndLegacyClosed=true;
  }finally{child.kill();await new Promise<void>(resolve=>{if(child.exitCode!==null)resolve();else child.once('exit',()=>resolve());});}
 }

 evidence.result='PASS';
} catch(e) { evidence.result='FAIL';evidence.error=(e as Error).message;process.exitCode=1; }
finally {
 if(server)await new Promise<void>(resolve=>server.close(()=>resolve()));
 const deleted=await Promise.allSettled(objects.map(o=>storage.storageFor(o.provider).delete(o.key)));evidence.disposableObjectsCleaned=deleted.every(r=>r.status==='fulfilled');
 if(testPool)await testPool.end();
 if(!/^esign_test_[0-9a-f]{16}$/.test(schema))throw Error('Unsafe schema cleanup');
 await admin.query('DROP SCHEMA IF EXISTS "'+schema+'" CASCADE');await admin.end();
 await writeFile('signature-lifecycle-results.json',JSON.stringify(evidence,null,2));
 console.log(JSON.stringify(evidence,null,2));
}
