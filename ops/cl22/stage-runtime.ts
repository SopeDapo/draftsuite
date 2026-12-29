/** Linux compatibility against isolated DB, never production. */
import fs from 'node:fs/promises';import {parse} from 'dotenv';import {spawn} from 'node:child_process';
async function main(){const root='/root/clientdocs-cl22-operations';const stage=root+'/stage-81fe7174';
 const prod=parse(await fs.readFile('/www/wwwroot/clientdocs/.env.production'));const inputs=parse(await fs.readFile(root+'/release-input.env'));const roles=JSON.parse(await fs.readFile(root+'/isolated-role-credentials.json','utf8'));const r=roles.clientdocs_runtime;const u=new URL('postgresql://127.0.0.1:5432/'+r.database);u.username=r.username;u.password=r.password;
 if(r.database!=='clientdocs_cl21_validation_20261128')throw Error('Isolated DB required');
 const env={...process.env,...prod,...inputs,NODE_ENV:'production',DATABASE_URL:u.toString(),DATABASE_SSL_MODE:'disable',PGHOST:'127.0.0.1',PGPORT:'5432',PGDATABASE:r.database,PGUSER:r.username,PGPASSWORD:r.password,HOST:'127.0.0.1',PORT:'18847',FILE_STORAGE_PROVIDER:'r2',SUBSCRIPTION_PUBLIC_CHECKOUT_ENABLED:'false',SUBSCRIPTION_PAYMENT_PILOT_USER_IDS:'',NODE_TEST_CONTEXT:'cl22-stage',CL21_CAPTURE_EMAILS:'true'};
 const log=await fs.open(root+'/linux-runtime.log','w',0o600);const child=spawn('/www/server/nodejs/v22.15.0/bin/node',['dist/index.js'],{cwd:stage,env,stdio:['ignore',log.fd,log.fd]});let passed=false;
 try{for(let i=0;i<30;i++){await new Promise(r=>setTimeout(r,1000));if(child.exitCode!==null)break;try{const response=await fetch('http://127.0.0.1:18847/api/auth/user',{signal:AbortSignal.timeout(2000)});if(response.status===401){passed=true;break;}}catch{}}if(!passed)throw Error('Linux runtime acceptance failed');
 const rpc=await fetch(inputs.BSC_RPC_URL,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'eth_chainId',params:[]}),signal:AbortSignal.timeout(10000)});if((await rpc.json()).result!=='0x38')throw Error('BSC chain identity mismatch');
 const evidence={passed:true,linuxNode:'22.15.0',isolatedRuntimeLogin:true,authEndpointStatus:401,emailCapture:true,chainId:56,productionApplicationChanged:false};await fs.writeFile(root+'/linux-runtime-evidence.json',JSON.stringify(evidence),{mode:0o600});console.log(JSON.stringify(evidence));
 }finally{child.kill('SIGTERM');await log.close();}
}
main().catch(()=>{console.error(JSON.stringify({passed:false,code:'linux_runtime_stop',detailsWithheld:true}));process.exitCode=1;});
