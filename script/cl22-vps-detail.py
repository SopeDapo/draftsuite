import os,glob,json,subprocess,sqlite3,re,hashlib
def run(a):
 try:return subprocess.run(a,capture_output=True,text=True,timeout=50).stdout.strip()
 except subprocess.TimeoutExpired as e:return (e.stdout or b'').decode(errors='replace') if isinstance(e.stdout,bytes) else (e.stdout or '')
out={'readOnly':True,'sizes':{}}
for p in ['/www/server/pgsql','/www/wwwlogs','/www/server/panel/logs','/var/lib','/home','/opt','/root/.cache','/www/wwwroot/clientdocs/node_modules']:
 if os.path.exists(p):out['sizes'][p]=run(['du','-x','-B1','--max-depth=1',p]).splitlines()
out['largePostgresFiles']=[]
for d,dirs,files in os.walk('/www/server/pgsql'):
 for f in files:
  p=os.path.join(d,f)
  try:
   s=os.stat(p)
   if s.st_size>1024**3:out['largePostgresFiles'].append({'path':p,'bytes':s.st_size,'uid':s.st_uid,'mtime':s.st_mtime})
  except OSError:pass
out['sharedSuperuserDependents']=[]
for p in glob.glob('/www/wwwroot/*/.env')+glob.glob('/www/wwwroot/*/.env.production'):
 try:
  e=dict(l.strip().split('=',1) for l in open(p) if '=' in l and not l.lstrip().startswith('#'))
  if re.search(r'postgres(?:ql)?://postgres:',e.get('DATABASE_URL','')) or e.get('PGUSER','').strip('"\'')=='postgres':out['sharedSuperuserDependents'].append(p)
 except (OSError,ValueError):pass
out['clientdocsPanel']={}
try:
 c=sqlite3.connect('file:/www/server/panel/data/default.db?mode=ro',uri=True);c.row_factory=sqlite3.Row
 for row in c.execute("SELECT * FROM sites WHERE name LIKE '%clientdocs%'"):
  d=dict(row);out['clientdocsPanel']={k:d[k] for k in ['id','name','path','status','project_type'] if k in d}
  if 'project_config' in d:
   cfg=json.loads(d['project_config'] or '{}');out['clientdocsPanel']['configKeys']=list(cfg)
   out['clientdocsPanel']['safeConfig']={k:v for k,v in cfg.items() if k in ['project_name','project_path','project_script','nodejs_version','run_user','port','start','is_power_on','project_cmd','project_port']}
 c.close()
except Exception:out['panelInspection']='unavailable'
out['nginxFiles']=[]
for p in glob.glob('/www/server/panel/vhost/nginx/*clientdocs*'):
 text=open(p).read();out['nginxFiles'].append({'path':p,'sha256':hashlib.sha256(text.encode()).hexdigest(),'https':bool(re.search(r'listen\s+443',text)),'proxy8847':'8847' in text,'forwardedProto':'X-Forwarded-Proto' in text,'httpRedirect':bool(re.search(r'return\s+30[18]\s+https|rewrite.*https',text))})
out['restartScripts']=[p for p in glob.glob('/www/server/nodejs/vhost/scripts/*') if 'clientdocs' in os.path.basename(p)]
out['cronBackupIndicators']=[]
for p in glob.glob('/www/server/cron/*'):
 if os.path.isfile(p) and not p.endswith('.log'):
  try:
   s=open(p).read();out['cronBackupIndicators'].append({'path':p,'clientdocs':'clientdocs' in s.lower(),'postgres':'pg_dump' in s,'rclone':'rclone' in s,'restic':'restic' in s})
  except OSError:pass
print(json.dumps(out))
