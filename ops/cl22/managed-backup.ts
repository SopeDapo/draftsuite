/** Existing PostgreSQL + private R2 only. No new credentials or encryption keys. */
import fs from 'node:fs/promises';import {createReadStream,createWriteStream} from 'node:fs';import path from 'node:path';import {createHash,randomUUID} from 'node:crypto';import {spawn} from 'node:child_process';import {pipeline} from 'node:stream/promises';import {once} from 'node:events';import pg from 'pg';import {config} from 'dotenv';
import {S3Client,PutObjectCommand,GetObjectCommand,ListObjectsV2Command,DeleteObjectsCommand} from '@aws-sdk/client-s3';
import {expiredBackupPoints} from './backup-retention';
async function main(){
config({path:process.env.BACKUP_ENV_FILE||'/root/clientdocs-cl22-operations/backup.env',quiet:true});
const sha=async(body:any)=>{const h=createHash('sha256');for await(const b of body)h.update(b);return h.digest('hex');};
const validation=process.env.BACKUP_MODE==='validation';
const url=new URL(process.env.BACKUP_DATABASE_URL||'');
if(!['127.0.0.1','localhost'].includes(url.hostname))throw new Error('Backup database must use the existing local/tunneled endpoint');
if(validation?!/^\/clientdocs_cl21_validation_\d{8}$/.test(url.pathname):url.pathname!=='/draftsuite')throw new Error('Unapproved backup database');
if(!validation&&process.env.BACKUP_RELEASE_AUTHORIZED!=='true')throw new Error('Production backup release authorization required');
const bucket=process.env.R2_BUCKET!;const endpoint=process.env.R2_ENDPOINT||`https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`;
if(!endpoint.startsWith('https://')||!bucket||!process.env.R2_ACCESS_KEY_ID||!process.env.R2_SECRET_ACCESS_KEY)throw new Error('Existing private R2 configuration required');
const s3=new S3Client({region:process.env.R2_REGION||'auto',endpoint,forcePathStyle:true,credentials:{accessKeyId:process.env.R2_ACCESS_KEY_ID,secretAccessKey:process.env.R2_SECRET_ACCESS_KEY}});
const prefix=validation?'_backups/cl22-validation/':'_backups/clientdocs/';
const createdAt=new Date().toISOString(),point=prefix+createdAt.replaceAll(':','-')+'_'+randomUUID()+'/';
const workRoot=process.env.BACKUP_WORK_DIR||'/root/clientdocs-cl22-operations/work';
await fs.mkdir(workRoot,{recursive:true,mode:0o700});const work=await fs.mkdtemp(path.join(workRoot,'backup-'));await fs.chmod(work,0o700);
const client=new pg.Client({connectionString:url.toString(),ssl:false});
async function verifiedPut(key:string,file:string,hash:string){
 const size=(await fs.stat(file)).size;
 await s3.send(new PutObjectCommand({Bucket:bucket,Key:key,Body:createReadStream(file),ContentLength:size,Metadata:{sha256:hash},CacheControl:'private, no-store'}));
 const r=await s3.send(new GetObjectCommand({Bucket:bucket,Key:key}));if(await sha(r.Body)!==hash)throw new Error('Offsite copy hash mismatch');
 return {key,bytes:size,sha256:hash};
}
async function dump(snapshot:string,file:string){
 let child;
 if(process.env.BACKUP_USE_SSH==='true'){
  if(!validation)throw new Error('SSH dump adapter is validation-only');
  child=spawn('ssh',['-i',process.env.BACKUP_SSH_KEY_PATH!,'-o','BatchMode=yes','-o','StrictHostKeyChecking=yes','root@185.211.5.55','python3','-'],{stdio:['pipe','pipe','pipe']});
  const code=`import json,os,subprocess,sys\nx=json.load(open('/root/clientdocs-cl22-operations/isolated-role-credentials.json'))['clientdocs_backup']\ne=os.environ.copy();e.update(PGHOST='127.0.0.1',PGPORT='5432',PGDATABASE=x['database'],PGUSER=x['username'],PGPASSWORD=x['password'])\nr=subprocess.run(['pg_dump','-Fc','--no-owner','--no-privileges','--lock-wait-timeout=5s','--snapshot',${JSON.stringify(snapshot)}],env=e,stdout=sys.stdout.buffer,stderr=subprocess.DEVNULL)\nsys.exit(r.returncode)\n`;
  child.stdin.end(code);
 }else{
  child=spawn('pg_dump',['-Fc','--no-owner','--no-privileges','--lock-wait-timeout=5s','--snapshot',snapshot],{env:{...process.env,PGHOST:url.hostname,PGPORT:url.port||'5432',PGDATABASE:url.pathname.slice(1),PGUSER:decodeURIComponent(url.username),PGPASSWORD:decodeURIComponent(url.password),PGSSLMODE:'disable',PGOPTIONS:'-c statement_timeout=120000'},stdio:['ignore','pipe','pipe']});
 }
 child.stderr.resume();const closed=once(child,'close');await pipeline(child.stdout,createWriteStream(file,{mode:0o600}));const [code]=await closed;if(code!==0)throw new Error('Snapshot dump failed');
}
async function retention(){
 if(validation||process.env.BACKUP_RETENTION_APPROVED!=='true')return 0;
 const objects:any[]=[];let token:string|undefined;
 do{const r=await s3.send(new ListObjectsV2Command({Bucket:bucket,Prefix:prefix,ContinuationToken:token}));objects.push(...r.Contents||[]);token=r.NextContinuationToken;}while(token);
 const keys=objects.map(x=>String(x.Key));
 let removed=0;for(const base of expiredBackupPoints(prefix,keys)){const remove=keys.filter(k=>k.startsWith(base));for(let i=0;i<remove.length;i+=1000){const r=await s3.send(new DeleteObjectsCommand({Bucket:bucket,Delete:{Objects:remove.slice(i,i+1000).map(Key=>({Key}))}}));if(r.Errors?.length)throw new Error('Backup retention incomplete');removed+=Math.min(1000,remove.length-i);}}
 return removed;
}
try{
 await client.connect();await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');await client.query("SET LOCAL statement_timeout='120s'");
 if(validation&&(await client.query('SELECT value FROM cl21_validation_marker')).rows[0]?.value!=='synthetic-only')throw new Error('Synthetic marker missing');
 const snapshot=(await client.query('SELECT pg_export_snapshot() AS id')).rows[0].id;if(!/^[0-9a-f-]+$/i.test(snapshot))throw new Error('Invalid snapshot identifier');
 const refs:any[]=(await client.query("SELECT r.account_id,i.id AS record_id,'request' AS kind,coalesce(i.storage_provider,'local-private') AS provider,i.storage_key FROM document_request_items i JOIN document_requests r ON r.id=i.request_id WHERE i.storage_key IS NOT NULL AND i.storage_deleted_at IS NULL")).rows;
 if((await client.query("SELECT to_regclass('public.esign_sources') AS name")).rows[0].name){
  refs.push(...(await client.query("SELECT r.account_id,s.id AS record_id,'signature_source' AS kind,s.provider,s.storage_key FROM esign_sources s JOIN esign_requests r ON r.id=s.request_id")).rows);
  refs.push(...(await client.query("SELECT r.account_id,s.request_id AS record_id,'signature_completed' AS kind,s.provider,s.storage_key FROM esign_completed s JOIN esign_requests r ON r.id=s.request_id")).rows);
  refs.push(...(await client.query("SELECT r.account_id,s.request_id AS record_id,'signature_certificate' AS kind,s.certificate_provider AS provider,s.certificate_key AS storage_key FROM esign_completed s JOIN esign_requests r ON r.id=s.request_id")).rows);
 }
 const dumpFile=path.join(work,'database.dump');await dump(snapshot,dumpFile);await client.query('COMMIT');
 const database=await verifiedPut(point+'database.dump',dumpFile,await sha(createReadStream(dumpFile)));const objects=[];const uploaded=new Map<string,any>();
 for(const ref of refs){const local=path.join(work,'object.tmp');
  if(ref.provider==='r2'){
   if(!/^accounts\/[0-9a-f-]{36}\/requests\/[0-9a-f-]{36}\/[0-9a-f-]{36}$/i.test(ref.storage_key)||!ref.storage_key.startsWith('accounts/'+ref.account_id+'/'))throw new Error('File ownership/key validation failed');
   const r=await s3.send(new GetObjectCommand({Bucket:bucket,Key:ref.storage_key}));await pipeline(r.Body as any,createWriteStream(local,{mode:0o600}));
  }else if(['local','local-private'].includes(ref.provider)){
   if(!/^[0-9a-f-]{36}$/i.test(ref.storage_key))throw new Error('Invalid private file key');await fs.copyFile(path.join(process.env.PRIVATE_UPLOAD_DIR||'/www/wwwroot/clientdocs/private_uploads',ref.storage_key),local);
  }else throw new Error('Unknown stored-file provider');
  const hash=await sha(createReadStream(local));let copy=uploaded.get(hash);if(!copy){copy=await verifiedPut(point+'objects/'+hash,local,hash);uploaded.set(hash,copy);}objects.push({...ref,backup:copy});
 }
 // Manifest is the completion marker. Missing source objects fail the set; retry
 // from a fresh snapshot rather than claiming a broken DB/file pair succeeded.
 const manifest={version:1,createdAt,databaseName:url.pathname.slice(1),snapshotConsistent:true,providerManagedEncryption:true,database,objects};const manifestFile=path.join(work,'manifest.json');await fs.writeFile(manifestFile,JSON.stringify(manifest),{mode:0o600});await verifiedPut(point+'manifest.json',manifestFile,await sha(createReadStream(manifestFile)));
 const removed=await retention();const result={success:true,validation,createdAt,point,referencedFiles:objects.length,uniqueFileCopies:uploaded.size,databaseBytes:database.bytes,allHashesVerified:true,retentionObjectsRemoved:removed,sourceObjectsDeleted:false};
 await fs.writeFile(path.join(workRoot,'last-success.json'),JSON.stringify(result),{mode:0o600});console.log(JSON.stringify({...result,point:'private recovery point recorded locally'}));
}catch(e:any){await client.query('ROLLBACK').catch(()=>{});await fs.writeFile(path.join(workRoot,'last-failure.json'),JSON.stringify({failedAt:new Date().toISOString(),code:e.code||e.name||'backup_failed'}),{mode:0o600});console.error(JSON.stringify({success:false,code:e.code||e.name||'backup_failed',detailsWithheld:true}));process.exitCode=1;}
finally{await client.end().catch(()=>{});s3.destroy();const resolved=path.resolve(work),root=path.resolve(workRoot);if(path.dirname(resolved)!==root||!path.basename(resolved).startsWith('backup-'))throw new Error('Unsafe temporary cleanup path');await fs.rm(resolved,{recursive:true,force:true});}
}
main().catch(()=>{console.error(JSON.stringify({success:false,code:'backup_configuration_or_startup_failed',detailsWithheld:true}));process.exitCode=1;});
