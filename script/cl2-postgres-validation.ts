import '../server/config/loadEnv';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import pg from 'pg';
const port=Number(process.env.CL2_DATABASE_TUNNEL_PORT);
if(!Number.isInteger(port)||port<1||port>65535)throw new Error('SSH tunnel port required');
const url=new URL(process.env.DATABASE_URL!);url.hostname='127.0.0.1';url.port=String(port);
const c=new pg.Client({connectionString:url.toString(),connectionTimeoutMillis:15000});
try {
 await c.connect();await c.query('SET search_path=pg_temp');
 for(const name of ['users','subscriptions','pending_payments','tracked_documents','reminders'])await c.query(`CREATE TEMP TABLE ${name} (LIKE public.${name} INCLUDING DEFAULTS INCLUDING CONSTRAINTS)`);
 let migration=await readFile('migrations/0008_cl2_subscription_integrity.sql','utf8');
 migration=migration.replace(/^BEGIN;$/m,'').replace(/^COMMIT;$/m,'').replaceAll('FUNCTION cl2_enforce_free_limits','FUNCTION pg_temp.cl2_enforce_free_limits').replace('CREATE TABLE IF NOT EXISTS subscription_payment_claims','CREATE TEMP TABLE IF NOT EXISTS subscription_payment_claims');
 await c.query(migration);
 await c.query("INSERT INTO users(id,email) VALUES('fixture','fixture@example.test')");
 await c.query("INSERT INTO pending_payments(user_id,payment_reference,transaction_hash,plan,amount) VALUES('fixture','one','ABC12345','monthly',10)");
 await assert.rejects(c.query("INSERT INTO pending_payments(user_id,payment_reference,transaction_hash,plan,amount) VALUES('fixture','two','abc12345','monthly',10)"),(e:any)=>e.code==='23505');
 await c.query("INSERT INTO subscription_payment_claims(reference) VALUES('abc12345')");await c.query('DELETE FROM pending_payments');
 await assert.rejects(c.query("INSERT INTO subscription_payment_claims(reference) VALUES('abc12345')"),(e:any)=>e.code==='23505');
 for(let i=0;i<10;i++)await c.query("INSERT INTO tracked_documents(user_id,account_id,template_type,title) VALUES('fixture','test-account','invoice','fixture')");
 await assert.rejects(c.query("INSERT INTO tracked_documents(user_id,account_id,template_type,title) VALUES('fixture','test-account','invoice','over limit')"),(e:any)=>e.code==='P0001');
 for(let i=0;i<5;i++)await c.query("INSERT INTO reminders(user_id,account_id,document_id,reminder_date) VALUES('fixture','test-account','document',now())");
 await assert.rejects(c.query("INSERT INTO reminders(user_id,account_id,document_id,reminder_date) VALUES('fixture','test-account','document',now())"),(e:any)=>e.code==='P0001');
 await c.query("INSERT INTO subscriptions(user_id,tier,status,current_period_end) VALUES('fixture','pro_monthly','active',now()+interval '1 month')");
 await c.query("INSERT INTO tracked_documents(user_id,account_id,template_type,title) VALUES('fixture','test-account','invoice','Pro allowed')");
 await assert.rejects(c.query("INSERT INTO subscriptions(user_id,tier,status) VALUES('fixture','pro_yearly','active')"),(e:any)=>e.code==='23505');
 await c.query("UPDATE subscriptions SET current_period_end=now()-interval '1 second'");
 await assert.rejects(c.query("INSERT INTO tracked_documents(user_id,account_id,template_type,title) VALUES('fixture','test-account','invoice','expired denied')"),(e:any)=>e.code==='P0001');
 assert.equal((await c.query('SELECT count(*)::int AS n FROM tracked_documents')).rows[0].n,11);
 // Exercise the actual HTTP approval handlers against session-local tables only.
 process.env.NODE_TEST_CONTEXT='cl2-temporary-postgres';process.env.DATABASE_URL=url.toString();
 const {default:express}=await import('express');const {once}=await import('node:events');
 const {registerManualRevenueRoutes,registerRevenueAdminRoutes}=await import('../server/routes/revenue');
 const {pool}=await import('../server/db');
 const app=express();app.use(express.json());app.use((req,_res,next)=>{req.user={id:'subscriber',role:'admin'} as any;req.isAuthenticated=(()=>true) as any;next();});
 const database={query:c.query.bind(c),connect:async()=>({query:c.query.bind(c),release(){}})} as any;
 registerManualRevenueRoutes(app,database);registerRevenueAdminRoutes(app,database,async()=>{throw new Error('fixture verification fails');},async()=>{});
 await c.query("INSERT INTO users(id,email) VALUES('subscriber','subscriber@example.test')");
 const server=app.listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+(server.address() as any).port;
 const post=(path:string,body:any)=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 try {
  const oldEmail=process.env.PAYPAL_MANUAL_EMAIL;process.env.PAYPAL_MANUAL_EMAIL='fixture@example.test';
  let previousEnd:Date|undefined;
  for(const [i,plan] of ['monthly','yearly'].entries()) {
   const r=await post('/api/payments/paypal/manual-initiate',{plan});assert.equal(r.status,200);const intent=await r.json();
   assert.equal((await post('/api/payments/paypal/manual-verify',{paymentReference:intent.paymentReference,transactionId:'fixture000'+i})).status,200);
   const payment=(await c.query('SELECT * FROM pending_payments WHERE payment_reference=$1',[intent.paymentReference])).rows[0];
   const body={notes:'Synthetic authorized receipt fixture only',receiptConfirmed:true,verifiedAmount:100,currency:'USD'};
   assert.equal((await post('/api/admin/approve-payment/'+payment.id,body)).status,200);
   const subscription=(await c.query("SELECT * FROM subscriptions WHERE user_id='subscriber'")).rows[0];
   assert.equal(subscription.tier,plan==='monthly'?'pro_monthly':'pro_yearly');
   if(previousEnd)assert.ok(subscription.current_period_end>previousEnd);previousEnd=subscription.current_period_end;
   assert.equal((await post('/api/admin/approve-payment/'+payment.id,body)).status,400);
   assert.equal((await c.query("SELECT current_period_end FROM subscriptions WHERE user_id='subscriber'")).rows[0].current_period_end.getTime(),previousEnd!.getTime());
  }
  if(oldEmail===undefined)delete process.env.PAYPAL_MANUAL_EMAIL;else process.env.PAYPAL_MANUAL_EMAIL=oldEmail;
  await c.query("INSERT INTO pending_payments(user_id,payment_reference,transaction_hash,method,plan,amount,status,recipient) VALUES('subscriber','rpc-failure','0x' || repeat('a',64),'usdt','monthly',10,'pending','0x' || repeat('b',40))");
  const failed=(await c.query("SELECT id FROM pending_payments WHERE payment_reference='rpc-failure'")).rows[0];
  assert.equal((await post('/api/admin/approve-payment/'+failed.id,{notes:'Synthetic failed verification fixture',receiptConfirmed:true})).status,400);
  assert.equal((await c.query("SELECT status FROM pending_payments WHERE payment_reference='rpc-failure'")).rows[0].status,'pending');
  assert.equal((await c.query("SELECT current_period_end FROM subscriptions WHERE user_id='subscriber'")).rows[0].current_period_end.getTime(),previousEnd!.getTime());
 }finally{server.closeAllConnections();await new Promise<void>(r=>server.close(()=>r()));await pool.end();}
 console.log(JSON.stringify({temporaryPostgresValidation:'PASS',migration:true,duplicateClaims:true,replayAfterDeletion:true,freeDocumentLimit:true,freeReminderLimit:true,proAccess:true,expiry:true,uniqueSubscription:true,httpPayPalApproval:true,httpMonthlyAnnualRenewal:true,httpRepeatedApproval:true,httpVerificationRollback:true,productionRecordsChanged:false}));
} catch(e:any){console.error(JSON.stringify({temporaryPostgresValidation:'FAIL',code:e.code,message:e.message}));process.exitCode=1;}finally{await c.end();}
