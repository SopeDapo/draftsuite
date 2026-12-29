import { createCipheriv, createDecipheriv, randomBytes, createHash } from 'node:crypto';
import * as OTPAuth from 'otpauth';
import { pool } from '../db';
import type { Pool, PoolClient } from 'pg';
export const recoveryHash=(code:string)=>createHash('sha256').update(code.trim().toLowerCase()).digest('hex');
export function mfaKey(env:NodeJS.ProcessEnv=process.env){const value=env.MFA_ENCRYPTION_KEY||'';const key=Buffer.from(value,'base64');if(key.length!==32||key.toString('base64')!==value)throw new Error('MFA_ENCRYPTION_KEY must be a distinct base64 32-byte key');return key;}
export function encryptMfa(secret:string,userId:string){const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',mfaKey(),iv);c.setAAD(Buffer.from(userId));const value=Buffer.concat([c.update(secret,'utf8'),c.final()]);return 'v1.'+Buffer.concat([iv,c.getAuthTag(),value]).toString('base64');}
export function decryptMfa(value:string,userId:string){if(!value.startsWith('v1.'))throw Error('Unknown MFA key version');const bytes=Buffer.from(value.slice(3),'base64'),c=createDecipheriv('aes-256-gcm',mfaKey(),bytes.subarray(0,12));c.setAAD(Buffer.from(userId));c.setAuthTag(bytes.subarray(12,28));return Buffer.concat([c.update(bytes.subarray(28)),c.final()]).toString('utf8');}
export function totp(secret:string,label='ClientDocs'){return new OTPAuth.TOTP({issuer:'ClientDocs',label,algorithm:'SHA1',digits:6,period:30,secret:OTPAuth.Secret.fromBase32(secret)});}
export const adminRole=(role:string)=>['admin','superadmin','superadministrator'].includes(role);
export async function mfaStatus(userId:string,database:Pool=pool){const r=(await database.query('SELECT enabled FROM user_mfa WHERE user_id=$1',[userId])).rows[0];return Boolean(r?.enabled);}
export async function enrollment(userId:string,email:string,database:Pool=pool){const secret=new OTPAuth.Secret({size:20}).base32;await database.query(`INSERT INTO user_mfa(user_id,pending_encrypted,pending_expires) VALUES($1,$2,now()+interval '10 minutes') ON CONFLICT(user_id) DO UPDATE SET pending_encrypted=EXCLUDED.pending_encrypted,pending_expires=EXCLUDED.pending_expires WHERE user_mfa.enabled=false`,[userId,encryptMfa(secret,userId)]);return{secret,uri:totp(secret,email).toString()};}
async function audit(c:PoolClient,userId:string,name:string){await c.query('INSERT INTO security_events(user_id,event_name) VALUES($1,$2)',[userId,name]);}
export async function invalidateSecuritySessions(c:PoolClient,userId:string){await c.query('UPDATE users SET auth_version=auth_version+1 WHERE id=$1',[userId]);await c.query(`DELETE FROM session WHERE sess->'passport'->>'user'=$1 OR sess->'passport'->'user'->>'id'=$1`,[userId]);}
/** Lock the factor row so both TOTP counters and recovery codes can be consumed once only. */
export async function useMfa(userId:string,code:string,mode:'challenge'|'enroll'|'disable'|'rotate'='challenge',database:Pool=pool,now=Date.now()){
 const c=await database.connect();try{await c.query('BEGIN');const row=(await c.query('SELECT * FROM user_mfa WHERE user_id=$1 FOR UPDATE',[userId])).rows[0];
 if(!row||(row.blocked_until&&new Date(row.blocked_until).getTime()>now)){await c.query('ROLLBACK');return null;}
 const enrolling=mode==='enroll';if(enrolling?(row.enabled||!row.pending_encrypted||new Date(row.pending_expires).getTime()<=now):!row.enabled){await c.query('ROLLBACK');return null;}
 let hashes:string[]=row.recovery_hashes||[],counter=-1;const match=hashes.indexOf(recoveryHash(code));let valid=false;
 if(!enrolling&&match>=0){hashes=hashes.filter((_,i)=>i!==match);valid=true;}else if(/^\d{6}$/.test(code)){const secret=decryptMfa(enrolling?row.pending_encrypted:row.secret_encrypted,userId),otp=totp(secret);const delta=otp.validate({token:code,timestamp:now,window:1});if(delta!==null){counter=Math.floor(now/30000)+delta;valid=counter>Number(row.last_counter);}}
 if(!valid){await c.query(`UPDATE user_mfa SET failed_attempts=failed_attempts+1,blocked_until=CASE WHEN failed_attempts>=4 THEN now()+interval '15 minutes' ELSE blocked_until END WHERE user_id=$1`,[userId]);await audit(c,userId,'mfa.verification_failed');await c.query('COMMIT');return null;}
 let recoveryCodes:string[]=[];if(enrolling||mode==='rotate'){recoveryCodes=Array.from({length:10},()=>randomBytes(16).toString('hex'));hashes=recoveryCodes.map(recoveryHash);}
 await c.query(`UPDATE user_mfa SET enabled=$2,secret_encrypted=CASE WHEN $3 THEN pending_encrypted ELSE secret_encrypted END,pending_encrypted=NULL,pending_expires=NULL,last_counter=greatest(last_counter,$4),recovery_hashes=$5,failed_attempts=0,blocked_until=NULL,updated_at=now() WHERE user_id=$1`,[userId,mode!=='disable',enrolling,counter,JSON.stringify(mode==='disable'?[]:hashes)]);
 if(mode==='disable')await c.query('UPDATE user_mfa SET secret_encrypted=NULL,last_counter=-1 WHERE user_id=$1',[userId]);
 if(mode!=='challenge')await invalidateSecuritySessions(c,userId);
 await audit(c,userId,'mfa.'+mode);await c.query('COMMIT');return{recoveryCodes};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
