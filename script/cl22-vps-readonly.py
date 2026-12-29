"""Read-only capacity/runtime inventory. Never emit environment values or command lines."""
import os,json,subprocess,hashlib,glob,re,shutil
def run(args):
 try:p=subprocess.run(args,capture_output=True,text=True,timeout=35)
 except subprocess.TimeoutExpired as e:return (e.stdout or b'').decode(errors='replace') if isinstance(e.stdout,bytes) else (e.stdout or 'timed out')
 return p.stdout.strip() if p.returncode==0 else 'unavailable'
def sizes(path):
 if not os.path.exists(path):return []
 out=run(['du','-x','-B1','--max-depth=1',path]);rows=[]
 for l in out.splitlines():
  a=l.split('\t',1)
  if len(a)==2 and a[0].isdigit():rows.append({'bytes':int(a[0]),'path':a[1]})
 return sorted(rows,key=lambda x:x['bytes'],reverse=True)[:12]
root='/www/wwwroot/clientdocs';out={'readOnly':True}
out['disk']=run(['df','-B1','/']);out['memory']=run(['free','-b']);out['load']=run(['uptime']);out['cpus']=os.cpu_count()
out['sizes']={p:sizes(p) for p in ['/www/wwwroot','/www/backup','/www/server','/var/log','/var/lib/postgresql','/tmp','/root']}
out['processes']=[]
for d in glob.glob('/proc/[0-9]*'):
 try:
  cwd=os.readlink(d+'/cwd')
  if cwd==root:
   comm=open(d+'/comm').read().strip();env=dict(x.split('=',1) for x in open(d+'/environ').read().split('\0') if '=' in x)
   wanted=['NODE_ENV','PORT','DATABASE_URL','R2_ACCOUNT_ID','R2_BUCKET','R2_ACCESS_KEY_ID','R2_SECRET_ACCESS_KEY','FILE_STORAGE_PROVIDER','REQUEST_TOKEN_ENCRYPTION_KEY','BSC_RPC_URL','PAYPAL_MANUAL_EMAIL','CRYPTO_WALLET_USDT_BEP20','SESSION_SECRET','COOKIE_DOMAIN','FRONTEND_URL','SMTP_HOST','SMTP_USER','SMTP_PASSWORD','SUBSCRIPTION_PUBLIC_CHECKOUT_ENABLED','SUBSCRIPTION_PAYMENT_PILOT_USER_IDS']
   out['processes'].append({'pid':int(d.split('/')[-1]),'comm':comm,'envPresent':{k:bool(env.get(k)) for k in wanted},'publicCheckoutDisabled':env.get('SUBSCRIPTION_PUBLIC_CHECKOUT_ENABLED')=='false'})
 except (OSError,ValueError):pass
out['runtimeFiles']={}
for f in ['.env','.env.production','dist/index.js','package-lock.json','server/routes/revenue.ts','server/documentRequests/r2FileStorage.ts']:
 p=root+'/'+f
 if os.path.isfile(p):
  value={'exists':True,'mode':oct(os.stat(p).st_mode&0o777),'ownerUid':os.stat(p).st_uid,'bytes':os.path.getsize(p)}
  if not f.startswith('.env'):value['sha256']=hashlib.sha256(open(p,'rb').read()).hexdigest()
  else:value['keys']=[l.split('=',1)[0].strip() for l in open(p) if '=' in l and not l.lstrip().startswith('#')]
  out['runtimeFiles'][f]=value
 else:out['runtimeFiles'][f]={'exists':False}
out['migrations']=[{'file':os.path.basename(f),'sha256':hashlib.sha256(open(f,'rb').read()).hexdigest()} for f in glob.glob(root+'/migrations/*.sql')]
out['listeners']=run(['ss','-lntp']).splitlines()
out['schedulerFiles']=[{'path':f,'bytes':os.path.getsize(f)} for f in glob.glob('/www/server/cron/*') if os.path.isfile(f) and not f.endswith('.log')]
out['rootCronPresent']=bool(run(['crontab','-l']) not in ['','unavailable'])
out['dockerDisk']=run(['docker','system','df']) if shutil.which('docker') else 'docker not installed'
out['backupFiles']=[{'path':f,'bytes':os.path.getsize(f)} for f in glob.glob('/root/clientdocs-cl21-recovery/*') if os.path.isfile(f)]
out['systemServices']=run(['systemctl','is-active','nginx','postgresql','cron'])
out['appDirectoryOwner']=run(['stat','-c','%U:%G %a',root])
print(json.dumps(out))
