/** Explicitly approved Stage C only. No financial transactions or shared credential rotation. */
import fs from 'node:fs/promises';import path from 'node:path';import {createHash} from 'node:crypto';import {spawnSync} from 'node:child_process';import {parse} from 'dotenv';import pg from 'pg';
async function main(){
 const root='/root/clientdocs-cl22-operations',app='/www/wwwroot/clientdocs',stage=root+'/stage-81fe7174';
 const hashes:any={'0007_electronic_signatures.sql':'0a6ebcf3ce9ef46e63c5ba471052ebbfd4bcd1f28b816ec02b678d195384195c','0008_cl2_subscription_integrity.sql':'f1e25aca1e110b0797ab387a2de7ebb7443ad8b08f56e38fe693db7d3a8bffbb','0009_cl21_operational_integrity.sql':'0b8b2db6545181c2e1dd92d024bda3a3573445f79de9b8a969f284ede05c3e43'};
 for(const [name,hash] of Object.entries(hashes))if(createHash('sha256').update(await fs.readFile(stage+'/migrations/'+name)).digest('hex')!==hash)throw Error('Migration drift');
 for(const file of ['managed-production-restore-evidence.json','linux-runtime-evidence.json']){const x=JSON.parse(await fs.readFile(root+'/'+file,'utf8'));if(!(x.success||x.passed))throw Error('Gate absent');}
 if(createHash('sha256').update(await fs.readFile(app+'/dist/index.js')).digest('hex')!=='df375c7a41f5aa8a01aebd3659b46ed897eff8239ec0b64c9dd889bdf7ae6c01')throw Error('Live drift');
 const previous=root+'/previous-'+Date.now();await fs.mkdir(previous,{mode:0o700});const prod=parse(await fs.readFile(app+'/.env.production'));const roles=JSON.parse(await fs.readFile(root+'/isolated-role-credentials.json','utf8'));const inputs=parse(await fs.readFile(root+'/release-input.env'));const u=new URL(prod.DATABASE_URL);u.hostname='127.0.0.1';u.port='5432';if(u.pathname!=='/draftsuite')throw Error('Wrong production DB');
 const log=await fs.open(root+'/production-release.log','a',0o600);
 function run(cmd:string,args:string[],env:any=process.env){const r=spawnSync(cmd,args,{env,stdio:['ignore',log.fd,log.fd],timeout:180000});if(r.status!==0)throw Error('Release command failed; protected log retained');}
 const python='/www/server/panel/pyenv/bin/python';await fs.access(python);const control=(action:string)=>run(python,[root+'/aapanel-clientdocs-control.py','--execute',action]);
 for(const name of ['.env','.env.production','package.json','package-lock.json'])try{await fs.copyFile(app+'/'+name,previous+'/'+name);await fs.chmod(previous+'/'+name,0o600);}catch(e:any){if(e.code!=='ENOENT')throw e;}
 await fs.copyFile('/www/server/panel/data/default.db',previous+'/panel-default.db');await fs.chmod(previous+'/panel-default.db',0o600);
 const db=new pg.Client({connectionString:u.toString(),ssl:false});await db.connect();const financial=await db.query('SELECT (SELECT count(*) FROM pending_payments)::int AS payments,(SELECT count(*) FROM subscriptions)::int AS subscriptions');if(financial.rows[0].payments||financial.rows[0].subscriptions)throw Error('New financial evidence requires reconciliation');
 control('stop');let swapped=false;let started=false;
 try{
 const pgenv={...process.env,PGHOST:'127.0.0.1',PGPORT:'5432',PGDATABASE:'draftsuite',PGUSER:decodeURIComponent(u.username),PGPASSWORD:decodeURIComponent(u.password),PGSSLMODE:'disable',PGOPTIONS:'-c lock_timeout=5000 -c statement_timeout=60000'};
 for(const name of Object.keys(hashes))run('psql',['-X','-v','ON_ERROR_STOP=1','-f',stage+'/migrations/'+name],pgenv);
 run('psql',['-X','-v','ON_ERROR_STOP=1','-f',root+'/transfer-ownership.sql'],pgenv);run('psql',['-X','-v','ON_ERROR_STOP=1','-f',root+'/runtime-role-grants.sql'],pgenv);
 await db.query('GRANT CONNECT ON DATABASE draftsuite TO clientdocs_runtime,clientdocs_backup,clientdocs_migrator');
 const names=['esign_requests','subscription_payment_claims','account_storage_objects','subscription_notice_deliveries'];for(const name of names)if(!(await db.query('SELECT to_regclass($1) AS name',['public.'+name])).rows[0].name)throw Error('Schema verification failed');
 const r=roles.clientdocs_runtime;const runtime=new URL(u);runtime.username=r.username;runtime.password=r.password;
 const env:any={...prod,...inputs,NODE_ENV:'production',DATABASE_URL:runtime.toString(),DATABASE_SSL_MODE:'disable',PGHOST:'127.0.0.1',PGPORT:'5432',PGDATABASE:'draftsuite',PGUSER:r.username,PGPASSWORD:r.password,HOST:'127.0.0.1',PORT:'8847',FILE_STORAGE_PROVIDER:'r2',USDT_MIN_CONFIRMATIONS:'15',SUBSCRIPTION_PUBLIC_CHECKOUT_ENABLED:'false',SUBSCRIPTION_PAYMENT_PILOT_USER_IDS:''};
 delete env.NODE_TEST_CONTEXT;delete env.CL21_CAPTURE_EMAILS;
 const encode=(o:any)=>Object.entries(o).map(([k,v])=>k+'='+JSON.stringify(v)).join('\n')+'\n';
 for(const name of ['dist','node_modules']){await fs.rename(app+'/'+name,previous+'/'+name);await fs.rename(stage+'/'+name,app+'/'+name);}swapped=true;
 for(const name of ['package.json','package-lock.json'])await fs.copyFile(stage+'/'+name,app+'/'+name);
 await fs.mkdir(app+'/migrations',{recursive:true});for(const name of Object.keys(hashes))await fs.copyFile(stage+'/migrations/'+name,app+'/migrations/'+name);
 await fs.writeFile(app+'/.env.production',encode(env),{mode:0o600});await fs.chmod(app+'/.env.production',0o600);run('chown',['www:www',app+'/.env.production']);
 // Preserve the development file's distinct settings while removing shared DB privileges there too.
 const dev=parse(await fs.readFile(previous+'/.env'));await fs.writeFile(app+'/.env',encode({...dev,...inputs,DATABASE_URL:runtime.toString(),DATABASE_SSL_MODE:'disable',PGHOST:'127.0.0.1',PGPORT:'5432',PGDATABASE:'draftsuite',PGUSER:r.username,PGPASSWORD:r.password,SUBSCRIPTION_PUBLIC_CHECKOUT_ENABLED:'false',SUBSCRIPTION_PAYMENT_PILOT_USER_IDS:''}),{mode:0o600});await fs.chmod(app+'/.env',0o600);run('chown',['www:www',app+'/.env']);
 control('start');started=true;
 const health=async()=>{for(let i=0;i<30;i++){try{if((await fetch('http://127.0.0.1:8847/api/auth/user',{signal:AbortSignal.timeout(2000)})).status===401)return;}catch{}await new Promise(r=>setTimeout(r,1000));}throw Error('Post-deploy health failed');};await health();control('enable-boot');control('restart');await health();
 const evidence={deployedAt:new Date().toISOString(),operator:'Codex via owner-authorized SSH',ownerAuthorization:'Approve Stage C with stop conditions',archiveSha256:'81fe7174383d485f79a37e5392dc6276138c9cb8aea76b3567bd6921c49ffd8b',migrations:hashes,runtimeRole:'clientdocs_runtime',checkoutEnabled:false,pilotIds:0,authHealth:401,restartVerified:true,previousPath:previous,livePaymentsExecuted:false};await fs.writeFile(root+'/release-evidence.json',JSON.stringify(evidence),{mode:0o600});console.log(JSON.stringify(evidence));
 }catch(error){
 // Additive schema remains; never destroy replay/audit evidence in recovery.
 if(swapped){if(started)control('stop');for(const name of ['dist','node_modules']){await fs.rename(app+'/'+name,root+'/failed-'+Date.now()+'-'+name);await fs.rename(previous+'/'+name,app+'/'+name);}for(const name of ['.env','.env.production','package.json'])await fs.copyFile(previous+'/'+name,app+'/'+name);control('start');}
 else control('start');throw error;
 }finally{await db.end();await log.close();}
}
main().catch(()=>{console.error(JSON.stringify({success:false,code:'production_release_stop',detailsWithheld:true}));process.exit(1);});
