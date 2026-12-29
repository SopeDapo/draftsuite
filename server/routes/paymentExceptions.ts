import type { Express, RequestHandler } from 'express';
import { z } from 'zod';
import { pool } from '../db';
import { requireAuth } from '../middleware/requireAuth';
import { beginPaymentTransaction, lockPayment } from '../services/paymentTransactions';
import { isPlan, PRICES } from '../services/subscriptionPolicy';

const schema=z.object({action:z.enum(['extend_submission','reopen_review','hydrate_legacy','record_reversal','record_refund']),notes:z.string().trim().min(10).max(2000),evidenceReference:z.string().trim().min(10).max(500),receiptConfirmed:z.literal(true),payerAssociationConfirmed:z.literal(true),allowPreIntent:z.boolean().optional(),transactionReference:z.string().trim().min(8).max(66).optional(),method:z.enum(['paypal','usdt']).optional(),recipient:z.string().trim().max(254).optional()}).strict();
const admin:RequestHandler=(req,res,next)=>{if((req.user as any)?.role!=='admin'){res.status(403).json({error:'Administrator authorization required'});return;}next();};
export function registerPaymentExceptionRoutes(app:Express,database=pool){
 app.post('/api/admin/payments/:paymentId/reconcile',requireAuth,admin,async(req,res)=>{
  const parsed=schema.safeParse(req.body);if(!parsed.success){res.status(400).json({error:'Independent receipt, payer association, notes and evidence reference are required'});return;}
  const input=parsed.data,c=await database.connect();
  try{
   await beginPaymentTransaction(c);const {payment:p}=await lockPayment(c,String(req.params.paymentId));
   if(!isPlan(p.plan)||p.amount!==PRICES[p.plan as keyof typeof PRICES])throw new Error('Legacy pricing needs owner investigation');
   let status=p.status,method=p.method,recipient=p.recipient,expiry=p.expires_at;
   const reconciliation={action:input.action,evidenceReference:input.evidenceReference,allowPreIntent:input.allowPreIntent===true,transactionReference:(input.transactionReference||p.transaction_hash||'').toLowerCase(),at:new Date().toISOString(),actor:(req.user as any).id};
   if(input.action==='hydrate_legacy'){
    if(p.method||p.recipient||!['pending','rejected'].includes(status)||!input.method||!input.recipient)throw new Error('Invalid legacy reconciliation');
    const configured=input.method==='paypal'?process.env.PAYPAL_MANUAL_EMAIL:process.env.CRYPTO_WALLET_USDT_BEP20;
    if(!configured||configured.toLowerCase()!==input.recipient.toLowerCase())throw new Error('Recipient does not match authorized configuration');
    method=input.method;recipient=input.recipient;
   }else if(input.action==='extend_submission'){
    if(status!=='initiated'||!p.method||!p.recipient||!input.transactionReference)throw new Error('No eligible intent');
    expiry=new Date(Date.now()+86400000);
   }else if(input.action==='reopen_review'){
    if(status!=='rejected'||!p.method||!p.recipient||!p.transaction_hash)throw new Error('Payment cannot be reopened');
    if(reconciliation.transactionReference!==p.transaction_hash.toLowerCase())throw new Error('Cannot reassign transaction');
    status='pending';
   }else{
    if(status!=='approved')throw new Error('Only an approved payment can record a verified reversal/refund');
    status=input.action==='record_refund'?'refunded':'reversed';
    // Conservatively suspend premium access for owner reconciliation; never remove business records.
    await c.query("UPDATE subscriptions SET status='suspended',updated_at=now() WHERE user_id=$1",[p.user_id]);
    await c.query("UPDATE users SET subscription_tier='free',subscription_status='suspended',updated_at=now() WHERE id=$1",[p.user_id]);
   }
   if(!/^(?:0x[0-9a-f]{64}|[a-z0-9]{8,64})$/.test(reconciliation.transactionReference))throw new Error('Independent transaction evidence is required');
   await c.query(`UPDATE pending_payments SET status=$1,method=$2,recipient=$3,expires_at=$4,verification=coalesce(verification,'{}'::jsonb)||$5::jsonb,history=history||$6::jsonb,updated_at=now() WHERE id=$7`,[status,method,recipient,expiry,JSON.stringify({reconciliation}),JSON.stringify([{...reconciliation,notes:input.notes}]),p.id]);
   await c.query('COMMIT');res.json({success:true,status,message:'Reconciliation recorded. No funds moved and no payment was automatically approved.'});
  }catch(e:any){await c.query('ROLLBACK');const retryable=['40P01','55P03','57014'].includes(e.code);if(retryable)res.setHeader('Retry-After','5');res.status(retryable?503:409).json({error:'Reconciliation could not be completed. Preserve the claim and investigate independently.'});}finally{c.release();}
 });
}
