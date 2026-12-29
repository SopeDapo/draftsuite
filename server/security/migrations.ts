import fs from 'node:fs/promises';import {createHash} from 'node:crypto';import type {Client} from 'pg';
const digest=(value:string)=>createHash('sha256').update(value).digest('hex');
export async function schemaFingerprint(c:Client){const columns=(await c.query(`SELECT table_name,column_name,data_type,is_nullable,column_default FROM information_schema.columns WHERE table_schema='public' AND table_name NOT IN('clientdocs_schema_migrations','cd_com_02a_validation_marker') ORDER BY table_name,ordinal_position`)).rows;const constraints=(await c.query(`SELECT c.relname,con.conname,pg_get_constraintdef(con.oid) AS definition FROM pg_constraint con JOIN pg_class c ON c.oid=con.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname NOT IN('clientdocs_schema_migrations','cd_com_02a_validation_marker') ORDER BY 1,2`)).rows;const indexes=(await c.query("SELECT indexname,indexdef FROM pg_indexes WHERE schemaname='public' AND tablename NOT IN('clientdocs_schema_migrations','cd_com_02a_validation_marker') ORDER BY indexname")).rows;const functions=(await c.query("SELECT p.proname,pg_get_functiondef(p.oid) AS definition FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.prokind='f' ORDER BY p.proname")).rows;return digest(JSON.stringify({columns,constraints,indexes,functions}));}
export async function migrationFiles(){return(await fs.readdir('migrations')).filter(f=>/^\d{4}_.+\.sql$/.test(f)).sort();}
export async function migrateCandidate(c:Client,mode:'fresh'|'baseline'|'upgrade',expectedFingerprint?:string){
 const database=(await c.query('SELECT current_database() AS name')).rows[0].name;
 if(!/^clientdocs_cd_com_02a_[a-z0-9_]+$/.test(database)&&process.env.CLIENTDOCS_PRODUCTION_MIGRATION_AUTHORIZED!=='true')throw Error('Production migration authorization absent');
 await c.query("SELECT pg_advisory_lock(hashtextextended('clientdocs-schema-migrations',0))");
 try{
 if(mode==='fresh'){const tables=Number((await c.query("SELECT count(*) FROM pg_tables WHERE schemaname='public'")).rows[0].count);if(tables)throw Error('Fresh initialization requires empty database');await c.query(await fs.readFile('migrations/baseline/0009_schema.sql','utf8'));}
 if(mode==='baseline'){if(!expectedFingerprint||await schemaFingerprint(c)!==expectedFingerprint)throw Error('Baseline schema fingerprint mismatch; refusing historical replay');}
 await c.query(`CREATE TABLE IF NOT EXISTS clientdocs_schema_migrations(name text PRIMARY KEY,sha256 text NOT NULL,kind text NOT NULL CHECK(kind IN('baseline','applied')),recorded_at timestamptz NOT NULL DEFAULT now())`);
 for(const file of await migrationFiles()){
  const sql=await fs.readFile('migrations/'+file,'utf8'),sum=digest(sql);const previous=(await c.query('SELECT sha256 FROM clientdocs_schema_migrations WHERE name=$1',[file])).rows[0];if(previous){if(previous.sha256!==sum)throw Error('Migration checksum drift: '+file);continue;}
  const baseline=(mode==='baseline'||mode==='fresh')&&file<'0010';
  if(!baseline&&file<'0010')throw Error('Historical schema requires explicit fingerprint baseline before upgrade');
  await c.query('BEGIN');try{if(!baseline)await c.query(sql.replace(/^\uFEFF/,'').replace(/^BEGIN;\s*$/gm,'').replace(/^COMMIT;\s*$/gm,''));await c.query('INSERT INTO clientdocs_schema_migrations(name,sha256,kind) VALUES($1,$2,$3)',[file,sum,baseline?'baseline':'applied']);await c.query('COMMIT');}catch(e){await c.query('ROLLBACK');throw e;}
 }
 return(await c.query('SELECT name,sha256,kind FROM clientdocs_schema_migrations ORDER BY name')).rows;
 }finally{await c.query("SELECT pg_advisory_unlock(hashtextextended('clientdocs-schema-migrations',0))");}
}
