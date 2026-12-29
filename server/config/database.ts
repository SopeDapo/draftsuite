import pg from 'pg';
// UTC-naive historical instant columns are decoded as UTC independently of host timezone.
export const utcPgTypes={getTypeParser:(oid:number,format?:'text'|'binary')=>oid===1114&&format!=='binary'?((value:string)=>new Date(value.replace(' ','T')+'Z')):pg.types.getTypeParser(oid,format as any)};
/** Explicit transport policy: plaintext is allowed only over a local endpoint. */
export function databaseSsl(env:NodeJS.ProcessEnv=process.env):false|{rejectUnauthorized:true}{
 const mode=env.DATABASE_SSL_MODE;
 if(mode==='disable'){
  const host=new URL(env.DATABASE_URL||'').hostname;
  if(!['localhost','127.0.0.1','[::1]'].includes(host))throw new Error('Plaintext database transport requires a loopback endpoint');
  return false;
 }
 if(mode&&mode!=='verify-full')throw new Error('DATABASE_SSL_MODE must be disable or verify-full');
 return mode==='verify-full'||env.NODE_ENV==='production'?{rejectUnauthorized:true}:false;
}
