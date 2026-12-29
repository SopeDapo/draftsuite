import '../server/config/loadEnv';
const tunnelPort=Number(process.env.CL2_DATABASE_TUNNEL_PORT);
if(!Number.isSafeInteger(tunnelPort)||tunnelPort<1||tunnelPort>65535)throw new Error('Set CL2_DATABASE_TUNNEL_PORT to the established SSH loopback forwarding port; direct database access is disabled.');
const databaseUrl=new URL(process.env.DATABASE_URL!);
databaseUrl.hostname='127.0.0.1';databaseUrl.port=String(tunnelPort);
process.env.DATABASE_URL=databaseUrl.toString();
const { pool }=await import('../server/db');
let c;
try {
 c=await pool.connect();
 await c.query('BEGIN READ ONLY');
 const result:any={};
 result.duplicateReferences=(await c.query('SELECT count(*)::int AS count FROM (SELECT lower(transaction_hash) FROM pending_payments GROUP BY lower(transaction_hash) HAVING count(*)>1) d')).rows[0].count;
 result.duplicateSubscriptions=(await c.query('SELECT count(*)::int AS count FROM (SELECT user_id FROM subscriptions GROUP BY user_id HAVING count(*)>1) d')).rows[0].count;
 result.expiredCachedPro=(await c.query("SELECT count(*)::int AS count FROM users u WHERE u.subscription_tier='pro' AND NOT EXISTS(SELECT 1 FROM subscriptions s WHERE s.user_id=u.id AND s.status IN ('active','cancelled') AND s.current_period_end>now())")).rows[0].count;
 result.paymentColumns=(await c.query("SELECT column_name FROM information_schema.columns WHERE table_name='pending_payments' AND column_name IN ('method','recipient','expires_at','verification','history')")).rows.map(r=>r.column_name);
 console.log(JSON.stringify(result));
 await c.query('ROLLBACK');
} catch(e:any){if(c)await c.query('ROLLBACK');console.error(JSON.stringify({error:'Read-only preflight failed',code:e.code}));process.exitCode=1;} finally {c?.release();await pool.end();}
