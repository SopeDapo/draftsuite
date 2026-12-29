import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { once } from 'node:events';
import { safeUser } from '../../shared/safeUser';
import { newPasswordReset, resetTokenDigest, consumePasswordReset, readSessionIdentity, sessionIdentity } from './authLifecycle';
import { createRateLimit, enforceBrowserOrigin, securityHeaders } from '../middleware/security';
import { privateLogPath } from './requestPrivacy';
import { registerAuthRoutes } from '../routes/auth';
import { createAdminRoutes } from '../routes/admin';
import { registerAccountLifecycleRoutes } from '../routes/accountLifecycle';
import { deleteAccountRecords, runPrivateObjectCleanup, accountObjectKey } from '../accounts/deletion';
import { deliverOnce } from '../jobs/notificationDelivery';
import { boundedStructure } from './structuredInput';

const secret = 'SYNTHETIC-SENSITIVE-DO-NOT-SERIALIZE';
const user = {id:'user-fixture',email:'fixture@example.test',displayName:'Fixture',role:'user',avatar:null,subscriptionTier:'free',subscriptionStatus:'active',authVersion:0,
  password:secret,resetPasswordToken:secret,resetPasswordExpires:new Date(),googleId:secret,accessToken:secret,refreshToken:secret,sessionID:secret,unknownFutureSecret:secret};
function noSecrets(value: unknown) {
  const wire = JSON.stringify(value);
  assert.ok(!wire.includes(secret));
  assert.doesNotMatch(wire, /"(?:password|resetPasswordToken|resetPasswordExpires|googleId|accessToken|refreshToken|sessionID|authVersion|unknownFutureSecret)"/);
}
function databaseFixture(rows: any[]) {
  const build=()=>{const target:any={then:(yes:any,no:any)=>Promise.resolve(rows.shift() ?? []).then(yes,no)};
    const proxy:any=new Proxy(target,{get:(t,p)=>p==='then'?t.then:()=>proxy});return proxy;};
  return {select:build,insert:build,update:build} as any;
}
async function http(setup:(app:express.Express)=>void, run:(base:string)=>Promise<void>, authenticated=true) {
  const app=express();app.use(express.json());
  app.use((req,_res,next)=>{req.user={...user};req.isAuthenticated=(()=>authenticated) as any;
    req.login=((u:any,cb:any)=>{req.user=u;cb();}) as any;
    (req as any).session={save:(cb:any)=>cb(),destroy:(cb:any)=>cb()};next();});
  setup(app);const server=app.listen(0,'127.0.0.1');await once(server,'listening');
  try{await run('http://127.0.0.1:'+(server.address() as any).port);}finally{server.closeAllConnections();await new Promise<void>(r=>server.close(()=>r()));}
}
const send=(base:string,path:string,body:any={},method='POST')=>fetch(base+path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'manual'});
const subscription=((req:any,_res:any,next:any)=>{req.subscription={tier:'free',status:'active'};next();}) as any;
const auth:any={authenticate:(_strategy:string,options:any)=>typeof options==='function'?(_req:any,_res:any,_next:any)=>options(null,{...user}):(_req:any,_res:any,next:any)=>next()};

test('safe user DTO omits sensitive known and unknown fields without mutating source',()=>{noSecrets(safeUser(user));assert.equal(user.password,secret);assert.equal(safeUser(user).email,user.email);});
test('validation work is bounded before Zod sees oversized collections or nesting',()=>{
  assert.equal(boundedStructure({items:[{label:'Normal',responseType:'file'}]}),true);
  assert.equal(boundedStructure({items:Array(4097).fill(1)}),false);
  let deep:any='leaf';for(let i=0;i<34;i++)deep={child:deep};assert.equal(boundedStructure(deep),false);
  assert.equal(boundedStructure({items:[1,2,3]},3),false);
});
test('registration, login, current-user and OAuth return safe responses through actual handlers',async()=>{
  const db=databaseFixture([[],[user]]);
  await http(app=>registerAuthRoutes(app,{database:db,auth,subscription,welcome:async()=>{}}),async base=>{
    const signup=await send(base,'/api/auth/signup',{email:user.email,password:'syntheticPassword1!'});assert.equal(signup.status,200);noSecrets(await signup.json());
    const login=await send(base,'/api/auth/login',{email:user.email,password:'syntheticPassword1!'});assert.equal(login.status,200);noSecrets(await login.json());
    const current=await fetch(base+'/api/auth/user');assert.equal(current.status,200);noSecrets(await current.json());
    const oauth=await fetch(base+'/api/auth/google/callback',{redirect:'manual'});assert.equal(oauth.status,302);noSecrets(await oauth.text());assert.equal(oauth.headers.get('location'),'/dashboard');
  });
});
test('anonymous lookup has no auth diagnostics or secret JSON',async()=>{
  await http(app=>registerAuthRoutes(app,{database:databaseFixture([]),auth,subscription}),async base=>{
    const r=await fetch(base+'/api/auth/user');assert.equal(r.status,401);noSecrets(await r.json());
  },false);
});
test('profile update uses allowlisted DTO even if persistence returns extra fields',async()=>{
  await http(app=>registerAccountLifecycleRoutes(app,{database:databaseFixture([[user]]),context:async()=>({userId:user.id,accountId:'account',account:{} as any})}),async base=>{
    const r=await send(base,'/api/account/profile',{displayName:'Updated'},'PATCH');assert.equal(r.status,200);noSecrets(await r.json());
  });
});
test('admin detail, list and role update exclude all internal user fields',async()=>{
  for(const [route,method,rows] of [['/users','GET',[[user],[{total:1}]]],['/users/user-fixture','GET',[[user],[],[{count:0}],[{count:0}]]],['/users/another/role','PATCH',[[user]]]] as const){
    await http(app=>app.use('/api/admin',createAdminRoutes(databaseFixture([...rows]),((_q:any,_s:any,n:any)=>n()) as any)),async base=>{
      const r=method==='GET'?await fetch(base+'/api/admin'+route):await send(base,'/api/admin'+route,{role:'user'},method);assert.equal(r.status,200);noSecrets(await r.json());
    });
  }
});
test('password reset stores only a digest, never returns a reset URL, including development',async()=>{
  let stored:any,delivered='';const db:any=databaseFixture([[user]]);db.update=()=>({set:(v:any)=>{stored=v;return{where:async()=>[]};}});
  await http(app=>registerAuthRoutes(app,{database:db,auth,subscription,sendReset:async(_to,url)=>{delivered=url;}}),async base=>{
    const r=await send(base,'/api/auth/forgot-password',{email:user.email});assert.equal(r.status,200);const body=await r.json();assert.equal(body.resetUrl,undefined);noSecrets(body);
  });
  const raw=new URL(delivered).searchParams.get('token')!;assert.match(raw,/^[a-f0-9]{64}$/);assert.equal(stored.resetPasswordToken,resetTokenDigest(raw));assert.notEqual(raw,stored.resetPasswordToken);
});
function resetDatabase(expired=false){const reset=newPasswordReset();let token:string|null=reset.digest,version=0,invalidated=0;let snapshot:any;
  const client={query:async(sql:string,args?:any[])=>{if(sql==='BEGIN')snapshot={token,version,invalidated};if(sql==='ROLLBACK')({token,version,invalidated}=snapshot);
    if(sql.startsWith('UPDATE users')){assert.match(sql,/reset_password_expires>\(now\(\) AT TIME ZONE 'UTC'\)/);assert.match(sql,/auth_version=auth_version\+1/);if(expired||token!==args![1])return{rowCount:0,rows:[]};token=null;version++;return{rowCount:1,rows:[{id:'fixture'}]};}
    if(sql.startsWith('DELETE FROM session')){assert.match(sql,/passport/);invalidated++;}return{rows:[],rowCount:0};},release(){}};
  return{reset,database:{connect:async()=>client} as any,state:()=>({token,version,invalidated})};}
test('atomic reset consumption is single-use and revokes sessions; expiry fails closed (SQL contract)',async()=>{
  const f=resetDatabase();assert.equal(await consumePasswordReset(f.database,f.reset.token,'hash'),true);assert.equal(await consumePasswordReset(f.database,f.reset.token,'other'),false);assert.deepEqual(f.state(),{token:null,version:1,invalidated:1});
  const expired=resetDatabase(true);assert.equal(await consumePasswordReset(expired.database,expired.reset.token,'hash'),false);assert.equal(expired.state().version,0);
  assert.equal(await consumePasswordReset(f.database,'bad','hash'),false);
});
test('versioned session identity preserves legacy sessions only until first revocation',()=>{
  assert.deepEqual(readSessionIdentity('fixture'),{id:'fixture',version:0});assert.deepEqual(sessionIdentity({id:'fixture',authVersion:2}),{id:'fixture',version:2});assert.notEqual(readSessionIdentity('fixture')!.version,2);
  for(const invalid of [null,{},1,{id:'f',version:-1},{id:'f',version:'1'}])assert.equal(readSessionIdentity(invalid),null);
});
test('bounded limiter fails closed at capacity, preserves active buckets, expires and resists token rotation',()=>{
  let now=0,allowed=0;const limit=createRateLimit(1000,2,{maxKeys:2,now:()=>now});let status=200;const res:any={setHeader(){},status(n:number){status=n;return this;},json(){}};
  const call=(ip:string,token='x')=>limit({ip,socket:{},params:{token}} as any,res,()=>allowed++);
  call('one','a');call('one','b');call('one','c');assert.equal(status,429);call('two');call('three');assert.equal(allowed,3);now=1001;call('three');assert.equal(allowed,4);
});
test('origin policy allows normal browser/guest and non-cookie JSON clients; denies forgery/absent cookie provenance',()=>{
  const invoke=(headers:any,method='POST')=>{let passed=false,status=200;enforceBrowserOrigin({method,path:'/api/request-link/token/items/id',get:(n:string)=>headers[n]} as any,{status(n:number){status=n;return this;},json(){}} as any,()=>passed=true);return{passed,status};};
  assert.equal(invoke({origin:'http://localhost:8847',cookie:'synthetic'}).passed,true);
  assert.equal(invoke({'content-type':'application/json'}).passed,true);
  assert.equal(invoke({referer:'http://localhost:8847/requests',cookie:'synthetic'}).passed,true);
  for(const h of [{cookie:'synthetic'},{origin:'null'},{origin:'https://evil.test'},{origin:'http://localhost:8847/path'},{origin:'http://evil@localhost:8847'},{origin:'http://localhost:8847','sec-fetch-site':'cross-site'},{'content-type':'text/plain'}])assert.equal(invoke(h).status,403);
  assert.equal(invoke({},'GET').passed,true);
});
test('guest/reset/API privacy headers and path redaction cover bearer tokens and queries',()=>{
  for(const p of ['/request/secret','/api/request-link/secret/items/id','/signature-link/secret','/reset-password']){const h:any={};securityHeaders({path:p} as any,{setHeader:(k:string,v:string)=>h[k]=v} as any,()=>{});assert.equal(h['Cache-Control'],'private, no-store');assert.equal(h['Referrer-Policy'],'no-referrer');}
  for(const p of ['/api/request-link/secret/items/id','/api/signature-link/secret','/api/track/secret','/sign/secret?token=secret'])assert.ok(!privateLogPath(p).includes('secret'));
});
test('deletion authorization and cleanup-before-cascade ordering fail closed (transaction contract)',async()=>{
  const account='00000000-0000-4000-8000-000000000001',key='00000000-0000-4000-8000-000000000002';const calls:string[]=[];
  const fixture=(owned=true)=>({connect:async()=>({query:async(sql:string)=>{calls.push(sql);if(sql.startsWith('SELECT id FROM accounts'))return{rowCount:owned?1:0,rows:[]};if(sql.startsWith('SELECT provider'))return{rows:[{provider:'local-private',storage_key:key}]};return{rows:[],rowCount:1};},release(){}})}) as any;
  assert.equal(await deleteAccountRecords(fixture(),'owner',account),1);assert.ok(calls.findIndex(s=>s.startsWith('INSERT INTO private_object_cleanup'))<calls.findIndex(s=>s.startsWith('DELETE FROM users')));assert.equal(calls.at(-1),'COMMIT');calls.length=0;
  await assert.rejects(deleteAccountRecords(fixture(false),'other',account));assert.equal(calls.at(-1),'ROLLBACK');assert.ok(!calls.some(s=>s.startsWith('DELETE FROM users')));
  assert.equal(accountObjectKey(account,'r2',`accounts/other/requests/x/y`),false);
});
test('cleanup retries partial storage failure after account is gone; lease-fenced updates and bounded retries',async()=>{
  const jobs=[{id:'a',account_id:'a',provider:'local-private',storage_key:'00000000-0000-4000-8000-000000000001',attempts:1},{id:'b',account_id:'b',provider:'local-private',storage_key:'00000000-0000-4000-8000-000000000002',attempts:5}];const writes:any[]=[];
  const db:any={query:async(sql:string,args:any[])=>{if(sql.startsWith('WITH due'))return{rows:jobs};writes.push({sql,args});return{rows:[]};}};
  let calls=0;assert.equal(await runPrivateObjectCleanup(10,db,async()=>{if(++calls===2)throw Error(secret);}),2);
  assert.ok(writes.some(w=>w.sql.includes("status='completed'")&&w.sql.includes('lease_token=$2')));assert.ok(writes.some(w=>w.args?.[2]==='failed'));noSecrets(writes);
  assert.ok(writes.some(w=>w.sql.includes("status='completed' AND completed_at<")));
});
test('notification send ledger prevents duplicate and uncertain-acceptance resend; explicit SMTP refusal can retry',async()=>{
  const fixture=()=>{let status:string|undefined;const db:any={query:async(sql:string,args:any[])=>{if(sql.startsWith('INSERT')){if(status)return{rowCount:0};status='sending';return{rowCount:1};}if(sql.startsWith('SELECT'))return{rows:[{status}]};if(sql.startsWith('DELETE'))status=undefined;if(sql.includes("status='sent'"))status='sent';if(sql.includes("status='uncertain'"))status='uncertain';return{rows:[]};}};return{db};};
  const f=fixture();let sent=0;await deliverOnce('key',async()=>{sent++;},f.db);await deliverOnce('key',async()=>{sent++;},f.db);assert.equal(sent,1);
  const uncertain=fixture();await assert.rejects(deliverOnce('key',async()=>{throw Error(secret);},uncertain.db));await assert.rejects(deliverOnce('key',async()=>{sent++;},uncertain.db));assert.equal(sent,1);
  const refused=fixture();await assert.rejects(deliverOnce('key',async()=>{throw Object.assign(Error(),{responseCode:451});},refused.db));await deliverOnce('key',async()=>{sent++;},refused.db);assert.equal(sent,2);
});
