/** Approved Stage C read-only production preflight and private backup configuration. */
import fs from 'node:fs/promises';import {createHash} from 'node:crypto';import {parse} from 'dotenv';import pg from 'pg';
async function main(){
 const root='/root/clientdocs-cl22-operations';const app='/www/wwwroot/clientdocs';
 const hash=createHash('sha256').update(await fs.readFile(app+'/dist/index.js')).digest('hex');if(hash!=='df375c7a41f5aa8a01aebd3659b46ed897eff8239ec0b64c9dd889bdf7ae6c01')throw Error('Live baseline drift');
 const prod=parse(await fs.readFile(app+'/.env.production'));const config=parse(await fs.readFile(root+'/backup-validation.env'));const u=new URL(prod.DATABASE_URL);if(u.pathname!=='/draftsuite')throw Error('Unexpected production database');u.hostname='127.0.0.1';u.port='5432';
 const db=new pg.Client({connectionString:u.toString(),ssl:false});await db.connect();await db.query('BEGIN READ ONLY');await db.query("SET LOCAL statement_timeout='15s'");
 const tables=(await db.query("SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename")).rows.map(x=>x.tablename);const counts:any={};for(const t of ['users','accounts','pending_payments','subscriptions','document_requests','document_request_items']){if(!tables.includes(t))throw Error('Required production table absent');counts[t]=Number((await db.query('SELECT count(*) AS n FROM public."'+t+'"')).rows[0].n);}
 const active=(await db.query("SELECT count(*) AS n FROM pg_stat_activity WHERE datname=current_database() AND pid<>pg_backend_pid() AND xact_start IS NOT NULL")).rows[0].n;
 await db.query('COMMIT');await db.end();
 if(counts.pending_payments!==0||counts.subscriptions!==0||tables.length!==16||Number(active)!==0)throw Error('Production baseline requires reconciliation before release');
 const output:any={BACKUP_DATABASE_URL:u.toString(),BACKUP_RELEASE_AUTHORIZED:'true',BACKUP_WORK_DIR:root+'/production-preflight-work'};for(const k of ['R2_ACCOUNT_ID','R2_BUCKET','R2_ENDPOINT','R2_ACCESS_KEY_ID','R2_SECRET_ACCESS_KEY','R2_REGION'])if(config[k])output[k]=config[k];
 await fs.writeFile(root+'/backup-production-preflight.env',Object.entries(output).map(([k,v])=>k+'='+JSON.stringify(v)).join('\n')+'\n',{mode:0o600});
 const evidence={passed:true,readOnly:true,bundleHash:hash,counts,publicTables:tables.length,otherActiveTransactions:Number(active),backupConfigurationPrepared:true};await fs.writeFile(root+'/production-preflight-evidence.json',JSON.stringify(evidence),{mode:0o600});console.log(JSON.stringify(evidence));
}
main().catch(()=>{console.error(JSON.stringify({passed:false,code:'production_preflight_stop',detailsWithheld:true}));process.exitCode=1;});
