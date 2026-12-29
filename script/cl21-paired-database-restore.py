import os,json,subprocess,urllib.parse,datetime,hashlib
root='/www/wwwroot/clientdocs';e={}
for line in open(root+'/.env.production'):
 if '=' in line and not line.lstrip().startswith('#'):
  k,v=line.strip().split('=',1);e[k]=v.strip().strip('\"').strip("'")
u=urllib.parse.urlparse(e['DATABASE_URL']);env=os.environ.copy();env.update({'PGHOST':'127.0.0.1','PGPORT':'5432','PGDATABASE':u.path.lstrip('/'),'PGUSER':urllib.parse.unquote(u.username or ''),'PGPASSWORD':urllib.parse.unquote(u.password or '')})
folder='/root/clientdocs-cl21-recovery';os.makedirs(folder,mode=0o700,exist_ok=True);os.chmod(folder,0o700)
stamp=datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%d_%H%M%S');backup=folder+'/database_'+stamp+'.dump';restore='clientdocs_cl21_restore_'+stamp
env['PGDATABASE']='clientdocs_cl21_validation_20261128'
restore='clientdocs_cl21_paired_restore_'+stamp
start=datetime.datetime.now(datetime.timezone.utc)
def run(args,custom=None):
 r=subprocess.run(args,env=custom or env,capture_output=True,text=True)
 if r.returncode:raise RuntimeError('Database backup/restore command failed; details withheld')
 return r.stdout
run(['pg_dump','--format=custom','--file='+backup]);os.chmod(backup,0o600)
run(['createdb','--template=template0',restore]);rest=env.copy();rest['PGDATABASE']=restore
run(['pg_restore','--exit-on-error','--no-owner','--no-privileges','--dbname='+restore,backup],rest)
tables=run(['psql','-At','-c',"SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename"]).strip().splitlines();matching=True;counts={}
for table in tables:
 if not table.replace('_','').isalnum():raise RuntimeError('Unexpected table name')
 sql='SELECT count(*) FROM public."'+table+'"';a=run(['psql','-At','-c',sql]).strip();b=run(['psql','-At','-c',sql],rest).strip();matching=matching and a==b;counts[table]=int(b)
run(['psql','-c',"COMMENT ON DATABASE "+restore+" IS 'CL2.1 isolated production snapshot restore; never deploy or send mail from this database'"],rest)
out={'syntheticDatabaseOnly':True,'backupCreated':True,'backupBytes':os.path.getsize(backup),'sha256':hashlib.sha256(open(backup,'rb').read()).hexdigest(),'restoreDatabase':restore,'tableCountsMatch':matching,'tablesValidated':len(tables),'elapsedSeconds':round((datetime.datetime.now(datetime.timezone.utc)-start).total_seconds(),1),'retention':'manual snapshot only; automated retention not established','customerRecordsPrinted':False}
open(folder+'/manifest_'+stamp+'.json','w').write(json.dumps(out));os.chmod(folder+'/manifest_'+stamp+'.json',0o600);print(json.dumps(out))
