import { pool } from '../db';

export const SUBSCRIPTION_NOTICE_DAYS=[7,3,1,0,-7] as const;
export function noticeKey(subscriptionId:string,end:Date,days:number){return `subscription:${subscriptionId}:${end.toISOString()}:${days}`;}
export function noticeTime(end:Date,days:number){return new Date(end.getTime()-days*86400000);}

export async function scheduleSubscriptionNotices(database=pool,now=new Date()){
 const subscriptions=(await database.query(`SELECT s.id,s.current_period_end,a.id AS account_id FROM subscriptions s JOIN accounts a ON a.owner_user_id=s.user_id
  LEFT JOIN subscription_notification_preferences p ON p.user_id=s.user_id WHERE coalesce(p.enabled,true) AND s.status IN ('active','cancelled','expired')
  AND s.current_period_end >= $1`,[new Date(now.getTime()-8*86400000)])).rows;
 for(const s of subscriptions){
  const end=new Date(s.current_period_end);
  for(const days of SUBSCRIPTION_NOTICE_DAYS){
   const runAt=noticeTime(end,days);if(runAt.getTime()<now.getTime()-86400000)continue; // Never send a backlog of obsolete milestones.
   await database.query(`INSERT INTO background_jobs(account_id,job_type,entity_type,entity_id,idempotency_key,run_at,payload) VALUES($1,'subscription.notice','subscription',$2,$3,$4,$5::jsonb) ON CONFLICT(idempotency_key) DO NOTHING`,[s.account_id,s.id,noticeKey(s.id,end,days),runAt,JSON.stringify({periodEnd:end.toISOString(),days})]);
  }
 }
}

export type NoticeSender=(to:string,name:string,end:Date,days:number,key:string)=>Promise<void>;
export async function deliverSubscriptionNotice(job:any,send:NoticeSender,database=pool){
 const s=(await database.query(`SELECT s.*,u.email,u.display_name,coalesce(p.enabled,true) AS notices_enabled FROM subscriptions s JOIN users u ON u.id=s.user_id
 LEFT JOIN subscription_notification_preferences p ON p.user_id=s.user_id WHERE s.id=$1`,[job.entityId])).rows[0];
 const days=Number(job.payload?.days),end=new Date(s?.current_period_end);
 if(!s||!s.notices_enabled||!['active','cancelled','expired'].includes(s.status)||!SUBSCRIPTION_NOTICE_DAYS.includes(days as any)||end.toISOString()!==job.payload?.periodEnd||noticeTime(end,days)>new Date())return;
 // A worker arriving over a day late skips that milestone rather than send obsolete reminders.
 if(Date.now()-noticeTime(end,days).getTime()>86400000)return;
 const claimed=await database.query("INSERT INTO subscription_notice_deliveries(idempotency_key,status) VALUES($1,'sending') ON CONFLICT DO NOTHING RETURNING idempotency_key",[job.idempotencyKey]);
 if(!claimed.rowCount){const previous=(await database.query('SELECT status FROM subscription_notice_deliveries WHERE idempotency_key=$1',[job.idempotencyKey])).rows[0];if(previous?.status==='sent')return;throw new Error('Subscription notice delivery uncertain; operator review required before resending');}
 try{
  await send(s.email,s.display_name||'Customer',end,days,job.idempotencyKey);
  await database.query("UPDATE subscription_notice_deliveries SET status='sent',sent_at=now(),updated_at=now() WHERE idempotency_key=$1",[job.idempotencyKey]);
 }catch(e:any){
  // Explicit SMTP refusals are retryable. A timeout/crash may have accepted the message;
  // do not send an automatic duplicate when delivery cannot be determined.
  if(Number.isInteger(e.responseCode)&&e.responseCode>=400)await database.query('DELETE FROM subscription_notice_deliveries WHERE idempotency_key=$1',[job.idempotencyKey]);
  else await database.query("UPDATE subscription_notice_deliveries SET status='uncertain',last_error='SMTP acceptance unknown; review before retry',updated_at=now() WHERE idempotency_key=$1",[job.idempotencyKey]);
  throw new Error('Subscription notification delivery failed; see delivery status');
 }
}
