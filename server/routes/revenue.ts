import { registerPaymentExceptionRoutes } from "./paymentExceptions";
import { requirePaymentPilot, canPurchaseSubscription } from "../security/paymentPilot";
import { beginPaymentTransaction, lockPayment } from "../services/paymentTransactions";
import type { Express, RequestHandler } from 'express';
import { pool } from '../db';
import { requireAuth } from '../middleware/requireAuth';
import { paymentRateLimit } from '../middleware/security';
import { randomBytes } from 'node:crypto';
import { hasPro, isPlan, PRICES, renewalEnd, USDT_TOKEN, verifyUSDT } from '../services/subscriptionPolicy';
import { sendPaymentConfirmationEmail } from '../services/emailService';

const admin: RequestHandler = (req,res,next)=>{if((req.user as any)?.role!=='admin') {res.status(403).json({error:'Admin access required'});return;}next();};
const route=(fn:RequestHandler):RequestHandler=>async(req,res,next)=>{try{await fn(req,res,next);}catch(e:any){
 if(['40P01','55P03','57014'].includes(e.code)){res.setHeader('Retry-After','5');res.status(503).json({error:'Payment review is busy. Check payment status before retrying.'});return;}
 if(e.code==='23505') {res.status(409).json({error:'Transaction or reference already claimed'});return;}
 console.error('Revenue operation failed', {code:e.code || 'verification_failed'});
 res.status(400).json({error:'Payment operation failed. Check the request and verification configuration.'});
}};
const effective=(s:any)=>s && ({...s,currentPeriodEnd:s.current_period_end});
const visible=(p:any)=>({...p,status:p.status==='initiated'&&new Date(p.expires_at)<=new Date()?'expired':p.status});

export function registerManualRevenueRoutes(app:Express, database = pool) {
 app.get('/api/payments/availability',requireAuth,(_req,res)=>{res.json({controlledAcceptance:process.env.SUBSCRIPTION_PUBLIC_CHECKOUT_ENABLED!=='true',allowed:canPurchaseSubscription(_req.user)});});
 for(const method of ['paypal','usdt'] as const) {
  app.post(`/api/payments/${method}/${method==='paypal'?'manual-initiate':'initiate'}`,paymentRateLimit,requireAuth,requirePaymentPilot,route(async(req,res)=>{
   const {plan}=req.body;if(!isPlan(plan)){res.status(400).json({error:'Invalid plan'});return;}
   const recipient=method==='paypal'?process.env.PAYPAL_MANUAL_EMAIL:process.env.CRYPTO_WALLET_USDT_BEP20;
   if(!recipient || (method==='usdt'?!/^0x[0-9a-fA-F]{40}$/.test(recipient):!/^\S+@\S+\.\S+$/.test(recipient)) || (method==='usdt'&&!process.env.BSC_RPC_URL)) {res.status(503).json({error:'Payment method unavailable'});return;}
   const reference=randomBytes(16).toString('hex'), expires=new Date(Date.now()+86400000);
   await database.query(`INSERT INTO pending_payments(user_id,payment_reference,plan,amount,status,method,recipient,expires_at) VALUES($1,$2,$3,$4,'initiated',$5,$6,$7)`,[(req.user as any).id,reference,plan,PRICES[plan],method,recipient,expires]);
   res.json({paymentReference:reference,plan,amount:PRICES[plan],expiresAt:expires,currency:method==='paypal'?'USD':'USDT',...(method==='paypal'?{paypalEmail:recipient}:{walletAddress:recipient,network:'BSC (BEP20) only',chainId:56,tokenContract:USDT_TOKEN}),instructions:[
    `Pay exactly ${PRICES[plan]} ${method==='paypal'?'USD':'USDT'} to the recipient above.`,
    method==='paypal'?'Use Goods & Services for this commercial purchase. Never use Friends & Family.':'Use BNB Smart Chain (BEP20), chain ID 56 only. Other networks/tokens are not accepted.',
    `Include reference ${reference} where supported. Submit your transaction reference before the request expires.`,
    'Activation follows verification and manual review. No automatic recurring charges. A reference or screenshot alone is not proof of payment.'
   ]});
  }));
  app.post(`/api/payments/${method}/${method==='paypal'?'manual-verify':'verify'}`,paymentRateLimit,requireAuth,requirePaymentPilot,route(async(req,res)=>{
   const hash=String(method==='paypal'?req.body.transactionId||'':req.body.transactionHash||'').trim().toLowerCase();
   if(!(method==='usdt'?/^0x[0-9a-f]{64}$/:/^[a-z0-9]{8,64}$/).test(hash)){res.status(400).json({error:'Invalid transaction reference'});return;}
   const result=await database.query(`WITH claimed AS (UPDATE pending_payments SET transaction_hash=$1,status='pending',updated_at=now(),history=history||$2::jsonb WHERE payment_reference=$3 AND user_id=$4 AND method=$5 AND status='initiated' AND expires_at>(now() AT TIME ZONE 'UTC') AND (verification->'reconciliation'->>'transactionReference' IS NULL OR verification->'reconciliation'->>'transactionReference'=$1) RETURNING id) INSERT INTO subscription_payment_claims(reference) SELECT $1 FROM claimed RETURNING reference`,[hash,JSON.stringify([{action:'submitted',at:new Date().toISOString()}]),req.body.paymentReference,(req.user as any).id,method]);
   if(!result.rowCount){res.status(409).json({error:'Request expired, already submitted or not owned by you'});return;}
   res.json({success:true,status:'pending',message:'Submitted for independent verification and manual review. No subscription has been activated yet.'});
  }));
 }
 app.get('/api/payments/notification-preferences',requireAuth,route(async(req,res)=>{const p=(await database.query('SELECT enabled FROM subscription_notification_preferences WHERE user_id=$1',[(req.user as any).id])).rows[0];res.json({enabled:p?.enabled!==false});}));
 app.patch('/api/payments/notification-preferences',requireAuth,route(async(req,res)=>{if(typeof req.body.enabled!=='boolean'){res.status(400).json({error:'enabled must be boolean'});return;}await database.query('INSERT INTO subscription_notification_preferences(user_id,enabled) VALUES($1,$2) ON CONFLICT(user_id) DO UPDATE SET enabled=EXCLUDED.enabled,updated_at=now()',[(req.user as any).id,req.body.enabled]);res.json({enabled:req.body.enabled});}));
 app.get('/api/payments/history',requireAuth,route(async(req,res)=>{
  const {rows}=await database.query(`SELECT id,payment_reference,transaction_hash,method,plan,amount,status,expires_at,approved_at,rejection_reason,created_at,verification FROM pending_payments WHERE user_id=$1 ORDER BY created_at DESC`,[(req.user as any).id]);res.json(rows.map(p=>{const v=visible(p);return {...v,verification:v.verification?{activationDate:v.verification.activationDate,expirationDate:v.verification.expirationDate}:null};}));
 }));
 app.get('/api/payments/subscription',requireAuth,route(async(req,res)=>{
  const s=(await database.query('SELECT * FROM subscriptions WHERE user_id=$1',[(req.user as any).id])).rows[0];
  res.json({tier:hasPro(effective(s))?'pro':'free',status:s?(hasPro(effective(s))?s.status:'expired'):'none',currentPeriodEnd:s?.current_period_end,cancelAtPeriodEnd:s?.cancel_at_period_end,automaticRenewal:false});
 }));
 app.post('/api/payments/cancel-subscription',requireAuth,route(async(req,res)=>{
  await database.query(`WITH locked_user AS (SELECT id FROM users WHERE id=$1 FOR UPDATE), cancelled AS (UPDATE subscriptions SET status='cancelled',cancel_at_period_end=true,updated_at=now() WHERE user_id IN(SELECT id FROM locked_user) RETURNING user_id) UPDATE pending_payments SET history=history||$2::jsonb WHERE user_id IN(SELECT user_id FROM cancelled) AND status='approved'`,[(req.user as any).id,JSON.stringify([{action:'renewal_cancelled',actor:(req.user as any).id,at:new Date().toISOString()}])]);
  res.json({success:true,message:'Manual subscriptions do not auto-renew. Paid access remains until the expiration date.'});
 }));
}

export function registerRevenueAdminRoutes(app:Express, database = pool, verify = verifyUSDT, confirmEmail = sendPaymentConfirmationEmail) {
 registerPaymentExceptionRoutes(app,database);
 app.get('/api/admin/revenue-summary',requireAuth,admin,route(async(_req,res)=>{
  const receipts=(await database.query(`SELECT coalesce(sum(amount),0)::float AS "totalRevenue",coalesce(sum(amount) FILTER(WHERE approved_at>=date_trunc('month',now() AT TIME ZONE 'UTC')),0)::float AS "monthlyRevenue" FROM pending_payments WHERE status='approved'`)).rows[0];
  const summary=(await database.query(`SELECT count(*) FILTER(WHERE status IN ('active','cancelled') AND current_period_end>(now() AT TIME ZONE 'UTC'))::int AS "activeSubscriptions",count(*) FILTER(WHERE status='cancelled')::int AS "cancelledSubscriptions" FROM subscriptions`)).rows[0];
  const total=(await database.query('SELECT count(*)::int AS total FROM users')).rows[0].total;
  res.json({...receipts,...summary,conversionRate:total?Math.round(summary.activeSubscriptions/total*100):0,currency:'USD',basis:'Approved subscription purchase amounts; excludes customer invoice payments and unrecorded refunds.'});
 }));
 app.post('/api/admin/cancel-subscription/:userId',requireAuth,admin,route(async(req,res)=>{
  const reason=String(req.body.reason||'').trim();if(reason.length<10){res.status(400).json({error:'Record a cancellation reason (at least ten characters)'});return;}
  await database.query(`WITH cancelled AS (UPDATE subscriptions SET status='cancelled',cancel_at_period_end=true,updated_at=now() WHERE user_id=$1 RETURNING user_id) UPDATE pending_payments SET history=history||$2::jsonb WHERE user_id IN(SELECT user_id FROM cancelled) AND status='approved'`,[req.params.userId,JSON.stringify([{action:'renewal_cancelled',actor:(req.user as any).id,notes:reason,at:new Date().toISOString()}])]);
  res.json({success:true,message:'Cancellation recorded; paid access continues through expiration.'});
 }));
 for(const path of ['pending-payments','all-payments']) app.get(`/api/admin/${path}`,requireAuth,admin,route(async(req,res)=>{
  const {rows}=await database.query(`SELECT p.*,u.email AS "userEmail",u.display_name AS "userDisplayName",p.payment_reference AS "paymentReference",p.transaction_hash AS "transactionHash",p.created_at AS "createdAt",p.approved_at AS "approvedAt",p.rejection_reason AS "rejectionReason",s.current_period_start AS "activationDate",s.current_period_end AS "expirationDate" FROM pending_payments p JOIN users u ON u.id=p.user_id LEFT JOIN subscriptions s ON s.user_id=p.user_id WHERE ($1::text IS NULL OR p.status=$1) ORDER BY p.created_at DESC`,[path==='pending-payments'?'pending':(typeof req.query.status==='string'?req.query.status:null)]);res.json(rows.map(visible));
 }));
 for(const action of ['approve','reject'] as const) app.post(`/api/admin/${action}-payment/:paymentId`,requireAuth,admin,route(async(req,res)=>{
  const notes=String(action==='reject'?req.body.reason||'':req.body.notes||'').trim();
  if(notes.length<10 || notes.length>2000){res.status(400).json({error:'Provide verification notes (10–2000 characters)'});return;}
  if(action==='approve'&&req.body.receiptConfirmed!==true){res.status(400).json({error:'Confirm actual receipt and customer ownership in the authorized account, not a screenshot or reference alone'});return;}
  const c=await database.connect();let email:any;
  try {
   await beginPaymentTransaction(c);
   const {payment:p,user}=await lockPayment(c,String(req.params.paymentId));
   if(!p||p.status!=='pending'||!isPlan(p.plan)||!['usdt','paypal'].includes(p.method)||!p.transaction_hash) throw new Error('Payment cannot be processed');
   let evidence:any={...p.verification,notes,receiptConfirmed:req.body.receiptConfirmed===true};
   if(action==='approve') {
    if(p.amount!==PRICES[p.plan as keyof typeof PRICES])throw new Error('Pricing mismatch');
    if(p.method==='usdt') evidence={...evidence,...await verify(p.transaction_hash,p.recipient,p.amount,p.verification?.reconciliation?.allowPreIntent ? undefined : new Date(p.created_at))};
    else {if(!Number.isFinite(Number(req.body.verifiedAmount))||Number(req.body.verifiedAmount)<p.amount||req.body.currency!=='USD')throw new Error('Receipt amount/currency mismatch');evidence={...evidence,verifiedAmount:Number(req.body.verifiedAmount),currency:'USD'};}
    const old=(await c.query('SELECT * FROM subscriptions WHERE user_id=$1 FOR UPDATE',[p.user_id])).rows[0];
    if(p.verification?.reconciliation?.allowPreIntent && p.verification.reconciliation.transactionReference!==p.transaction_hash.toLowerCase())throw new Error('Reconciliation evidence mismatch');
    const now=new Date(),end=renewalEnd(p.plan,hasPro(effective(old))?new Date(old.current_period_end):null,now);
    await c.query(`INSERT INTO subscriptions(user_id,tier,status,current_period_start,current_period_end,cancel_at_period_end) VALUES($1,$2,'active',$3,$4,false) ON CONFLICT(user_id) DO UPDATE SET tier=EXCLUDED.tier,status='active',current_period_start=EXCLUDED.current_period_start,current_period_end=EXCLUDED.current_period_end,cancel_at_period_end=false,updated_at=now()`,[p.user_id,p.plan==='monthly'?'pro_monthly':'pro_yearly',now,end]);
    await c.query("UPDATE users SET subscription_tier='pro',subscription_status='active',updated_at=now() WHERE id=$1",[p.user_id]);
    evidence={...evidence,activationDate:now.toISOString(),expirationDate:end.toISOString()};
    const units = p.method==='usdt' ? BigInt(evidence.amountUnits) : null;
    const verifiedAmount = units===null ? `${evidence.verifiedAmount} USD` : `${units/BigInt('1000000000000000000')}.${(units%BigInt('1000000000000000000')).toString().padStart(18,'0').replace(/0+$/,'')||'0'} USDT`;
    email={user,plan:p.plan,amount:verifiedAmount,reference:p.payment_reference,committed:{activationDate:now.toISOString(),paidThrough:end.toISOString()}};
   }
   const status=action==='approve'?'approved':'rejected';
   await c.query(`UPDATE pending_payments SET status=$1,approved_by=$2,approved_at=now(),rejection_reason=$3,verification=$4::jsonb,history=history||$5::jsonb,updated_at=now() WHERE id=$6`,[status,(req.user as any).id,action==='reject'?notes:null,JSON.stringify(evidence),JSON.stringify([{action:status,actor:(req.user as any).id,notes,at:new Date().toISOString()}]),p.id]);
   await c.query('COMMIT');
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
  if(email) {try{await confirmEmail(email.user.email,email.user.display_name||email.user.email,`Pro ${email.plan}`,email.amount,email.reference,email.committed);}catch{console.error('Subscription confirmation delivery failed');}}
  res.json({success:true,message:action==='approve'?'Payment verified and subscription activated':'Payment rejected'});
 }));
}
