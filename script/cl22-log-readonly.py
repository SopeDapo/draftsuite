import os,glob,json,datetime,subprocess
folder='/www/server/pgsql/logs';opened=set()
for fd in glob.glob('/proc/[0-9]*/fd/*'):
 try:
  p=os.readlink(fd)
  if p.startswith(folder+'/'):opened.add(p)
 except OSError:pass
cutoff=datetime.datetime(2026,10,29,tzinfo=datetime.timezone.utc).timestamp();rows=[]
for p in glob.glob(folder+'/*.log'):
 s=os.stat(p)
 if s.st_mtime<cutoff and p not in opened and os.path.isfile(p):rows.append({'path':p,'bytes':s.st_size,'uid':s.st_uid,'mode':oct(s.st_mode&0o777),'mtime':s.st_mtime})
script='/www/server/nodejs/vhost/scripts/clientdocs.sh';text=open(script).read() if os.path.isfile(script) else ''
out={'readOnly':True,'compressionCandidates':sorted(rows,key=lambda x:x['path']),'candidateBytes':sum(x['bytes'] for x in rows),'openLogPaths':sorted(opened),'restartScript':{'path':script,'commands':{'start':'start)' in text,'stop':'stop)' in text,'restart':'restart)' in text},'shell':text.splitlines()[0] if text else None}}
out['dockerInstalled']=bool(subprocess.run(['sh','-c','command -v docker'],capture_output=True).stdout)
out['monitoringServices']=subprocess.run(['systemctl','list-units','--type=service','--state=running','--no-legend'],capture_output=True,text=True).stdout.splitlines()
print(json.dumps(out))
