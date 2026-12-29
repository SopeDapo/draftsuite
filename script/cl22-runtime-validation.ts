/** PREPARED ONLY: requires approval and privately provisioned isolated runtime login. */
import '../server/config/loadEnv';import pg from 'pg';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import {randomUUID} from 'node:crypto';
const runtime=new URL(process.env.CL22_RUNTIME_DATABASE_URL||'');
assert.equal(runtime.hostname,'127.0.0.1');assert.equal(runtime.port,'15432');
assert.match(runtime.pathname,/^\/clientdocs_cl21_validation_\d{8}$/);assert.equal(decodeURIComponent(runtime.username),'clientdocs_runtime');
const adminUrl=new URL(process.env.DATABASE_URL!);adminUrl.hostname='127.0.0.1';adminUrl.port='15432';adminUrl.pathname=runtime.pathname;
const admin=new pg.Client({connectionString:adminUrl.toString()});await admin.connect();
process.env.DATABASE_URL=runtime.toString();process.env.NODE_ENV='test';process.env.NODE_TEST_CONTEXT='cl22-runtime';
const pool=new pg.Pool({connectionString:runtime.toString(),max:4});const results:any[]=[];
async function check(name:string,fn:()=>Promise<void>){await fn();results.push({name,status:'PASS'});}
try{
 assert.equal((await admin.query('SELECT value FROM cl21_validation_marker')).rows[0].value,'synthetic-only');
 const id=randomUUID(),account=randomUUID();
 await admin.query('INSERT INTO users(id,email,role) VALUES($1,$2,\'admin\')',[id,id+'@example.test']);
 await admin.query('INSERT INTO accounts(id,owner_user_id) VALUES($1,$2)',[account,id]);
 await check('runtime authenticates without administrative attributes',async()=>{const r=(await pool.query('SELECT rolsuper,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls FROM pg_roles WHERE rolname=current_user')).rows[0];assert.ok(Object.values(r).every(v=>v===false));});
 await check('runtime account, sequence, trigger and Free allocation access',async()=>{for(let i=0;i<10;i++)await pool.query("INSERT INTO tracked_documents(user_id,account_id,template_type,title) VALUES($1,$2,'invoice','Runtime fixture')",[id,account]);await assert.rejects(pool.query("INSERT INTO tracked_documents(user_id,account_id,template_type,title) VALUES($1,$2,'invoice','Over limit')",[id,account]),(e:any)=>e.code==='P0001');});
 await check('session writes require no schema creation',async()=>{const sid=randomUUID();await pool.query('INSERT INTO session(sid,sess,expire) VALUES($1,$2,now()+interval \'1 hour\')',[sid,JSON.stringify({cookie:{}})]);await pool.query('DELETE FROM session WHERE sid=$1',[sid]);});
 await check('row locking and payment-reference claim access',async()=>{const c=await pool.connect();try{await c.query('BEGIN');await c.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[id]);await c.query('INSERT INTO subscription_payment_claims(reference) VALUES($1)',[randomUUID()]);await c.query('ROLLBACK');}finally{c.release();}});
 const {reserveStorage}=await import('../server/services/storageAllocation');
 await check('storage accounting reservations work without elevated privileges',async()=>{await reserveStorage(account,'r2','cl22/'+randomUUID(),128,pool);});
 await check('existing outbox and notification tables permit runtime writes',async()=>{const key=randomUUID();await pool.query("INSERT INTO background_jobs(account_id,job_type,entity_type,entity_id,idempotency_key,run_at,payload) VALUES($1,'subscription.notice','subscription',$2,$3,now(),'{}')",[account,randomUUID(),key]);await pool.query("INSERT INTO subscription_notice_deliveries(idempotency_key,status) VALUES($1,'sending')",[key]);await pool.query('DELETE FROM subscription_notice_deliveries WHERE idempotency_key=$1',[key]);});
 const express=(await import('express')).default;const {registerRevenueAdminRoutes}=await import('../server/routes/revenue');
 await check('actual synthetic payment approval and subscription enforcement use runtime role',async()=>{const p=(await admin.query("INSERT INTO pending_payments(user_id,payment_reference,transaction_hash,plan,amount,method,recipient,status,expires_at) VALUES($1,$2,$3,'monthly',10,'paypal','fixture@example.test','pending',now()+interval '1 day') RETURNING id",[id,randomUUID(),randomUUID().replaceAll('-','')])).rows[0];const app=express();app.use(express.json());app.use((req,_res,next)=>{req.user={id,role:'admin'} as any;req.isAuthenticated=(()=>true) as any;next();});registerRevenueAdminRoutes(app,pool,async()=>{throw new Error('No chain verification expected');},async()=>{});const server=app.listen(0,'127.0.0.1');await new Promise<void>(r=>server.once('listening',r));try{const r=await fetch('http://127.0.0.1:'+(server.address() as any).port+'/api/admin/approve-payment/'+p.id,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({receiptConfirmed:true,verifiedAmount:10,currency:'USD',notes:'Synthetic isolated runtime receipt and payer association; no funds moved'})});assert.equal(r.status,200);assert.equal((await pool.query('SELECT status FROM subscriptions WHERE user_id=$1',[id])).rows[0].status,'active');}finally{server.closeAllConnections();await new Promise<void>(r=>server.close(()=>r()));}});
 await check('runtime cannot create tables or erase replay/audit evidence',async()=>{await assert.rejects(pool.query('CREATE TABLE public.cl22_forbidden(id int)'),(e:any)=>e.code==='42501');await assert.rejects(pool.query('DELETE FROM subscription_payment_claims WHERE false'),(e:any)=>e.code==='42501');await assert.rejects(pool.query('TRUNCATE business_events'),(e:any)=>e.code==='42501');});
 await check('runtime concurrent Free document inserts serialize at ten',async()=>{
  const u=randomUUID(),a=randomUUID();await admin.query('INSERT INTO users(id,email) VALUES($1,$2)',[u,u+'@example.test']);await admin.query('INSERT INTO accounts(id,owner_user_id) VALUES($1,$2)',[a,u]);
  for(let n=0;n<9;n++)await pool.query("INSERT INTO tracked_documents(user_id,account_id,template_type,title) VALUES($1,$2,'invoice','Concurrent runtime')",[u,a]);
  const r=await Promise.allSettled([1,2].map(()=>pool.query("INSERT INTO tracked_documents(user_id,account_id,template_type,title) VALUES($1,$2,'invoice','Concurrent runtime')",[u,a])));assert.equal(r.filter(x=>x.status==='fulfilled').length,1);
 });
 await check('runtime concurrent storage reservations preserve allocation',async()=>{
  const u=randomUUID(),a=randomUUID();await admin.query('INSERT INTO users(id,email) VALUES($1,$2)',[u,u+'@example.test']);await admin.query('INSERT INTO accounts(id,owner_user_id) VALUES($1,$2)',[a,u]);
  await pool.query("INSERT INTO account_storage_objects(account_id,provider,storage_key,bytes) VALUES($1,'r2',$2,99999900)",[a,randomUUID()]);
  const r=await Promise.allSettled([1,2].map(()=>reserveStorage(a,'r2',randomUUID(),80,pool)));assert.equal(r.filter(x=>x.status==='fulfilled').length,1);
 });
}catch(e:any){results.push({name:'runtime validation',status:'FAIL',code:e.code||'assertion'});process.exitCode=1;}
finally{await admin.end();await pool.end();const {pool:modulePool}=await import('../server/db');await modulePool.end();await fs.writeFile('.logs/cl22-runtime-validation.json',JSON.stringify({isolatedOnly:true,noFundsMoved:true,results},null,2));console.log(JSON.stringify({isolatedOnly:true,results}));}
