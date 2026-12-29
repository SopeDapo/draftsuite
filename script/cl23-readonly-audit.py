"""CL2.3 read-only operational audit; never prints secrets, SQL log text or row contents."""
import os,json,subprocess,datetime,hashlib,glob,re,urllib.parse
root='/root/clientdocs-cl22-operations';app='/www/wwwroot/clientdocs'
def run(args,env=None,timeout=20):
 p=subprocess.run(args,env=env,capture_output=True,text=True,timeout=timeout)
 return p.returncode,p.stdout
def parse(p):
 out={}
 for l in open(p):
  if '=' in l and not l.lstrip().startswith('#'):
   k,v=l.strip().split('=',1)
   try:out[k]=json.loads(v)
   except ValueError:out[k]=v.strip('"\'')
 return out
e=parse(app+'/.env.production');u=urllib.parse.urlparse(e['DATABASE_URL']);env=os.environ.copy();env.update(PGHOST='127.0.0.1',PGPORT='5432',PGDATABASE='draftsuite',PGUSER=urllib.parse.unquote(u.username),PGPASSWORD=urllib.parse.unquote(u.password),PGOPTIONS='-c default_transaction_read_only=on -c statement_timeout=10000')
def sql(q,custom=env):
 code,out=run(['psql','-X','-At','-v','ON_ERROR_STOP=1','-c',q],custom)
 return json.loads(out) if code==0 and out.strip() else {'unavailable':True}
out={'checkedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'readOnly':True}
out['runtime']=sql("SELECT row_to_json(x) FROM (SELECT current_user AS role,rolsuper,rolcreatedb,rolcreaterole,rolbypassrls FROM pg_roles WHERE rolname=current_user)x")
out['databaseConnect']=sql("SELECT json_agg(x) FROM (SELECT datname,has_database_privilege(current_user,oid,'CONNECT') AS can_connect FROM pg_database WHERE datallowconn ORDER BY datname)x")
out['settings']=sql("SELECT json_object_agg(name,setting) FROM pg_settings WHERE name IN('log_line_prefix','log_connections','log_disconnections','log_statement','log_min_duration_statement','log_duration','logging_collector','log_rotation_age','log_rotation_size','log_truncate_on_rotation','log_min_error_statement','log_min_messages','listen_addresses','ssl','archive_mode')")
out['environment']={f:{'mode':oct(os.stat(app+'/'+f).st_mode&0o777),'uid':os.stat(app+'/'+f).st_uid} for f in ['.env','.env.production']}
out['sharedRuntimeUid']=sum(1 for p in glob.glob('/proc/[0-9]*/status') if os.path.exists(p) and re.search(r'^Uid:\s+'+str(os.stat(app+'/.env.production').st_uid)+r'\b',open(p).read(),re.M))
out['backup']={}
for name in ['last-success.json','last-failure.json']:
 p=root+'/managed-work/'+name
 if os.path.exists(p):
  x=json.load(open(p));x.pop('point',None);out['backup'][name]=x
 else:out['backup'][name]={'present':False}
p=root+'/backup-cron.log';out['backup']['cronLogExists']=os.path.exists(p)
if os.path.exists(p):
 lines=open(p).read().splitlines();entries=[]
 for line in lines[-30:]:
  try:
   x=json.loads(line);x.pop('point',None);entries.append(x)
  except ValueError:pass
 out['backup']['cronResults']=entries;out['backup']['cronLogMtime']=datetime.datetime.fromtimestamp(os.stat(p).st_mtime,datetime.timezone.utc).isoformat()
out['backup']['cronInstalled']='clientdocs-cl22-managed-backup' in run(['crontab','-l'])[1]
out['backup']['utcGuardInstalled']='CL22_UTC_SCHEDULE_GUARD' in open(root+'/run-managed-backup.sh').read()
out['backup']['backupConfigMode']=oct(os.stat(root+'/backup.env').st_mode&0o777)
out['backup']['nextScheduledUTC']='2026-12-02T02:30:00Z'
logs=glob.glob('/www/server/pgsql/logs/*')+glob.glob('/www/server/pgsql/data/log/*')+glob.glob('/www/server/pgsql/data/pg_log/*')
files=[]
for p in logs:
 try:
  s=os.stat(p)
  if os.path.isfile(p):files.append({'path':p,'bytes':s.st_size,'mtime':s.st_mtime})
 except OSError:pass
files.sort(key=lambda x:x['mtime'],reverse=True);out['postgresLogs']={'latest':files[:5],'measuredDailyGrowth':None,'note':'A repeated timed measurement is required; dated file size is not a growth rate.'}
if files:
 p=files[0]['path']
 if not p.endswith('.gz'):
  with open(p,'rb') as f:f.seek(max(0,os.path.getsize(p)-2*1024*1024));sample=f.read().decode(errors='replace')
  out['postgresLogs']['boundedSampleCategories']={k:len(re.findall(k,sample,re.I)) for k in ['ERROR:','FATAL:','duration:','statement:','password authentication failed','does not exist','permission denied','checkpoint']}
out['firewall']={'ufwStatus':run(['sh','-c','command -v ufw >/dev/null && ufw status | head -18'])[1].strip(),'ipv4RuleCount':len(run(['iptables','-S'])[1].splitlines())}
out['disk']=run(['df','-B1','/'])[1].strip()
print(json.dumps(out))
