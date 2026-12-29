import '../server/config/loadEnv';
import pg from 'pg';import fs from 'node:fs/promises';
const url=new URL(process.env.DATABASE_URL!);url.hostname='127.0.0.1';url.port='15432';
const c=new pg.Client({connectionString:url.toString()});await c.connect();
try{
 await c.query('BEGIN READ ONLY');const out:any={readOnly:true,tunneled:true};
 out.role=(await c.query('SELECT current_user AS name,rolsuper,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls FROM pg_roles WHERE rolname=current_user')).rows[0];
 out.roles=(await c.query("SELECT rolname,rolsuper,rolcreatedb,rolcreaterole,rolcanlogin FROM pg_roles WHERE rolname NOT LIKE 'pg_%' ORDER BY rolname")).rows;
 out.databases=(await c.query("SELECT datname,pg_database_size(oid)::text AS bytes,pg_get_userbyid(datdba) AS owner FROM pg_database WHERE NOT datistemplate ORDER BY pg_database_size(oid) DESC")).rows;
 out.objects=(await c.query("SELECT c.relname,c.relkind,pg_get_userbyid(c.relowner) AS owner,c.relrowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN('r','S') ORDER BY 1")).rows;
 out.functions=(await c.query("SELECT p.proname,p.prosecdef AS security_definer,pg_get_userbyid(p.proowner) AS owner FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public'")).rows;
 out.schema=(await c.query("SELECT table_name,array_agg(column_name ORDER BY ordinal_position) AS columns FROM information_schema.columns WHERE table_schema='public' GROUP BY table_name ORDER BY table_name")).rows;
 out.constraints=(await c.query("SELECT conname,contype FROM pg_constraint WHERE connamespace='public'::regnamespace ORDER BY conname")).rows;
 out.triggers=(await c.query("SELECT tgname FROM pg_trigger WHERE NOT tgisinternal ORDER BY tgname")).rows;
 out.activeTransactions=(await c.query("SELECT datname,state,wait_event_type,count(*)::int AS sessions,max(extract(epoch FROM now()-xact_start))::int AS oldest_transaction_seconds FROM pg_stat_activity WHERE pid<>pg_backend_pid() GROUP BY datname,state,wait_event_type")).rows;
 out.financial=(await c.query("SELECT (SELECT count(*)::int FROM pending_payments) AS payments,(SELECT count(*)::int FROM subscriptions) AS subscriptions,(SELECT count(*)::int FROM document_request_items WHERE storage_key IS NOT NULL AND storage_deleted_at IS NULL) AS files")).rows[0];
 out.settings=(await c.query("SELECT name,setting FROM pg_settings WHERE name IN('ssl','wal_level','archive_mode','max_connections','password_encryption','log_rotation_age','log_rotation_size','logging_collector')")).rows;
 await c.query('ROLLBACK');await fs.writeFile('.logs/cl22-database-readonly.json',JSON.stringify(out,null,2));
 console.log(JSON.stringify({readOnly:true,rolePrivileges:out.role,databases:out.databases,financial:out.financial,publicTables:out.schema.length,activeTransactions:out.activeTransactions}));
}finally{await c.end();}
