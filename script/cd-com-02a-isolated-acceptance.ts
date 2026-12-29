/** Explicit disposable PostgreSQL target only. No dotenv/production connection fallback. */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import express from 'express';
import { once } from 'node:events';

const evidenceDir = process.env.CD_COM_02A_EVIDENCE_DIR || 'evidence/CD-COM-02A';
const target = process.env.CD_COM_02A_DATABASE_URL;
if (!target) {
 await fs.writeFile(evidenceDir+'/isolated-database-results.json',JSON.stringify({status:'BLOCKED',productionAccess:false,reason:'No explicit disposable CD_COM_02A_DATABASE_URL or available local PostgreSQL target; no database-backed assertions executed.',results:[]},null,2));
 throw new Error('BLOCKED: explicit disposable CD_COM_02A_DATABASE_URL required');
}
const url = new URL(target);
if (!['127.0.0.1','localhost','[::1]'].includes(url.hostname) || !/^\/clientdocs_cd_com_02a_[a-z0-9_]+$/.test(url.pathname)) throw new Error('Refusing non-loopback or non-CD-COM-02A database');
const database = new pg.Pool({connectionString:target,max:12});
const results: {name:string;status:string}[]=[];
let server: ReturnType<express.Express['listen']> | undefined;
let applicationPool: pg.Pool | undefined;
try {
  assert.equal((await database.query('SELECT value FROM cd_com_02a_validation_marker')).rows[0]?.value,'synthetic-only');
  assert.equal(Number((await database.query("SELECT count(*) FROM users WHERE email NOT LIKE '%@example.test'")).rows[0].count),0,'Non-synthetic identities present; refusing writes');
  if(process.env.CD_COM_02A_SCHEMA_PREPARED==='true') {
    assert.equal((await database.query("SELECT count(*)::int AS n FROM information_schema.columns WHERE table_name='users' AND column_name='auth_version'")).rows[0].n,1);
    await database.query('SELECT 1 FROM private_object_cleanup LIMIT 0');
  } else await database.query(await fs.readFile('migrations/0010_cd_com_02a_security.sql','utf8'));
  process.env.DATABASE_URL=target;process.env.DATABASE_SSL_MODE='disable';process.env.NODE_ENV='test';
  process.env.NODE_TEST_CONTEXT='cd-com-02a-isolated';process.env.CL21_CAPTURE_EMAILS='true';
  process.env.PRIVATE_UPLOAD_DIR=process.cwd()+'/'+evidenceDir+'/private-fixtures';
  process.env.FILE_STORAGE_PROVIDER='local-private';
  process.env.REQUEST_TOKEN_ENCRYPTION_KEY='synthetic-cd-com-02a-32-byte-test-key';
  const {registerClientRoutes}=await import('../server/routes/clients');
  const {registerDocumentRequestRoutes}=await import('../server/routes/documentRequests');
  const {deleteAccountWithCleanup,runPrivateObjectCleanup}=await import('../server/accounts/deletion');
  const {deliverOnce}=await import('../server/jobs/notificationDelivery');
  const {newPasswordReset,consumePasswordReset}=await import('../server/security/authLifecycle');
  const {pool}=await import('../server/db');applicationPool=pool;
  const users=new Map<string,any>();
  async function identity(){const id=randomUUID(),account=randomUUID();await database.query('INSERT INTO users(id,email) VALUES($1,$2)',[id,id+'@example.test']);await database.query('INSERT INTO accounts(id,owner_user_id) VALUES($1,$2)',[account,id]);users.set(id,{id,role:'user'});return{id,account};}
  const a=await identity(),b=await identity();
  const app=express();app.use(express.json());app.use((req,_res,next)=>{req.user=users.get(String(req.headers['x-synthetic-user']));req.isAuthenticated=(()=>!!req.user) as any;next();});
  registerClientRoutes(app);registerDocumentRequestRoutes(app);app.use((error:any,_req:any,res:any,_next:any)=>res.status(error.status||500).json({error:'Isolated request failed',code:error.code||error.cause?.code||'operation_failed'}));
  server=app.listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+(server.address() as any).port;
  const call=(p:string,u:any,method='GET',body?:any,headers:any={})=>fetch(base+p,{method,headers:{...(u?{'x-synthetic-user':u.id}:{}),...(Buffer.isBuffer(body)?{'Content-Type':'application/octet-stream'}:body?{'Content-Type':'application/json'}:{}),...headers},body:body===undefined?undefined:Buffer.isBuffer(body)?body:JSON.stringify(body)});
  const check=async(name:string,fn:()=>Promise<void>)=>{await fn();results.push({name,status:'PASS'});};
  const client=await(await call('/api/clients',a,'POST',{name:'Synthetic Client',email:'client@example.test'})).json();
  const request=await(await call('/api/document-requests',a,'POST',{clientId:client.id,title:'Synthetic request',items:[{label:'File',responseType:'file',required:true},{label:'Text',responseType:'text',required:true}]})).json();
  const link=async()=>{await call('/api/document-requests/'+request.request.id+'/send',a,'POST',{});const row=(await database.query('SELECT token_encrypted FROM document_requests WHERE id=$1',[request.request.id])).rows[0];return(await import('../server/documentRequests/domain')).decryptGuestToken(row.token_encrypted);};
  const token=await link(),rid=request.request.id,item=request.items[0].id;
  await check('cross-account client read and modification denied',async()=>{assert.equal((await call('/api/clients/'+client.id,b)).status,404);assert.equal((await call('/api/clients/'+client.id,b,'PATCH',{name:'Wrong'})).status,404);});
  await check('cross-account document/request access and modification denied',async()=>{assert.equal((await call('/api/document-requests/'+rid,b)).status,404);assert.equal((await call('/api/document-requests/'+rid+'/cancel',b,'POST',{})).status,404);assert.equal((await call(`/api/document-requests/${rid}/items/${item}/file`,b)).status,404);});
  await check('guest expiry and subsequent renewal token revocation',async()=>{await database.query("UPDATE document_requests SET token_expires_at=$2 WHERE id=$1",[rid,new Date(Date.now()-60000)]);assert.equal((await call('/api/request-link/'+token,null)).status,404,'Expired or revoked token must not resolve');await database.query("UPDATE document_requests SET token_expires_at=$2,last_delivery_queued_at=$3 WHERE id=$1",[rid,new Date(Date.now()+86400000),new Date(Date.now()-120000)]);assert.equal((await call('/api/document-requests/'+rid+'/resend',a,'POST',{})).status,202);assert.equal((await call('/api/request-link/'+token,null)).status,404);});
  const freshRow=(await database.query('SELECT token_encrypted FROM document_requests WHERE id=$1',[rid])).rows[0];const fresh=(await import('../server/documentRequests/domain')).decryptGuestToken(freshRow.token_encrypted);
  const upload=(text:string)=>call(`/api/request-link/${fresh}/items/${item}/upload`,null,'POST',Buffer.from(text),{'x-file-name':'fixture.txt','x-file-type':'text/plain'});
  await check('concurrent replacements retain exactly one current reference and durable old-file deletion',async()=>{const r=await Promise.all([upload('first'),upload('second')]);const outcomes=await Promise.all(r.map(async x=>({status:x.status,body:x.status===200?'accepted':await x.json()})));assert.ok(r.every(x=>x.status===200),JSON.stringify(outcomes));const row=(await database.query('SELECT storage_key FROM document_request_items WHERE id=$1',[item])).rows[0];assert.ok(row.storage_key);assert.equal(Number((await database.query("SELECT count(*) FROM background_jobs WHERE job_type='file.delete' AND account_id=$1",[a.account])).rows[0].count),1);});
  await check('concurrent cancellation/upload leaves request cancelled and token unusable',async()=>{const r=await Promise.all([upload('third'),call('/api/document-requests/'+rid+'/cancel',a,'POST',{})]);assert.equal(r[1].status,200);assert.ok([200,409].includes(r[0].status));assert.equal((await call('/api/request-link/'+fresh,null)).status,404);});
  await check('concurrent password reset single-use and version/session revocation',async()=>{const reset=newPasswordReset();await database.query('UPDATE users SET reset_password_token=$1,reset_password_expires=$2 WHERE id=$3',[reset.digest,reset.expiresAt,a.id]);await database.query('INSERT INTO session(sid,sess,expire) VALUES($1,$2,now()+interval \'1 day\')',[randomUUID(),JSON.stringify({passport:{user:a.id}})]);const r=await Promise.all([consumePasswordReset(database,reset.token,'synthetic-hash'),consumePasswordReset(database,reset.token,'other-hash')]);assert.equal(r.filter(Boolean).length,1);assert.equal((await database.query('SELECT auth_version FROM users WHERE id=$1',[a.id])).rows[0].auth_version,1);assert.equal(Number((await database.query("SELECT count(*) FROM session WHERE sess->'passport'->>'user'=$1 OR sess->'passport'->'user'->>'id'=$1",[a.id])).rows[0].count),0);});
  await check('durable account cleanup survives cascade and storage failure/retry',async()=>{const queued=await deleteAccountWithCleanup(a.id,a.account);assert.ok(queued>0);assert.equal(Number((await database.query('SELECT count(*) FROM accounts WHERE id=$1',[a.account])).rows[0].count),0);await runPrivateObjectCleanup(10,database,async()=>{throw Error('Synthetic storage unavailable');});assert.ok(Number((await database.query("SELECT count(*) FROM private_object_cleanup WHERE account_id=$1 AND status='pending'",[a.account])).rows[0].count)>0);await database.query('UPDATE private_object_cleanup SET run_at=now() WHERE account_id=$1',[a.account]);await runPrivateObjectCleanup(10,database);assert.equal(Number((await database.query("SELECT count(*) FROM private_object_cleanup WHERE account_id=$1 AND status<>'completed'",[a.account])).rows[0].count),0);});
  await check('duplicate notification and uncertain acceptance do not blindly resend',async()=>{let n=0;const key='cd-com-02a:'+randomUUID();await deliverOnce(key,async()=>{n++;},database);await deliverOnce(key,async()=>{n++;},database);assert.equal(n,1);const uncertain=key+':uncertain';await assert.rejects(deliverOnce(uncertain,async()=>{throw Error('Synthetic timeout');},database));await assert.rejects(deliverOnce(uncertain,async()=>{n++;},database));assert.equal(n,1);});
} catch(error) {results.push({name:error instanceof Error?error.message:'Acceptance failed',status:'FAIL OR BLOCKED'});process.exitCode=1;}
finally {if(server){server.closeAllConnections();await new Promise<void>(r=>server!.close(()=>r()));}await database.end();await applicationPool?.end();}
await fs.writeFile(evidenceDir+'/isolated-database-results.json',JSON.stringify({syntheticOnly:true,productionAccess:false,results},null,2));
console.log(JSON.stringify(results));
